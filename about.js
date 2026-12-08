// About page: the plane after "stopping by" and the flight-path timeline.
// Loaded only by about.html. Both respect prefers-reduced-motion.

// 1. Click the plane after "stopping by": it flies down the page (along the headline, down the gap
//    beside the photo, left through the empty band) and lands before "How I got here". The page
//    follows it. On phones it simply scrolls to the section.
    (function () {
      var link = document.querySelector(".hi-plane-link"); if (!link) return;
      var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var svg = document.querySelector(".fly"), trail = svg.querySelector(".fly__trail"), mask = svg.querySelector(".fly__mask"), fp = svg.querySelector(".fly__plane");
      var heading = document.getElementById("story-heading"), hero = link.closest(".hero"), flying = false;

      function docRect(el) { var r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; }
      function layoutPos(el) { var x = 0, y = 0; for (var n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x: x, y: y }; }
      function spline(pts) {
        var d = "M" + pts[0].x + " " + pts[0].y;
        for (var j = 0; j < pts.length - 1; j++) {
          var p0 = pts[j - 1] || pts[j], p1 = pts[j], p2 = pts[j + 1], p3 = pts[j + 2] || p2;
          d += " C" + (p1.x + (p2.x - p0.x) / 6) + " " + (p1.y + (p2.y - p0.y) / 6) + " " + (p2.x - (p3.x - p1.x) / 6) + " " + (p2.y - (p3.y - p1.y) / 6) + " " + p2.x + " " + p2.y;
        }
        return d;
      }
      function turn(a, b) { return (((b - a) % 360) + 540) % 360 - 180; }   // shortest signed angle, safe for any winding

      link.addEventListener("click", function (ev) {
        ev.preventDefault();
        var story = document.getElementById("story");
        var finalScroll = layoutPos(story).y - 88;
        if (still || innerWidth < 821) { window.scrollTo({ top: finalScroll, behavior: still ? "auto" : "smooth" }); return; }
        if (flying) return; flying = true;

        svg.style.width = document.documentElement.scrollWidth + "px";
        svg.style.height = document.documentElement.scrollHeight + "px";
        var a = docRect(link), S = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
        // Route: drop through the gap between the intro and the photo, loop in the open band below
        // the hero, sweep left, and land just before "How I got here", pointing at it.
        var lede = hero.querySelector(".hero__text").getBoundingClientRect(), photo = hero.querySelector(".hero__portrait").getBoundingClientRect();
        var gx = (Math.min(lede.right, photo.left - 40) + photo.left) / 2;
        var heroBottom = layoutPos(hero).y + hero.offsetHeight;
        // Read the heading where it will finally sit: settle its fade-in first (it would show on arrival anyway)
        var row = heading.closest(".reveal");
        if (row) { row.style.transition = "none"; row.classList.add("is-in"); void row.offsetHeight; }
        // Measure the words themselves (the heading box stretches to the full row height)
        var rng = document.createRange(); rng.selectNodeContents(heading); var tr = rng.getBoundingClientRect();
        var T = { x: tr.left + scrollX - 32, y: tr.top + scrollY + tr.height * 0.52 }, hp = { x: tr.left + scrollX, y: tr.top + scrollY };
        if (row) { void row.offsetHeight; row.style.transition = ""; }
        var photoBottom = photo.bottom + scrollY, storyTop = layoutPos(story).y;
        var laneY = (photoBottom + storyTop) / 2;               // the empty band between the photo and the next section
        var pts = [S,
          { x: (S.x + gx) / 2, y: S.y - 6 },                    // level off along the headline
          { x: gx, y: S.y + 60 },                               // turn down into the gap beside the photo
          { x: gx, y: photoBottom - 40 },                       // straight down the gap
          { x: gx - 50, y: laneY },                             // ease left into the empty band
          { x: (gx + T.x) / 2, y: laneY - 4 },                  // across the band
          { x: T.x - 50, y: laneY + 10 },
          { x: T.x - 26, y: T.y - 22 },                         // dip toward the heading
          T];
        var d = spline(pts); trail.setAttribute("d", d); mask.setAttribute("d", d);
        var len = trail.getTotalLength(); mask.style.strokeDasharray = len + " " + len; mask.style.strokeDashoffset = len;
        trail.style.opacity = 1; fp.style.opacity = 1; svg.classList.add("is-on");
        link.classList.add("is-gone");

        var html = document.documentElement, prevBehavior = html.style.scrollBehavior; html.style.scrollBehavior = "auto";
        var startScroll = scrollY, vh = innerHeight, maxScroll = startScroll, t0 = null, dur = 2600, ang = null;
        function ease(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
        function headingAt(sAt) { var p = trail.getPointAtLength(Math.max(0, sAt - 4)), q = trail.getPointAtLength(Math.min(len, sAt + 7)); return Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI; }
        requestAnimationFrame(function step(ts) {
          if (!t0) t0 = ts; var t = Math.min(1, (ts - t0) / dur), sAt = ease(t) * len, p = trail.getPointAtLength(sAt);
          var target = headingAt(sAt); if (t > 0.9) target = target + turn(target, 0) * ((t - 0.9) / 0.1);
          ang = ang === null ? target : ang + turn(ang, target) * 0.22;
          fp.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + ang + ")");
          mask.style.strokeDashoffset = len - sAt;
          // The camera follows the plane down (never back up), easing into the section at the end
          var follow = Math.min(finalScroll, p.y - vh * 0.5);
          var want = Math.max(maxScroll, startScroll + (finalScroll - startScroll) * ease(Math.min(1, t * 1.15)), follow);
          maxScroll = Math.min(finalScroll, want); window.scrollTo(0, maxScroll);
          if (t < 1) requestAnimationFrame(step);
          else {
            window.scrollTo(0, finalScroll); html.style.scrollBehavior = prevBehavior; flying = false;
            (function settle() { ang += turn(ang, 0) * 0.2; fp.setAttribute("transform", "translate(" + T.x + " " + T.y + ") rotate(" + ang + ")"); if (Math.abs(turn(ang, 0)) > 0.4) requestAnimationFrame(settle); else fp.setAttribute("transform", "translate(" + T.x + " " + T.y + ") rotate(0)"); })();
            fp.classList.add("is-resting");
            setTimeout(function () { trail.style.opacity = 0; }, 700);   // the route fades; the plane waits by the heading
            link.classList.remove("is-gone");                            // the plane is back after "stopping by" (off screen)
            // As soon as you scroll on your own, the plane by the heading has done its job: fade it away.
            var landedAt = scrollY;
            setTimeout(function () {
              function leave() {
                if (Math.abs(scrollY - landedAt) < 24) return;
                window.removeEventListener("scroll", leave);
                fp.style.opacity = 0; fp.classList.remove("is-resting"); trail.style.opacity = 0;
                setTimeout(function () { svg.classList.remove("is-on"); }, 400);
              }
              window.addEventListener("scroll", leave, { passive: true });
            }, 150);
          }
        });
      });
    })();

