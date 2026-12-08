// Password modal for protected case studies.
// Pages are encrypted by private/encrypt.js (PBKDF2-SHA256 -> AES-256-GCM);
// lock-data.js holds each page's salt and a small encrypted check value.
// An unlock lasts for the browser tab (sessionStorage), nothing is persisted beyond that.
(function () {
  "use strict";

  var enc = new TextEncoder();
  var dec = new TextDecoder();

  function fromB64(s) {
    return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); });
  }
  function toB64(buf) {
    return btoa(String.fromCharCode.apply(null, new Uint8Array(buf)));
  }

  function deriveKey(password, data) {
    return crypto.subtle
      .importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"])
      .then(function (base) {
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: fromB64(data.salt), iterations: data.iterations, hash: "SHA-256" },
          base,
          { name: "AES-GCM", length: 256 },
          true,
          ["decrypt"]
        );
      });
  }

  function decrypt(key, box) {
    return crypto.subtle
      .decrypt({ name: "AES-GCM", iv: fromB64(box.iv) }, key, fromB64(box.ct))
      .then(function (buf) { return dec.decode(buf); });
  }

  // Resolves with the key if the password is right; rejects otherwise.
  function checkPassword(id, password) {
    var data = window.LOCKED && window.LOCKED[id];
    return deriveKey(password, data).then(function (key) {
      return decrypt(key, data.check).then(function () { return key; });
    });
  }

  function storeKey(id, key) {
    return crypto.subtle.exportKey("raw", key).then(function (raw) {
      try { sessionStorage.setItem("unlocked:" + id, toB64(raw)); } catch (e) {}
    });
  }

  // Any key unlocked earlier in this tab that also opens this page (pages that share a
  // password share a key), so one unlock covers them all.
  function storedKey(id) {
    var data = window.LOCKED && window.LOCKED[id];
    var raws = [];
    try {
      for (var i = 0; i < sessionStorage.length; i++) {
        var k = sessionStorage.key(i);
        if (k.indexOf("unlocked:") === 0) raws.push(sessionStorage.getItem(k));
      }
    } catch (e) {}
    return raws.reduce(function (found, raw) {
      return found.then(function (key) {
        if (key || !data) return key;
        return crypto.subtle
          .importKey("raw", fromB64(raw), "AES-GCM", false, ["decrypt"])
          .then(function (k) { return decrypt(k, data.check).then(function () { return k; }); })
          .catch(function () { return null; });
      });
    }, Promise.resolve(null));
  }

  /* ---- Modal ---- */
  function openModal(id, opts) {
    var previousFocus = document.activeElement;
    var overlay = document.createElement("div");
    overlay.className = "lock-overlay";
    overlay.innerHTML =
      '<div class="lock-modal" role="dialog" aria-modal="true" aria-labelledby="lock-title" aria-describedby="lock-desc">' +
        '<button class="lock-modal__close" type="button" aria-label="Close">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
        "</button>" +
        '<svg class="lock-modal__icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>' +
        '<h2 id="lock-title" class="lock-modal__title"></h2>' +
        '<p id="lock-desc" class="lock-modal__desc">This case study is password protected. ' +
          'Email <a href="mailto:karensudesign@gmail.com">karensudesign@gmail.com</a> to request access.</p>' +
        '<form class="lock-modal__form" novalidate>' +
          '<label class="lock-modal__label" for="lock-password">Password</label>' +
          '<input class="lock-modal__input" id="lock-password" type="password" autocomplete="current-password" required />' +
          '<p class="lock-modal__error" role="alert" hidden>That password isn&rsquo;t right. Please try again.</p>' +
          '<button class="btn btn--primary lock-modal__submit" type="submit">View case study</button>' +
        "</form>" +
      "</div>";
    overlay.querySelector(".lock-modal__title").textContent = opts.title || "Protected case study";

    var modal = overlay.querySelector(".lock-modal");
    var form = overlay.querySelector("form");
    var input = overlay.querySelector("input");
    var error = overlay.querySelector(".lock-modal__error");
    var submit = overlay.querySelector(".lock-modal__submit");

    function close() {
      overlay.remove();
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("has-modal");
      if (previousFocus && previousFocus.focus) previousFocus.focus();
      if (opts.onClose) opts.onClose();
    }

    function onKey(e) {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        // Keep focus inside the modal.
        var f = modal.querySelectorAll("button, a[href], input");
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }

    overlay.querySelector(".lock-modal__close").addEventListener("click", close);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) close(); });
    document.addEventListener("keydown", onKey);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      error.hidden = true;
      submit.disabled = true;
      submit.textContent = "Checking…";
      checkPassword(id, input.value)
        .then(function (key) {
          return storeKey(id, key).then(function () { return opts.onUnlock(key); });
        })
        .catch(function () {
          error.hidden = false;
          input.setAttribute("aria-invalid", "true");
          input.select();
          submit.disabled = false;
          submit.textContent = "View case study";
        });
    });

    document.documentElement.classList.add("has-modal");
    document.body.appendChild(overlay);
    input.focus();
  }

  /* ---- Public API ---- */

  // Homepage: cards with data-locked="<id>" open the modal instead of navigating.
  function bindCards() {
    document.querySelectorAll("[data-locked]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        var id = link.getAttribute("data-locked");
        if (!window.LOCKED || !window.LOCKED[id] || !window.crypto || !crypto.subtle) return;
        e.preventDefault();
        storedKey(id).then(function (key) {
          if (key) { location.href = link.href; return; }
          openModal(id, {
            title: link.getAttribute("data-locked-title"),
            onUnlock: function () { location.href = link.href; }
          });
        });
      });
    });
  }

  // Protected page: decrypt with the tab's key, or ask for the password.
  function unlockPage(id, opts) {
    var payload = JSON.parse(document.getElementById("locked-payload").textContent);
    function render(key) {
      return decrypt(key, payload).then(function (html) {
        // Swap in the decrypted document. Parsed scripts are inert, so re-create them.
        var next = new DOMParser().parseFromString(html, "text/html").documentElement;
        document.replaceChild(document.adoptNode(next), document.documentElement);
        document.documentElement.classList.remove("has-modal");
        next.querySelectorAll("script").forEach(function (old) {
          var s = document.createElement("script");
          if (old.src) s.src = old.getAttribute("src");
          else s.textContent = old.textContent;
          old.replaceWith(s);
        });
        window.scrollTo(0, 0);
      });
    }
    function ask() {
      openModal(id, { title: opts.title, onClose: opts.onClose, onUnlock: render });
    }
    storedKey(id).then(function (key) {
      if (!key) return ask();
      render(key).catch(ask);
    });
  }

  // Partly protected page: the public part shows as normal, and an inline panel
  // ([data-locked-section]) unlocks the rest in place. Built by private/encrypt.js.
  function unlockSections() {
    document.querySelectorAll("[data-locked-section]").forEach(function (panel) {
      var id = panel.getAttribute("data-locked-section");
      var payloadEl = panel.querySelector(".cs-locked__payload");
      var form = panel.querySelector("form");
      if (!form) return;
      if (!payloadEl || !window.LOCKED || !window.LOCKED[id] || !window.crypto || !crypto.subtle) {
        form.hidden = true; // not built yet, or no Web Crypto: keep the request-access link only
        return;
      }
      var payload = JSON.parse(payloadEl.textContent);
      var input = form.querySelector("input");
      var error = form.querySelector(".cs-locked__error");
      var submit = form.querySelector("button");

      function reveal(key) {
        return decrypt(key, payload).then(function (html) {
          var tpl = document.createElement("template");
          tpl.innerHTML = html;
          var parts = Array.prototype.slice.call(tpl.content.children);
          parts.forEach(function (el) { el.classList.add("cs-unlocked"); });
          panel.replaceWith(tpl.content);
          document.dispatchEvent(new CustomEvent("cs:revealed"));
          return parts[0];
        });
      }

      // Already unlocked in this tab (here or on another protected page)? Show it straight away.
      storedKey(id).then(function (key) { if (key) reveal(key).catch(function () {}); });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        error.hidden = true;
        submit.disabled = true;
        submit.textContent = "Checking…";
        checkPassword(id, input.value)
          .then(function (key) {
            return storeKey(id, key).then(function () { return reveal(key); });
          })
          .then(function (first) {
            // Move focus to the revealed content for keyboard and screen reader users.
            if (first) { first.setAttribute("tabindex", "-1"); first.focus({ preventScroll: true }); }
          })
          .catch(function () {
            error.hidden = false;
            input.setAttribute("aria-invalid", "true");
            input.select();
            submit.disabled = false;
            submit.textContent = "Unlock";
          });
      });
    });
  }

  window.LockedPage = { bindCards: bindCards, unlockPage: unlockPage, unlockSections: unlockSections };
})();
