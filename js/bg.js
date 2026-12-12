// Animated ambient background: a quiet "partnership network" behind every page.
// Blue squares (brands) and periwinkle dots (creators) drift slowly and link up when they
// come close; now and then a pulse travels along a link and the creator lights up,
// like a collaboration being agreed. Purple dots are hubs. It is decorative only:
// it sits behind the content (see `.bg-network` in css/style.css), ignores pointer
// events, pauses while the tab is hidden, and is drawn once, without motion, when
// the visitor prefers reduced motion.
(function () {
  "use strict";

  if (!document.body || !window.requestAnimationFrame) {
    return;
  }

  var canvas = document.createElement("canvas");
  canvas.className = "bg-network";
  canvas.setAttribute("aria-hidden", "true");
  var ctx = canvas.getContext ? canvas.getContext("2d") : null;
  if (!ctx) {
    return;
  }
  document.body.insertBefore(canvas, document.body.firstChild);

  var BRAND = [91, 157, 255];
  var CREATOR = [139, 158, 255];
  var HUB = [155, 92, 246];
  var TYPE_COLORS = [BRAND, CREATOR, HUB];
  var CURSOR = [196, 181, 253];

  var motionQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reduced = Boolean(motionQuery && motionQuery.matches);

  var width = 0;
  var height = 0;
  var dpr = 1;
  var linkDist = 150;
  var nodes = [];
  var links = [];
  var pulses = [];
  var pointer = { x: 0, y: 0, active: false };
  var rafId = 0;
  var lastTime = 0;
  var nextPulseAt = 0;
  var slowFrames = 0;
  var lowPower = false;
  var resizeTimer = 0;

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function rgba(color, alpha) {
    return "rgba(" + color[0] + "," + color[1] + "," + color[2] + "," + alpha.toFixed(3) + ")";
  }

  function mix(a, b) {
    return [(a[0] + b[0]) >> 1, (a[1] + b[1]) >> 1, (a[2] + b[2]) >> 1];
  }

  function makeNode() {
    var roll = Math.random();
    var type = roll < 0.38 ? 0 : roll < 0.76 ? 1 : 2;
    var angle = rand(0, Math.PI * 2);
    var speed = rand(5, 13);
    return {
      x: rand(0, width),
      y: rand(0, height),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      phase: rand(0, Math.PI * 2),
      type: type,
      size: type === 2 ? rand(1.8, 2.5) : rand(2.6, 3.8),
      flash: 0
    };
  }

  function targetCount() {
    var count = Math.round((width * height) / 28000);
    count = Math.max(16, Math.min(58, count));
    return lowPower ? Math.round(count * 0.55) : count;
  }

  function resize() {
    var oldWidth = width;
    var oldHeight = height;
    width = window.innerWidth || document.documentElement.clientWidth;
    height = window.innerHeight || document.documentElement.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    linkDist = Math.max(110, Math.min(190, Math.min(width, height) * 0.22));

    if (oldWidth && oldHeight) {
      nodes.forEach(function (node) {
        node.x = (node.x / oldWidth) * width;
        node.y = (node.y / oldHeight) * height;
      });
    }

    var target = targetCount();
    while (nodes.length < target) {
      nodes.push(makeNode());
    }
    if (nodes.length > target) {
      nodes.length = target;
      pulses.length = 0;
    }

    if (reduced) {
      updateLinks();
      draw(0);
    }
  }

  function updateLinks() {
    links.length = 0;
    var maxSq = linkDist * linkDist;
    for (var i = 0; i < nodes.length; i++) {
      for (var j = i + 1; j < nodes.length; j++) {
        var a = nodes[i];
        var b = nodes[j];
        // Brands link to creators; hubs link to anyone.
        if (a.type === b.type && a.type !== 2) {
          continue;
        }
        var dx = a.x - b.x;
        var dy = a.y - b.y;
        var d2 = dx * dx + dy * dy;
        if (d2 > maxSq) {
          continue;
        }
        links.push({ a: a, b: b, k: 1 - Math.sqrt(d2) / linkDist });
      }
    }
  }

  function spawnPulse() {
    if (!links.length || pulses.length >= 6) {
      return;
    }
    var link = links[(Math.random() * links.length) | 0];
    var from = link.a.type <= link.b.type ? link.a : link.b;
    var to = from === link.a ? link.b : link.a;
    pulses.push({ from: from, to: to, t: 0, speed: rand(0.5, 0.85) });
  }

  function update(dt, now) {
    var margin = 24;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      node.x += (node.vx + Math.sin(now * 0.0003 + node.phase) * 3) * dt;
      node.y += (node.vy + Math.cos(now * 0.00027 + node.phase) * 3) * dt;
      if (node.x < -margin) node.x = width + margin;
      else if (node.x > width + margin) node.x = -margin;
      if (node.y < -margin) node.y = height + margin;
      else if (node.y > height + margin) node.y = -margin;
      if (node.flash > 0) {
        node.flash = Math.max(0, node.flash - dt * 1.3);
      }
    }

    updateLinks();

    if (!lowPower && now >= nextPulseAt) {
      spawnPulse();
      nextPulseAt = now + rand(650, 1250);
    }
    for (var p = pulses.length - 1; p >= 0; p--) {
      var pulse = pulses[p];
      pulse.t += pulse.speed * dt;
      if (pulse.t >= 1) {
        pulse.to.flash = 1;
        pulses.splice(p, 1);
      }
    }
  }

  function nearness(x, y) {
    if (!pointer.active) {
      return 0;
    }
    var dx = x - pointer.x;
    var dy = y - pointer.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    return d < 170 ? 1 - d / 170 : 0;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    var i;

    ctx.lineWidth = 1;
    for (i = 0; i < links.length; i++) {
      var link = links[i];
      var boost = nearness((link.a.x + link.b.x) / 2, (link.a.y + link.b.y) / 2);
      var alpha = Math.pow(link.k, 1.2) * (0.24 + boost * 0.3);
      ctx.strokeStyle = rgba(mix(TYPE_COLORS[link.a.type], TYPE_COLORS[link.b.type]), alpha);
      ctx.beginPath();
      ctx.moveTo(link.a.x, link.a.y);
      ctx.lineTo(link.b.x, link.b.y);
      ctx.stroke();
    }

    if (pointer.active && !lowPower) {
      for (i = 0; i < nodes.length; i++) {
        var near = nearness(nodes[i].x, nodes[i].y);
        if (near > 0.05) {
          ctx.strokeStyle = rgba(CURSOR, near * 0.32);
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(nodes[i].x, nodes[i].y);
          ctx.stroke();
        }
      }
    }

    for (i = 0; i < pulses.length; i++) {
      var pulse = pulses[i];
      var px = pulse.from.x + (pulse.to.x - pulse.from.x) * pulse.t;
      var py = pulse.from.y + (pulse.to.y - pulse.from.y) * pulse.t;
      var tail = Math.max(0, pulse.t - 0.12);
      var tx = pulse.from.x + (pulse.to.x - pulse.from.x) * tail;
      var ty = pulse.from.y + (pulse.to.y - pulse.from.y) * tail;
      ctx.strokeStyle = rgba(CURSOR, 0.45);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.fillStyle = rgba([255, 255, 255], 0.85);
      ctx.beginPath();
      ctx.arc(px, py, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 1;

    for (i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var color = TYPE_COLORS[node.type];
      var glow = nearness(node.x, node.y);
      var s = node.size;

      ctx.fillStyle = rgba(color, 0.07 + glow * 0.16 + node.flash * 0.18);
      ctx.beginPath();
      ctx.arc(node.x, node.y, s * 3.2 + node.flash * 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgba(color, 0.55 + glow * 0.35 + node.flash * 0.3);
      if (node.type === 0) {
        ctx.fillRect(node.x - s, node.y - s, s * 2, s * 2);
      } else {
        ctx.beginPath();
        ctx.arc(node.x, node.y, s, 0, Math.PI * 2);
        ctx.fill();
      }

      if (node.flash > 0) {
        ctx.strokeStyle = rgba(color, node.flash * 0.55);
        ctx.beginPath();
        ctx.arc(node.x, node.y, s + (1 - node.flash) * 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function frame(now) {
    rafId = window.requestAnimationFrame(frame);
    var elapsed = now - lastTime;
    lastTime = now;
    var dt = Math.min(elapsed / 1000, 0.05);

    // If the machine struggles, quietly thin the network out instead of dropping frames.
    if (elapsed > 34) {
      slowFrames += 1;
    } else if (slowFrames > 0) {
      slowFrames -= 1;
    }
    if (!lowPower && slowFrames > 90) {
      lowPower = true;
      pulses.length = 0;
      resize();
    }

    update(dt, now);
    draw();
  }

  function start() {
    if (rafId || reduced || document.hidden) {
      return;
    }
    lastTime = window.performance && performance.now ? performance.now() : Date.now();
    rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function setReduced(value) {
    reduced = value;
    if (reduced) {
      stop();
      pulses.length = 0;
      updateLinks();
      draw();
    } else {
      start();
    }
  }

  window.addEventListener(
    "pointermove",
    function (event) {
      if (event.pointerType === "touch") {
        pointer.active = false;
        return;
      }
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    },
    { passive: true }
  );
  document.addEventListener("mouseleave", function () {
    pointer.active = false;
  });
  window.addEventListener("blur", function () {
    pointer.active = false;
  });

  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 150);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  if (motionQuery) {
    var onMotionChange = function (event) {
      setReduced(event.matches);
    };
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", onMotionChange);
    } else if (motionQuery.addListener) {
      motionQuery.addListener(onMotionChange);
    }
  }

  resize();
  start();
})();