// 2. "At a glance" as a flight path: when the list scrolls into view, a dashed route draws itself
//    from Education up to the current role, and the plane settles on "Now".
    (function () {
      var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var dl = document.querySelector(".ap-flight"), svg = dl.querySelector(".ap-flight__svg");
      var trail = svg.querySelector(".ap-flight__trail"), mask = svg.querySelector(".ap-flight__mask");
      var stopsG = svg.querySelector(".ap-flight__stops"), plane = svg.querySelector(".ap-flight__plane");
      var stops = [], len = 0, done = false;
      // Smooth route: pass through every stop, with a gentle sway between them, using a
      // Catmull-Rom spline (no corners, so the plane never snaps direction).
      function build() {
        var db = dl.getBoundingClientRect(), x = 14;
        stops = [].map.call(dl.querySelectorAll(":scope > div dt"), function (dt) { var b = dt.getBoundingClientRect(); return { x: x, y: b.top - db.top + b.height / 2 }; });
        stops.reverse();                                  // fly from Education (bottom) up to Now (top)
        // Take off from the bottom of the list (not a fixed distance below Education, which on
        // phones, where each entry stacks to several lines, would end partway down its text).
        var pts = [{ x: x, y: Math.max(stops[0].y + 24, db.height) }];
        // A gentle sway between stops on one-line rows; on phones the gaps are tall, where a sway
        // reads as a wobble, so the route runs straight.
        var sway = innerWidth > 520 ? 1 : 0;
        for (var i = 0; i < stops.length; i++) {
          if (i > 0) pts.push({ x: x + sway * (i % 2 ? 4 : -3), y: (stops[i - 1].y + stops[i].y) / 2 });
          pts.push(stops[i]);
        }
        var d = "M" + pts[0].x + " " + pts[0].y;
        for (var j = 0; j < pts.length - 1; j++) {
          var p0 = pts[j - 1] || pts[j], p1 = pts[j], p2 = pts[j + 1], p3 = pts[j + 2] || p2;
          d += " C" + (p1.x + (p2.x - p0.x) / 6) + " " + (p1.y + (p2.y - p0.y) / 6) + " " +
                      (p2.x - (p3.x - p1.x) / 6) + " " + (p2.y - (p3.y - p1.y) / 6) + " " + p2.x + " " + p2.y;
        }
        trail.setAttribute("d", d); mask.setAttribute("d", d);
        len = trail.getTotalLength(); mask.style.strokeDasharray = len + " " + len;
        stopsG.innerHTML = stops.slice(0, -1).map(function (s) { return '<circle r="4.5" cx="' + s.x + '" cy="' + s.y + '"/>'; }).join("");
      }
      function finalState() {
        mask.style.strokeDashoffset = 0; plane.style.opacity = 1;
        [].forEach.call(stopsG.children, function (c) { c.classList.add("is-on"); });
        var t = stops[stops.length - 1]; plane.setAttribute("transform", "translate(" + t.x + " " + t.y + ") rotate(-60)");
      }
      function fly() {
        if (done) return; done = true;
        if (still) { finalState(); return; }
        var t0 = null, dur = 2800, circles = stopsG.children, ang = null;
        // Even, calm pacing: a gentle ease-in-out (sine) instead of the lurching cubic
        function ease(t) { return -(Math.cos(Math.PI * t) - 1) / 2; }
        function turn(from, to) { return (((to - from) % 360) + 540) % 360 - 180; }   // shortest signed angle
        function heading(s) {                              // look a little ahead for a steady heading
          var a = trail.getPointAtLength(Math.max(0, s - 4)), b = trail.getPointAtLength(Math.min(len, s + 7));
          return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        }
        requestAnimationFrame(function step(ts) {
          if (!t0) t0 = ts; var t = Math.min(1, (ts - t0) / dur), s = ease(t) * len;
          var p = trail.getPointAtLength(s), target = heading(s);
          if (t > 0.88) target = target + turn(target, -60) * ((t - 0.88) / 0.12);   // settle into its resting tilt
          ang = ang === null ? target : ang + turn(ang, target) * 0.3;               // ease the rotation, no snapping
          plane.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + ang + ")");
          plane.style.opacity = Math.min(1, t / 0.08);                              // fade in as it takes off
          mask.style.strokeDashoffset = len - s;
          for (var i = 0; i < circles.length; i++) if (p.y <= stops[i].y + 1) circles[i].classList.add("is-on");
          if (t < 1) requestAnimationFrame(step);
          else requestAnimationFrame(function settle() {     // let the tilt finish easing, then hold
            ang += turn(ang, -60) * 0.18;
            plane.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + ang + ")");
            if (Math.abs(turn(ang, -60)) > 0.4) requestAnimationFrame(settle); else finalState();
          });
        });
      }
      build(); mask.style.strokeDashoffset = len; plane.style.opacity = 0;
      if (still) { fly(); return; }
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) fly(); }, { threshold: 0.6 }).observe(dl);
      window.addEventListener("resize", function () { if (done) { build(); finalState(); } });
    })();
