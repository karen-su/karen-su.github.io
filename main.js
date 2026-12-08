// Karen Su — portfolio homepage. Small, dependency-free enhancements.
(function () {
  "use strict";

  var root = document.documentElement;
  var prefersDark = window.matchMedia("(prefers-color-scheme: dark)");

  /* ---- Current year in the footer ---- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---- Theme toggle ---- */
  var toggle = document.querySelector(".theme-toggle");

  function currentTheme() {
    return root.getAttribute("data-theme") || (prefersDark.matches ? "dark" : "light");
  }

  function syncToggle() {
    if (!toggle) return;
    var isDark = currentTheme() === "dark";
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme"
    );
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
      syncToggle();
    });
  }
  // Follow the OS if the user hasn't made an explicit choice.
  prefersDark.addEventListener("change", function () {
    var saved;
    try {
      saved = localStorage.getItem("theme");
    } catch (e) {}
    if (saved !== "light" && saved !== "dark") syncToggle();
  });
  syncToggle();

  /* ---- Header border once scrolled ---- */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---- Floating back-to-top: shows once you've scrolled past the first screen ---- */
  var toTop = document.querySelector(".to-top");
  if (toTop) {
    var syncToTop = function () {
      toTop.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.8);
    };
    syncToTop();
    window.addEventListener("scroll", syncToTop, { passive: true });
  }

  /* ---- Homepage scroll cue: fades once you start scrolling ---- */
  var cue = document.querySelector(".scroll-cue");
  if (cue) {
    var syncCue = function () { cue.classList.toggle("is-hidden", window.scrollY > 40); };
    syncCue();
    window.addEventListener("scroll", syncCue, { passive: true });
  }

  /* ---- Homepage hero: a paper plane loops in and lands after "think." ----
     Hover or tap it to fly it again. On small screens it just hops into place (no room to fly
     past the text). Reduced motion: it simply sits there. */
  var thHero = document.querySelector(".th__hero");
  if (thHero) {
    var header = document.querySelector(".site-header");
    document.documentElement.style.setProperty("--hdr", header.offsetHeight + "px");
    (function () {
      var anchor = thHero.querySelector(".th__anchor"), svg = thHero.querySelector(".th__flight");
      var trail = svg.querySelector(".th__trail"), mask = svg.querySelector(".th__mask"), plane = svg.querySelector(".th__plane");
      var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var flying = false, len = 0, end = { x: 0, y: 0 }, REST = -14;
      function turn(a, b) { return (((b - a) % 360) + 540) % 360 - 180; }   // shortest signed angle
      function spline(pts) {                          // smooth curve through every point (no corners)
        var d = "M" + pts[0].x + " " + pts[0].y;
        for (var j = 0; j < pts.length - 1; j++) {
          var p0 = pts[j - 1] || pts[j], p1 = pts[j], p2 = pts[j + 1], p3 = pts[j + 2] || p2;
          d += " C" + (p1.x + (p2.x - p0.x) / 6) + " " + (p1.y + (p2.y - p0.y) / 6) + " " + (p2.x - (p3.x - p1.x) / 6) + " " + (p2.y - (p3.y - p1.y) / 6) + " " + p2.x + " " + p2.y;
        }
        return d;
      }
      function build() {
        var hb = thHero.getBoundingClientRect(), ab = anchor.getBoundingClientRect();
        var ax = ab.left - hb.left, ay = ab.top - hb.top + ab.height * 0.55;
        end = { x: ax + 26, y: ay - 6 };
        // A smooth, hand-drawn route: it glides in beneath the intro, curls one loop just below
        // "think." (crossing over itself), then climbs into place after the period.
        var now = thHero.querySelector(".th__now"), nr = document.createRange(); nr.selectNodeContents(now);
        var tb = nr.getBoundingClientRect(), under = tb.bottom - hb.top + 40, past = tb.right - hb.left + 40;
        var W = hb.width, sx = -60, sy = under + 30;
        // A loop that crosses over itself (like a looped ribbon): enter heading right, curl up and
        // back over the top, come down the far side, and cross the incoming line on the way out.
        function curl(cx, cy, r) {
          var p = [{ x: cx - 1.5 * r, y: cy + 1.25 * r }];             // arrive on a gentle diagonal from the lower left
          for (var deg = 70; deg >= -250; deg -= 40) {                  // an even, round loop: up, over, and back down
            var t = deg * Math.PI / 180; p.push({ x: cx + r * Math.cos(t), y: cy + r * Math.sin(t) });
          }
          p.push({ x: cx + 0.95 * r, y: cy + 1.35 * r });              // cross the incoming line and carry on
          return p;
        }
        var r = 38, c = { x: end.x - 66, y: end.y + 96 };          // one loop, just below "think."
        var pts = [{ x: sx, y: sy }, { x: W * 0.24, y: under + 12 }, { x: past - 20, y: under + 4 }]
          .concat(curl(c.x, c.y, r))
          .concat([{ x: c.x + r + 28, y: c.y + 0.35 * r }, { x: end.x + 4, y: end.y + 44 }, end]);
        var d = spline(pts);
        trail.setAttribute("d", d); mask.setAttribute("d", d);
        len = trail.getTotalLength(); mask.style.strokeDasharray = len + " " + len;
      }
      function place(p, a) { plane.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + a + ")"); }
      function rest() { place(end, REST); plane.classList.add("is-resting"); }
      function narrow() { return window.innerWidth < 821; }
      function hop() {
        trail.classList.add("is-faded"); place(end, REST);
        plane.classList.remove("is-resting", "is-hopping"); void plane.getBBox(); plane.classList.add("is-hopping");
        setTimeout(function () { plane.classList.remove("is-hopping"); plane.classList.add("is-resting"); }, 950);
      }
      function fly() {
        if (narrow()) { build(); hop(); return; }
        if (flying) return; flying = true;
        build(); plane.classList.remove("is-resting"); trail.classList.remove("is-faded");
        var t0 = null, dur = 5000, ang = null;
        function ease(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
        function headingAt(s) {                       // look a little ahead for a steady heading
          var a = trail.getPointAtLength(Math.max(0, s - 4)), b = trail.getPointAtLength(Math.min(len, s + 7));
          return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        }
        requestAnimationFrame(function step(ts) {
          if (!t0) t0 = ts;
          var t = Math.min(1, (ts - t0) / dur), s = ease(t) * len, p = trail.getPointAtLength(s);
          var target = headingAt(s); if (t > 0.9) target += turn(target, REST) * ((t - 0.9) / 0.1);
          ang = ang === null ? target : ang + turn(ang, target) * 0.3;
          place(p, ang); mask.style.strokeDashoffset = len - s;
          if (t < 1) return requestAnimationFrame(step);
          (function settle() {                          // finish easing into the resting tilt, then hold
            ang += turn(ang, REST) * 0.2; place(end, ang);
            if (Math.abs(turn(ang, REST)) > 0.4) requestAnimationFrame(settle); else { flying = false; rest(); }
          })();
        });
      }
      function init() {
        build();
        if (still) { trail.classList.add("is-faded"); rest(); return; }
        mask.style.strokeDashoffset = len; place({ x: -80, y: -80 }, 0);
        setTimeout(fly, narrow() ? 400 : 700);
      }
      plane.addEventListener("mouseenter", fly);
      plane.addEventListener("click", fly);
      window.addEventListener("resize", function () { if (!flying) { build(); rest(); } });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(init); else window.addEventListener("load", init);
    })();
  }

  /* ---- Looping clips: play only while on screen; never autoplay for reduced motion ---- */
  var clipIO = null;
  function initClips() {
    var clips = document.querySelectorAll("video.cs-loop:not([data-clip-ready])");
    if (!clips.length) return;
    clips.forEach(function (v) { v.setAttribute("data-clip-ready", ""); });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clips.forEach(function (v) { v.pause(); v.removeAttribute("autoplay"); v.controls = true; });
    } else if ("IntersectionObserver" in window) {
      clipIO = clipIO || new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { var p = e.target.play(); if (p && p.catch) p.catch(function () {}); }
          else e.target.pause();
        });
      }, { threshold: 0.25 });
      clips.forEach(function (v) { clipIO.observe(v); });
    }
  }
  initClips();
  // Content unlocked on a partly protected page may contain clips too.
  document.addEventListener("cs:revealed", initClips);

  /* ---- Password-protected case studies ---- */
  if (window.LockedPage) {
    window.LockedPage.bindCards();
    if (window.LockedPage.unlockSections) window.LockedPage.unlockSections();
  }

  /* ---- Reveal on scroll ---- */
  var reveals = document.querySelectorAll(".reveal");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) {
      el.classList.add("is-in");
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.1 }
    );
    reveals.forEach(function (el) {
      io.observe(el);
    });
  }
})();
