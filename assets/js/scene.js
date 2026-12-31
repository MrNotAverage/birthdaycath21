/* Pulang, Lagi · the world behind the story.
   One sky that travels from blue hour, through a heavy storm, to a golden
   hour sunset. This module only reads the scroll position and paints. */
(function () {
  'use strict';

  var docEl = document.documentElement;
  var body = document.body;
  var world, skyEl, sunEl, sunDisc, sunHaze, sunVeil, starsEl, mistEl, bokehEl, lightningEl, vignetteEl, letterShadeEl, washEl;
  var rainCanvas, rainCtx, frontCanvas, frontCtx, landCanvas, landCtx;
  var stage, walkersEl, nick, cath, nickMass, cathMass, nickReach, cathReach, joined, umbrella;

  var W = 0, H = 0, DPR = 1;
  var geo = null, keys = [], gapKeys = [], wxKeys = [];
  var stars = [], bokeh = [], lamps = [], drops = [], ripples = [];
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  var letterOn = false;
  var started = false, doorMode = true, introActive = false, introT0 = 0, introDur = 3400;
  var curY = 0;
  var rainLevel = 0, stormLevel = 0, rainTarget = 0, stormTarget = 0;
  var flashT0 = -1, flashNext = 0, bolt = null;
  var lastY = -1, lastMove = -99999;
  var wasWalking = null, wasStuck = null;
  var lastStars = -1, lastBokeh = -1, prevFrame = 0;
  var clock = 0;

  /* ---------- colour helpers ---------- */
  function rgb(hex) {
    var h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function css(c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function state(o) {
    var s = {};
    for (var k in o) s[k] = (typeof o[k] === 'string' && o[k].charAt(0) === '#') ? rgb(o[k]) : o[k];
    return s;
  }
  function mixState(A, B, t) {
    var out = {};
    for (var k in A) {
      if (Array.isArray(A[k])) out[k] = mix(A[k], B[k], t);
      else out[k] = A[k] + (B[k] - A[k]) * t;
    }
    return out;
  }

  /* ---------- palettes: one road, one long day ---------- */
  var BLUEHOUR = state({ /* the cover: the door is still closed */
    skyTop: '#0a1424', skyMid: '#14284a', skyLow: '#2c4a78', skyBot: '#8a6c94',
    sunOp: 0.42, sunX: 50, sunY: 82, sunHue: 1, sunSize: 1.15, rays: 0, gold: 0, veil: 0.2,
    stars: 0.22, cloudStorm: 0, rain: 0, wet: 0.2, mist: 0.55, shade: 0.86,
    hillFar: '#26314f', hillMid: '#1a2540', hillNear: '#111a2e',
    roadTop: '#141d33', roadBot: '#060910', roadWarm: 0.38, lamp: 0.28,
    tone: 0, vignette: 0.62, bokeh: 0.25
  });
  var DAWN = state({ /* chapter 1 opens: morning, everything still easy */
    skyTop: '#7fa6c2', skyMid: '#b4cbd2', skyLow: '#f0dcc0', skyBot: '#f8cfa4',
    sunOp: 0.92, sunX: 68, sunY: 57, sunHue: 0.3, sunSize: 0.95, rays: 0, gold: 0, veil: 0.3,
    stars: 0, cloudStorm: 0, rain: 0, wet: 0.05, mist: 0.5, shade: 0.86,
    hillFar: '#c6cbd3', hillMid: '#aab8c2', hillNear: '#93a3af',
    roadTop: '#2d374b', roadBot: '#10131e', roadWarm: 0.22, lamp: 0.06,
    tone: 1, vignette: 0.30, bokeh: 0
  });
  var GOLD = state({ /* chapter 2: golden afternoon */
    skyTop: '#86a9bf', skyMid: '#d9cdb8', skyLow: '#f6cf9a', skyBot: '#f0a878',
    sunOp: 1, sunX: 62, sunY: 70, sunHue: 0.78, sunSize: 1.3, rays: 0, gold: 0, veil: 0.4,
    stars: 0, cloudStorm: 0, rain: 0, wet: 0.06, mist: 0.62, shade: 0.86,
    hillFar: '#dcc2ad', hillMid: '#c4aaa6', hillNear: '#a996a6',
    roadTop: '#3b2f42', roadBot: '#15121f', roadWarm: 0.5, lamp: 0.14,
    tone: 1, vignette: 0.34, bokeh: 0
  });
  var STORM = state({ /* chapter 3: the sky drops */
    skyTop: '#04070d', skyMid: '#0a121c', skyLow: '#121e2b', skyBot: '#1a2a38',
    sunOp: 0, sunX: 50, sunY: 80, sunHue: 1, sunSize: 1.1, rays: 0, gold: 0, veil: 0,
    stars: 0, cloudStorm: 1, rain: 1, wet: 1, mist: 0.2, shade: 0.86,
    hillFar: '#131f2b', hillMid: '#0c151e', hillNear: '#070d14',
    roadTop: '#0b131b', roadBot: '#030609', roadWarm: 0.04, lamp: 0.14,
    tone: 0, vignette: 0.66, bokeh: 0
  });
  var CLEARING = state({ /* chapter 4: rain thins out, the air is clean */
    skyTop: '#0e1a2c', skyMid: '#1a2f46', skyLow: '#31475e', skyBot: '#7c6a7e',
    sunOp: 0.26, sunX: 60, sunY: 86, sunHue: 1, sunSize: 1.5, rays: 0, gold: 0, veil: 0.25,
    stars: 0.26, cloudStorm: 0.28, rain: 0.16, wet: 0.78, mist: 0.7, shade: 0.86,
    hillFar: '#243a4e', hillMid: '#192b3d', hillNear: '#111f2f',
    roadTop: '#172432', roadBot: '#070c14', roadWarm: 0.5, lamp: 0.55,
    tone: 0, vignette: 0.5, bokeh: 0.35
  });
  var LAMPS = state({ /* chapter 5: somebody left the lights on */
    skyTop: '#0a1426', skyMid: '#182a45', skyLow: '#33395a', skyBot: '#7e5a52',
    sunOp: 0.1, sunX: 38, sunY: 92, sunHue: 1, sunSize: 1.6, rays: 0, gold: 0, veil: 0.3,
    stars: 0.62, cloudStorm: 0.03, rain: 0, wet: 0.38, mist: 0.5, shade: 0.86,
    hillFar: '#22324d', hillMid: '#182740', hillNear: '#101b2d',
    roadTop: '#1a2436', roadBot: '#070a13', roadWarm: 1, lamp: 1,
    tone: 0, vignette: 0.52, bokeh: 0.8
  });
  var GOLDEN = state({ /* the very end: a cinematic golden hour sunset */
    skyTop: '#1c2350', skyMid: '#6a3a72', skyLow: '#e2745a', skyBot: '#ffd27e',
    sunOp: 1, sunX: 64, sunY: 74, sunHue: 0.9, sunSize: 2.1, rays: 0.55, gold: 1, veil: 0.8,
    stars: 0.06, cloudStorm: 0.1, rain: 0, wet: 0.32, mist: 0.22, shade: 0.1,
    hillFar: '#6e4c72', hillMid: '#3d2f58', hillNear: '#231d3a',
    roadTop: '#3a2a48', roadBot: '#0d0a18', roadWarm: 1.4, lamp: 0.95,
    tone: 0, vignette: 0.44, bokeh: 0.7
  });

  var WARM = [255, 190, 110];

  /* ---------- geometry ---------- */
  function top(el) { return el.getBoundingClientRect().top + window.scrollY; }

  function refresh() {
    var V = window.innerHeight || 800;
    var ids = ['ringan', 'kecil', 'badai', 'kembali', 'lampu', 'surat'];
    var el = {};
    for (var i = 0; i < ids.length; i++) {
      el[ids[i]] = document.getElementById(ids[i]);
      if (!el[ids[i]]) return;
    }
    var r = top(el.ringan), k = top(el.kecil), b = top(el.badai), kb = top(el.kembali), l = top(el.lampu), s = top(el.surat);
    var base = Math.max(220, r + 1.3 * V);
    var maxY = Math.max(1, docEl.scrollHeight - V);

    keys = [
      { y: 0, s: DAWN },
      { y: base, s: GOLD },
      { y: Math.max(base + 80, k - 0.9 * V), s: GOLD },
      { y: Math.max(base + 160, b - 0.72 * V), s: GOLD },
      { y: Math.max(base + 240, b - 0.44 * V), s: STORM },
      { y: Math.max(base + 320, kb - 0.66 * V), s: STORM },
      { y: Math.max(base + 400, kb + 0.04 * V), s: CLEARING },
      { y: Math.max(base + 480, l - 0.38 * V), s: CLEARING },
      { y: Math.max(base + 560, l + 0.30 * V), s: LAMPS },
      { y: Math.max(base + 640, s - 1.05 * V), s: LAMPS },
      { y: Math.max(base + 720, s - 0.30 * V), s: GOLDEN }
    ].sort(function (a, b) { return a.y - b.y; });

    /* gap: how far apart they are, in walker units · reach: 1 means hands joined */
    var sStart = Math.max(240, b - 1.05 * V);
    var sEnd = Math.max(sStart + 120, kb - 0.30 * V);
    gapKeys = [
      { y: 0, gap: 28, reach: 1 },
      { y: Math.max(160, sStart - 0.10 * V), gap: 28, reach: 1 },
      { y: sStart + 0.05 * V, gap: 86, reach: 0.15 },
      { y: sStart + 0.22 * V, gap: 150, reach: 0 },
      { y: sEnd - 0.10 * V, gap: 150, reach: 0 },
      { y: sEnd + 0.10 * V, gap: 80, reach: 0.3 },
      { y: Math.max(sEnd + 0.30 * V, l - 0.1 * V), gap: 28, reach: 1 },
      { y: maxY + 400, gap: 28, reach: 1 }
    ].sort(function (a, b) { return a.y - b.y; });

    /* where they stand along the road: left to right while together, waiting while apart */
    var pA = 0.40;
    wxKeys = [
      { y: 0, p: 0 },
      { y: sStart, p: pA },
      { y: sEnd, p: pA },
      { y: maxY, p: 1 }
    ];

    geo = { r: r, k: k, b: b, kb: kb, l: l, s: s, V: V, maxY: maxY };
    measureWalkers();
  }

  function sample(arr, y) {
    if (!arr.length) return null;
    if (y <= arr[0].y) return { a: arr[0], b: arr[0], t: 0 };
    var last = arr[arr.length - 1];
    if (y >= last.y) return { a: last, b: last, t: 0 };
    for (var i = 0; i < arr.length - 1; i++) {
      if (y >= arr[i].y && y < arr[i + 1].y) {
        var span = arr[i + 1].y - arr[i].y || 1;
        return { a: arr[i], b: arr[i + 1], t: (y - arr[i].y) / span };
      }
    }
    return { a: last, b: last, t: 0 };
  }

  function moodAt(y) {
    var f = sample(keys, y);
    if (!f) return DAWN;
    return mixState(f.a.s, f.b.s, smooth(f.t));
  }

  /* ---------- the land: ridges, a wet road, silhouettes ---------- */
  var LAYER_FAR = { base: 0.695, a1: 0.060, f1: 5.1, p1: 1.2, a2: 0.030, f2: 11.0, p2: 0.4, a3: 0.010, f3: 23.0, p3: 2.1 };
  var LAYER_MID = { base: 0.772, a1: 0.044, f1: 6.3, p1: 2.2, a2: 0.020, f2: 13.0, p2: 1.1, a3: 0.006, f3: 27.0, p3: 0.3 };
  var LAYER_NEAR = { base: 0.838, a1: 0.026, f1: 7.4, p1: 0.7, a2: 0.011, f2: 15.0, p2: 3.3, a3: 0.004, f3: 31.0, p3: 1.9 };

  function ridgeY(x, cfg) {
    var u = x / W;
    return H * (cfg.base + cfg.a1 * Math.sin(u * cfg.f1 + cfg.p1) + cfg.a2 * Math.sin(u * cfg.f2 + cfg.p2) + cfg.a3 * Math.sin(u * cfg.f3 + cfg.p3));
  }
  function roadY(x) {
    return H * (0.886 + 0.005 * Math.sin((x / W) * 2.4 + 0.6) + 0.002 * Math.sin((x / W) * 6.1 + 1.3));
  }
  function ridgeLine(ctx, cfg, step) {
    ctx.beginPath();
    ctx.moveTo(0, ridgeY(0, cfg));
    for (var x = step; x < W; x += step) ctx.lineTo(x, ridgeY(x, cfg));
    ctx.lineTo(W, ridgeY(W, cfg));
  }
  function drawLayer(ctx, cfg, color, hazeCol, hazeAmt) {
    var topY = H * (cfg.base - cfg.a1 - cfg.a2 - cfg.a3);
    var botY = H * (cfg.base + cfg.a2);
    var g = ctx.createLinearGradient(0, topY, 0, botY + H * 0.02);
    g.addColorStop(0, css(mix(color, hazeCol, hazeAmt)));
    g.addColorStop(1, css(color));
    ridgeLine(ctx, cfg, W > 900 ? 7 : 5);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }
  function roadPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, roadY(0));
    for (var x = 6; x < W; x += 6) ctx.lineTo(x, roadY(x));
    ctx.lineTo(W, roadY(W));
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
  }

  function drawLand(v) {
    var ctx = landCtx;
    ctx.clearRect(0, 0, W, H);
    var sx = (v.sunX / 100) * W;

    /* the glow of a low sun sits behind the far ridge, so the ridge reads as a silhouette */
    if (v.sunOp > 0.05) {
      var sy = H * (v.sunY / 100);
      var bg = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(W * 0.62, 520));
      var warm = mix([255, 240, 210], [255, 150, 90], v.sunHue);
      bg.addColorStop(0, rgba(warm, (0.62 * v.sunOp).toFixed(3)));
      bg.addColorStop(0.35, rgba(warm, (0.2 * v.sunOp).toFixed(3)));
      bg.addColorStop(1, rgba(warm, '0'));
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H * 0.86);
    }

    drawLayer(ctx, LAYER_FAR, v.hillFar, v.skyLow, 0.42);
    /* rim light on the far ridge at golden hour */
    if (v.gold > 0.02) {
      ridgeLine(ctx, LAYER_FAR, W > 900 ? 7 : 5);
      ctx.strokeStyle = rgba([255, 196, 120], (0.5 * v.gold).toFixed(3));
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    drawLayer(ctx, LAYER_MID, v.hillMid, v.skyLow, 0.16);
    drawLayer(ctx, LAYER_NEAR, v.hillNear, v.skyLow, 0.07);

    /* trees on the near ridge: small silhouettes, always there */
    ctx.fillStyle = css(mix(v.hillNear, [0, 0, 0], 0.12));
    for (var t = 0; t < trees.length; t++) {
      var tr = trees[t];
      var ty = ridgeY(tr.x, LAYER_NEAR) + 1;
      var s = tr.s;
      ctx.beginPath();
      ctx.moveTo(tr.x - s * 0.55, ty + 2);
      ctx.lineTo(tr.x, ty - s);
      ctx.lineTo(tr.x + s * 0.55, ty + 2);
      ctx.closePath();
      ctx.fill();
    }

    /* lights left on in the hills */
    if (v.lamp > 0.02) {
      for (var i = 0; i < lamps.length; i++) {
        var lp = lamps[i];
        var raw = clamp((v.lamp - lp.th) / (1 - lp.th), 0, 1);
        if (raw < 0.01) continue;
        var lit = smooth(raw) * lp.strength;
        var R = lp.r * 8.5;
        var g = ctx.createRadialGradient(lp.x, lp.y, 0, lp.x, lp.y, R);
        g.addColorStop(0, rgba([255, 226, 170], (0.82 * lit).toFixed(3)));
        g.addColorStop(0.22, rgba([255, 190, 118], (0.30 * lit).toFixed(3)));
        g.addColorStop(1, rgba([255, 180, 100], '0'));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, R, 0, 6.2832);
        ctx.fill();
        ctx.fillStyle = rgba([255, 244, 214], lit.toFixed(3));
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, lp.r, 0, 6.2832);
        ctx.fill();
      }
    }

    /* the road */
    var rTop = H * 0.88, rBot = H * 1.01;
    var rg = ctx.createLinearGradient(0, rTop, 0, rBot);
    rg.addColorStop(0, css(v.roadTop));
    rg.addColorStop(1, css(v.roadBot));
    roadPath(ctx);
    ctx.fillStyle = rg;
    ctx.fill();

    if (v.roadWarm > 0.02) {
      ctx.save();
      roadPath(ctx);
      ctx.clip();
      /* the low sun spilling across the asphalt */
      var wg = ctx.createRadialGradient(sx, rTop + H * 0.01, 0, sx, rTop + H * 0.01, Math.max(W * 0.55, 360));
      wg.addColorStop(0, rgba([255, 190, 120], Math.min(1, 0.42 * v.roadWarm).toFixed(3)));
      wg.addColorStop(0.45, rgba([255, 160, 110], (0.13 * v.roadWarm).toFixed(3)));
      wg.addColorStop(1, rgba([255, 150, 100], '0'));
      ctx.fillStyle = wg;
      ctx.fillRect(0, rTop - H * 0.02, W, H * 0.16);

      /* wet reflections of the near lamps */
      var wet = v.wet * Math.min(1, v.roadWarm);
      if (wet > 0.02) {
        for (var j = 0; j < lamps.length; j++) {
          var lr = lamps[j];
          if (!lr.reflect) continue;
          var rl = smooth(clamp((v.lamp - lr.th) / (1 - lr.th), 0, 1));
          if (rl < 0.03) continue;
          var ry = roadY(lr.x) + 16;
          ctx.save();
          ctx.translate(lr.x, ry);
          ctx.scale(1, 0.26);
          var ref = ctx.createRadialGradient(0, 0, 0, 0, 0, 46);
          ref.addColorStop(0, rgba([255, 210, 140], (0.5 * rl * wet * lr.strength).toFixed(3)));
          ref.addColorStop(1, rgba([255, 180, 100], '0'));
          ctx.fillStyle = ref;
          ctx.beginPath();
          ctx.arc(0, 0, 46, 0, 6.2832);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();

      /* rim light along the crest of the road */
      ctx.beginPath();
      ctx.moveTo(0, roadY(0));
      for (var x = 6; x < W; x += 6) ctx.lineTo(x, roadY(x));
      ctx.lineTo(W, roadY(W));
      ctx.strokeStyle = rgba(mix(WARM, v.skyBot, 0.35), Math.min(1, 0.34 * v.roadWarm).toFixed(3));
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  /* ---------- DOM particles ---------- */
  function rndGen(seed) {
    return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  }
  var trees = [];

  function buildTrees() {
    trees = [];
    var rnd = rndGen(515151);
    var n = W < 680 ? 14 : 30;
    for (var i = 0; i < n; i++) {
      trees.push({ x: rnd() * W, s: 7 + rnd() * 16 + (rnd() > 0.85 ? 10 : 0) });
    }
  }

  function buildStars() {
    starsEl.innerHTML = '';
    stars = [];
    var rnd = rndGen(20261231);
    var n = window.innerWidth < 680 ? 74 : 150;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < n; i++) {
      var size = 0.9 + rnd() * 1.1 + (rnd() > 0.9 ? 0.9 : 0);
      var x = rnd() * 100;
      var ty = rnd();
      var y = ty * ty * 58 + rnd() * 4;
      var s = document.createElement('span');
      s.className = 'star';
      s.style.left = x.toFixed(2) + '%';
      s.style.top = y.toFixed(2) + '%';
      s.style.width = size.toFixed(2) + 'px';
      s.style.height = size.toFixed(2) + 'px';
      if (rnd() > 0.72) s.style.background = '#ffe9c9';
      else if (rnd() > 0.6) s.style.background = '#cfe0ff';
      var inner = document.createElement('i');
      inner.style.setProperty('--tw', rnd() > 0.5 ? '0.95' : '0.55');
      inner.style.animationDuration = (2.6 + rnd() * 4.5).toFixed(2) + 's';
      inner.style.animationDelay = (-rnd() * 6).toFixed(2) + 's';
      s.appendChild(inner);
      frag.appendChild(s);
      stars.push({ el: s, th: rnd() * 0.55, base: 0.45 + rnd() * 0.55 });
    }
    starsEl.appendChild(frag);
    lastStars = -1;
  }

  function buildLamps() {
    lamps = [];
    var rnd = rndGen(777001);
    var count = W < 680 ? 15 : 28;
    var roadTopMin = H * 0.886;
    for (var i = 0; i < count; i++) {
      var isNear = rnd() > 0.42;
      var cfg = isNear ? LAYER_NEAR : LAYER_MID;
      var x = rnd() * W;
      var base = ridgeY(x, cfg);
      var maxDepth = Math.max(4, (roadTopMin - 8 - base) * 0.72);
      var y = base + 3 + rnd() * maxDepth;
      var r = isNear ? 1.5 + rnd() * 1.1 : 1.0 + rnd() * 0.9;
      lamps.push({
        x: x, y: y, r: r, th: isNear ? 0.28 + rnd() * 0.52 : rnd() * 0.34,
        strength: 0.55 + rnd() * 0.45, reflect: isNear && rnd() > 0.25
      });
    }
  }

  function buildBokeh() {
    bokehEl.innerHTML = '';
    bokeh = [];
    var rnd = rndGen(909090);
    var n = W < 680 ? 4 : 8;
    for (var i = 0; i < n; i++) {
      var el = document.createElement('span');
      el.className = 'orb';
      var size = 36 + rnd() * 110;
      el.style.width = size.toFixed(0) + 'px';
      el.style.height = size.toFixed(0) + 'px';
      el.style.left = (4 + rnd() * 88).toFixed(1) + '%';
      el.style.top = (50 + rnd() * 32).toFixed(1) + '%';
      el.style.setProperty('--dur', (9 + rnd() * 9).toFixed(1) + 's');
      el.style.setProperty('--del', (-rnd() * 10).toFixed(1) + 's');
      bokehEl.appendChild(el);
      bokeh.push({ el: el, th: rnd() * 0.6, strength: 0.35 + rnd() * 0.5 });
    }
  }

  function buildRain() {
    drops = [];
    var rnd = rndGen(31337);
    var area = W * H;
    /* three layers: far drizzle, mid rain, near heavy streaks */
    var nFar = Math.round(clamp(area / 2600, 90, 520));
    var nMid = Math.round(clamp(area / 5200, 50, 300));
    var nNear = Math.round(clamp(area / 9000, 30, 170));
    var i, d;
    for (i = 0; i < nFar; i++) { d = rnd(); drops.push({ layer: 0, x: rnd() * W * 1.3 - W * 0.15, y: rnd() * H, len: 7 + d * 9, speed: 520 + d * 260, a: 0.14 + d * 0.16, w: 0.6 + d * 0.4, rank: rnd(), c: '186,206,232' }); }
    for (i = 0; i < nMid; i++) { d = rnd(); drops.push({ layer: 1, x: rnd() * W * 1.3 - W * 0.15, y: rnd() * H, len: 16 + d * 18, speed: 760 + d * 300, a: 0.24 + d * 0.22, w: 0.9 + d * 0.5, rank: rnd(), c: '204,220,244' }); }
    for (i = 0; i < nNear; i++) { d = rnd(); drops.push({ layer: 2, x: rnd() * W * 1.3 - W * 0.15, y: rnd() * H, len: 44 + d * 54, speed: 1150 + d * 420, a: 0.3 + d * 0.26, w: 1.5 + d * 1.4, rank: rnd(), c: '226,236,252' }); }
    ripples = [];
  }

  /* ---------- the walkers ---------- */
  var walkerGeo = { travel: 800, margin: 60, ww: 170 };
  var AUTO_MAX = 0.24;
  var autoF = 0, lastPx = -1, lastFrame = 0, walking = false, stormyShown = false;

  function measureWalkers() {
    if (!walkersEl || !stage) return;
    var stageW = stage.clientWidth || window.innerWidth || W;
    var ww = walkersEl.offsetWidth || 170;
    var margin = clamp(stageW * 0.06, 17.6, 96);
    walkerGeo = { travel: Math.max(30, stageW - ww - margin * 2), margin: margin, ww: ww };
  }

  function gapAt(y) {
    var f = sample(gapKeys, y);
    if (!f) return { gap: 28, reach: 1 };
    var t = smooth(f.t);
    return { gap: f.a.gap + (f.b.gap - f.a.gap) * t, reach: f.a.reach + (f.b.reach - f.a.reach) * t };
  }

  /* how far along the road they are, 0..1, from scroll alone */
  function walkAt(y) {
    var f = sample(wxKeys, y);
    if (!f) return { p: 0, max: 1 };
    var t = smooth(f.t);
    var p = f.a.p + (f.b.p - f.a.p) * t;
    var max = 1;
    for (var i = 0; i < wxKeys.length; i++) {
      if (wxKeys[i].p > p + 0.001) { max = wxKeys[i].p; break; }
    }
    return { p: p, max: max };
  }

  /* ---------- painting ---------- */
  var lastSig = '';

  function paint(y) {
    var v = moodAt(y);
    var w = world;
    w.style.setProperty('--storm', clamp(v.cloudStorm, 0, 1).toFixed(3));
    w.style.setProperty('--gold', clamp(v.rays, 0, 1).toFixed(3));

    skyEl.style.background = 'linear-gradient(180deg,' + css(v.skyTop) + ' 0%,' + css(v.skyMid) + ' 36%,' + css(v.skyLow) + ' 66%,' + css(v.skyBot) + ' 92%)';
    var hue = v.sunHue;
    sunEl.style.left = v.sunX.toFixed(1) + '%';
    sunEl.style.top = v.sunY.toFixed(1) + '%';
    sunEl.style.width = 'min(76vw, ' + (680 * v.sunSize).toFixed(0) + 'px)';
    sunEl.style.opacity = v.sunOp.toFixed(3);
    var c0 = mix([255, 250, 236], [255, 206, 140], hue);
    var c1 = mix([255, 226, 168], [255, 150, 90], hue);
    var c2 = mix([255, 168, 108], [255, 96, 70], hue);
    if (sunDisc) sunDisc.style.background = 'radial-gradient(circle at 50% 46%, ' + css(c0) + ' 0%, ' + css(c1) + ' 42%, ' + css(c2) + ' 64%, ' + rgba(c2, 0) + ' 72%)';
    if (sunHaze) sunHaze.style.background = 'radial-gradient(circle, ' + rgba(c1, (0.6 * Math.min(1, v.sunOp + 0.1)).toFixed(3)) + ' 0%, ' + rgba(c2, (0.26 * Math.min(1, v.sunOp + 0.1)).toFixed(3)) + ' 30%, ' + rgba(c2, '0.08') + ' 52%, ' + rgba(c2, 0) + ' 72%)';
    if (sunVeil) sunVeil.style.opacity = (v.veil * 0.5).toFixed(3);

    starsEl.style.opacity = v.stars.toFixed(3);
    washEl.style.opacity = '0';
    mistEl.style.opacity = v.mist.toFixed(3);
    vignetteEl.style.opacity = v.vignette.toFixed(3);
    /* the shade belongs to the letter only; the journey stays readable */
    if (letterShadeEl) letterShadeEl.style.opacity = letterOn ? v.shade.toFixed(3) : '0';
    if (stage) stage.style.opacity = '1';

    var sig = [v.skyTop, v.skyMid, v.skyLow, v.skyBot, v.hillFar, v.hillMid, v.hillNear, v.roadTop, v.roadBot, v.sunX, v.sunY, v.sunOp, v.gold, v.lamp, v.roadWarm, v.wet].join('|');
    if (sig !== lastSig) {
      lastSig = sig;
      drawLand(v);
    }

    for (var i = 0; i < bokeh.length; i++) {
      var b = bokeh[i];
      var o = clamp((v.bokeh - b.th) / (1 - b.th), 0, 1);
      b.el.style.opacity = (o * b.strength).toFixed(3);
    }
    return v;
  }

  /* ---------- rain ---------- */
  var flashI = 0, boltPts = null;

  function resetDrop(d, top) {
    d.x = Math.random() * W * 1.35 - W * 0.1;
    d.y = top ? -d.len - Math.random() * 80 : Math.random() * H;
    return d;
  }

  function makeBolt() {
    var pts = [];
    var x = W * (0.12 + Math.random() * 0.7);
    var y = -10;
    pts.push([x, y]);
    while (y < H * 0.80) {
      y += 14 + Math.random() * 26;
      x += (Math.random() - 0.5) * 34;
      pts.push([x, y]);
      if (Math.random() > 0.82) {
        /* a short fork */
        var fx = x, fy = y;
        for (var k = 0; k < 3; k++) {
          fx += 10 + Math.random() * 16; fy += 10 + Math.random() * 16;
          pts.push(null, [fx, fy]);
        }
        pts.push(null, [x, y]);
      }
    }
    return pts;
  }

  function drawBolt(ctx, pts, a) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(200,220,255,' + (0.35 * a).toFixed(3) + ')';
    ctx.lineWidth = 9;
    ctx.shadowColor = 'rgba(170,200,255,.9)';
    ctx.shadowBlur = 26;
    ctx.beginPath();
    var pen = false;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!p) { pen = false; continue; }
      if (!pen) { ctx.moveTo(p[0], p[1]); pen = true; } else ctx.lineTo(p[0], p[1]);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,252,244,' + (0.95 * a).toFixed(3) + ')';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawRain(dt, now) {
    if (!rainCtx || !frontCtx) return;
    var active = rainLevel > 0.02;
    var backOn = active || drawRain.wasOn;
    if (!active && !drawRain.wasOn) return;
    drawRain.wasOn = active;
    rainCtx.clearRect(0, 0, W, H);
    frontCtx.clearRect(0, 0, W, H);
    if (!active) return;

    var lv = rainLevel;
    var st = stormLevel;
    var wind = 0.16 + st * 0.16;
    var k = dt * 60;

    /* splashes on the road come first, underneath the falling streaks */
    if (ripples.length < 260 && Math.random() < lv * 0.95) {
      var tries = 1 + Math.round(lv * 3 + st * 3);
      for (var n = 0; n < tries; n++) {
        var rx = Math.random() * W;
        var ry = roadY(rx) + Math.random() * (H - roadY(rx)) * 0.96 + 4;
        ripples.push({ x: rx, y: ry, t: 0, life: 0.42 + Math.random() * 0.34, r: 5 + Math.random() * 11 * (0.5 + (ry - H * 0.88) / (H * 0.12)) });
      }
    }
    rainCtx.lineCap = 'round';
    for (var r = ripples.length - 1; r >= 0; r--) {
      var rp = ripples[r];
      rp.t += dt;
      var u = rp.t / rp.life;
      if (u >= 1) { ripples.splice(r, 1); continue; }
      var a = (1 - u) * 0.5 * lv;
      var rad = 1 + rp.r * u;
      rainCtx.strokeStyle = 'rgba(210,226,250,' + a.toFixed(3) + ')';
      rainCtx.lineWidth = 1.1;
      rainCtx.beginPath();
      rainCtx.ellipse(rp.x, rp.y, rad, rad * 0.3, 0, 0, 6.2832);
      rainCtx.stroke();
      if (u < 0.4) {
        rainCtx.beginPath();
        rainCtx.moveTo(rp.x - rad * 0.2, rp.y);
        rainCtx.lineTo(rp.x - rad * 0.45, rp.y - rad * 0.7 * (1 - u));
        rainCtx.moveTo(rp.x + rad * 0.2, rp.y);
        rainCtx.lineTo(rp.x + rad * 0.45, rp.y - rad * 0.7 * (1 - u));
        rainCtx.stroke();
      }
    }

    var speedK = 1 + st * 0.55;
    var lenK = 1 + st * 0.7;
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      if (d.rank > lv * 1.02) continue;
      d.y += d.speed * speedK * dt;
      d.x -= d.speed * wind * speedK * dt;
      if (d.y > H + 20) { resetDrop(d, true); }
      if (d.x < -W * 0.2) d.x += W * 1.35;
      var len = d.len * lenK;
      var ctx = d.layer === 2 ? frontCtx : rainCtx;
      var aa = d.a * Math.min(1, lv * 1.25) * (d.layer === 2 ? (0.75 + st * 0.5) : 1);
      ctx.strokeStyle = 'rgba(' + d.c + ',' + Math.min(1, aa).toFixed(3) + ')';
      ctx.lineWidth = d.w * (1 + st * (d.layer === 2 ? 0.8 : 0.3));
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + len * wind * 1.6, d.y - len);
      ctx.stroke();
    }
    /* wind-blown sheets of water during the storm */
    if (st > 0.5) {
      var g = frontCtx.createLinearGradient(0, H * 0.1, W, H * 0.9);
      g.addColorStop(0, 'rgba(160,185,220,0)');
      g.addColorStop(0.5, 'rgba(160,185,220,' + (0.07 * (st - 0.5) * 2).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(160,185,220,0)');
      frontCtx.fillStyle = g;
      frontCtx.fillRect(0, 0, W, H);
    }
  }

  /* ---------- the loop ---------- */
  var loopOn = false, lastT = 0;

  function tick(now) {
    if (!loopOn) return;
    var dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    clock += dt;

    /* the weather settles on its own, even when the page is left resting */
    var ease = 1 - Math.pow(1 - 0.06, dt * 60);
    rainLevel += (rainTarget - rainLevel) * ease;
    stormLevel += (stormTarget - stormLevel) * ease;
    if (Math.abs(rainTarget - rainLevel) < 0.001) rainLevel = rainTarget;
    if (Math.abs(stormTarget - stormLevel) < 0.001) stormLevel = stormTarget;

    if (flashI > 0.01 || (stormLevel > 0.62 && now > flashNext && !reduced)) {
      if (flashI <= 0.01) {
        boltPts = Math.random() > 0.35 ? makeBolt() : null;
        flashT0 = now;
        flashNext = now + 1800 + Math.random() * 4200;
      }
      var e = (now - flashT0) / 1000;
      /* a first strike, a small after-flicker */
      flashI = Math.max(Math.exp(-e * 9), e > 0.14 ? 0.7 * Math.exp(-(e - 0.14) * 13) : 0) * Math.min(1, stormLevel);
      if (e > 0.8) flashI = 0;
      if (flashI < 0.01) { flashI = 0; boltPts = null; }
    }
    if (lightningEl) lightningEl.style.opacity = (flashI * 0.9).toFixed(3);
    if (rainCtx) drawRain(dt, now);
    if (boltPts && flashI > 0.06 && frontCtx) drawBolt(frontCtx, boltPts, flashI);
    if (umbrella && rainLevel > 0.15) {
      var sway = reduced ? 0 : Math.sin(clock * 1.7) * 1.4 + Math.sin(clock * 4.1) * 0.5 * stormLevel;
      umbrella.setAttribute('transform', 'translate(' + (curGap / 2).toFixed(2) + ' 0) rotate(' + sway.toFixed(2) + ' 240 196)');
    }
    window.requestAnimationFrame(tick);
  }

  var curGap = 28;

  /* ---------- lifecycle ---------- */
  function init() {
    world = document.querySelector('.world');
    skyEl = document.getElementById('sky');
    sunEl = document.getElementById('sun');
    if (sunEl) { sunDisc = sunEl.querySelector('.sun-disc'); sunHaze = sunEl.querySelector('.sun-haze'); }
    sunVeil = document.getElementById('sunVeil');
    starsEl = document.getElementById('stars');
    landCanvas = document.getElementById('land'); landCtx = landCanvas && landCanvas.getContext('2d');
    mistEl = document.getElementById('mist');
    washEl = document.getElementById('wash');
    rainCanvas = document.getElementById('rain'); rainCtx = rainCanvas && rainCanvas.getContext('2d');
    frontCanvas = document.getElementById('rainFront'); frontCtx = frontCanvas && frontCanvas.getContext('2d');
    lightningEl = document.getElementById('lightning');
    vignetteEl = document.querySelector('.vignette');
    letterShadeEl = document.getElementById('letterShade');
    bokehEl = document.getElementById('bokeh');
    stage = document.getElementById('stage');
    walkersEl = document.getElementById('walkers');
    nick = document.getElementById('nick');
    cath = document.getElementById('cath');
    nickMass = nick && nick.querySelector('.mass');
    cathMass = cath && cath.querySelector('.mass');
    nickReach = document.getElementById('nickReach');
    cathReach = document.getElementById('cathReach');
    umbrella = document.getElementById('umbrella');
    if (!world || !skyEl || !rainCtx) return;

    resize();
    refresh();
    lastY = -1;
  }

  function resize() {
    W = window.innerWidth || 1280;
    H = window.innerHeight || 800;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    [rainCanvas, frontCanvas, landCanvas].forEach(function (c) {
      if (!c) return;
      c.width = Math.round(W * DPR);
      c.height = Math.round(H * DPR);
      c.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
    });
    buildTrees();
    buildStars();
    buildLamps();
    buildBokeh();
    buildRain();
    ripples = [];
    lastSig = '';
    measureWalkers();
  }

  function update(y) {
    if (!geo) refresh();
    curY = y;
    var now = performance.now();
    if (lastY < 0 || Math.abs(y - lastY) > 0.6) { lastMove = now; lastY = y; }

    var v = paint(y);
    if (!v) return;
    rainTarget = clamp(v.rain, 0, 1);
    stormTarget = clamp(v.cloudStorm, 0, 1);
    if (reduced) {
      rainLevel = rainTarget;
      stormLevel = stormTarget;
    } else if (!loopOn) {
      var k = 0.06;
      rainLevel += (rainTarget - rainLevel) * k;
      stormLevel += (stormTarget - stormLevel) * k;
    }

    /* the two of them */
    if (!walkersEl || !geo) return;
    var g = gapAt(y);
    curGap = g.gap;
    if (nickMass) nickMass.style.transform = 'translateX(' + (-g.gap / 2).toFixed(2) + 'px)';
    if (cathMass) cathMass.style.transform = 'translateX(' + (g.gap / 2).toFixed(2) + 'px)';
    if (nickReach) nickReach.style.transform = 'rotate(' + (-15 * g.reach).toFixed(2) + 'deg)';
    if (cathReach) cathReach.style.transform = 'rotate(' + (18 * g.reach).toFixed(2) + 'deg)';
    if (joined) joined.style.opacity = clamp((g.reach - 0.55) / 0.45, 0, 1).toFixed(3);

    var stormy = v.cloudStorm > 0.42;
    var wk = walkAt(y);
    /* if nobody is scrolling, they keep strolling on their own, but never past
       their next stopping point */
    if (started && !reduced && !stormy && now - lastMove > 1600 && document.visibilityState !== 'hidden') {
      var dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0;
      if (autoF < AUTO_MAX) autoF = Math.min(AUTO_MAX, autoF + 0.014 * dt * (1 - autoF));
    }
    var px = walkerGeo.travel * (wk.p + (1 - wk.p) * autoF);
    px = clamp(px, 0, walkerGeo.travel);
    walkersEl.style.transform = 'translate3d(' + px.toFixed(2) + 'px,0,0)';

    var moving = lastPx < 0 ? false : Math.abs(px - lastPx) > 0.02;
    lastPx = px;
    lastFrame = now;
    var shouldWalk = moving && !stormy && !letterOn;
    if (shouldWalk !== walking) {
      walking = shouldWalk;
      [nick, cath].forEach(function (f) { if (f) f.classList.toggle('walking', walking); });
    }
    if (stormy !== stormyShown) {
      stormyShown = stormy;
      [nick, cath].forEach(function (f) { if (f) f.classList.toggle('stormy', stormy); });
    }
    if (umbrella) umbrella.style.opacity = (v.rain > 0.2 && !letterOn) ? '1' : '0';

    /* first paint of the rain, even with motion reduced */
    if (!loopOn && rainLevel > 0.02) drawRain(0.016, now);
  }

  function startIntro() {
    started = true;
    doorMode = false;
    if (!loopOn && !reduced) {
      loopOn = true;
      lastT = performance.now();
      window.requestAnimationFrame(tick);
    }
    update(curY);
  }

  function backToDoor() {
    started = false;
    doorMode = true;
    loopOn = false;
    autoF = 0; lastPx = -1; lastMove = -99999;
    flashI = 0; boltPts = null; ripples = [];
    if (umbrella) umbrella.style.opacity = '0';
    if (lightningEl) lightningEl.style.opacity = '0';
    [nick, cath].forEach(function (f) { if (f) f.classList.remove('walking', 'stormy'); });
    walking = false; stormyShown = false;
    curY = 0;
    letterOn = false;
    rainLevel = 0; stormLevel = 0; drawRain.wasOn = false;
    if (rainCtx) { rainCtx.clearRect(0, 0, W, H); frontCtx.clearRect(0, 0, W, H); }
    update(0);
    /* the door is its own painting: dusk, no rain */
    rainLevel = 0; stormLevel = 0;
    var w = world;
    w.style.setProperty('--storm', '0');
    w.style.setProperty('--gold', '0');
    paintDoor();
  }

  function paintDoor() {
    var v = BLUEHOUR;
    skyEl.style.background = 'linear-gradient(180deg,' + css(v.skyTop) + ' 0%,' + css(v.skyMid) + ' 36%,' + css(v.skyLow) + ' 66%,' + css(v.skyBot) + ' 92%)';
    sunEl.style.left = v.sunX + '%'; sunEl.style.top = v.sunY + '%';
    sunEl.style.width = 'min(76vw, ' + Math.round(680 * v.sunSize) + 'px)';
    sunEl.style.opacity = v.sunOp;
    if (sunVeil) sunVeil.style.opacity = (v.veil * 0.5).toFixed(3);
    starsEl.style.opacity = v.stars;
    washEl.style.opacity = '0';
    mistEl.style.opacity = v.mist;
    vignetteEl.style.opacity = v.vignette;
    if (letterShadeEl) letterShadeEl.style.opacity = v.shade;
    for (var i = 0; i < bokeh.length; i++) bokeh[i].el.style.opacity = '0';
    lastSig = '';
    drawLand(v);
  }

  function setLetter(on) {
    if (on === letterOn) return;
    letterOn = on;
    if (!geo) return;
    paint(curY);
    if (!loopOn && rainLevel > 0.02) drawRain(0.016, performance.now());
  }

  window.PulangScene = {
    setLetter: setLetter,
    init: init,
    refresh: refresh,
    update: update,
    startIntro: startIntro,
    backToDoor: backToDoor,
    debug: function () {
      return {
        y: Math.round(curY), rain: +rainLevel.toFixed(3), storm: +stormLevel.toFixed(3),
        px: Math.round(lastPx), travel: Math.round(walkerGeo.travel), gap: Math.round(curGap),
        walking: walking, stormy: stormyShown, started: started, loop: loopOn,
        geo: geo ? Object.keys(geo).reduce(function (o, k) { o[k] = Math.round(geo[k]); return o; }, {}) : null
      };
    }
  };
})();
