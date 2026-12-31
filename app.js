(() => {
  "use strict";

  /* ---------- Content ---------- */

  const POEM = [
    "يا ريحُ لَولا أنَّ فيكِ بَقِيَّةً",
    "من طيبِ عبلةَ مُتَّ قبلَ لقاكِ",
    "يا عبلُ ما أحْشى الحمامَ وإنَّما",
    "أحْشى على عينيكِ وقتَ بُكاكِ",
  ];

  const WHISPER = "تزعلك الدنيا وأراضيك أنا";

  const CODE = [
    'const bouquet = new Bouquet({ roses: 23 })',
    'const light = new PointLight("#ffd9c2", 1.6)',
    '',
    'for (const rose of bouquet.roses) {',
    '  rose.petals.fly(light, { ease: "soft" })',
    '  rose.color = mix("#c4122f", "#ff5c77", 0.4)',
    '}',
    'bouquet.wrap(paper, { ribbon: "gold", bow: 2 })',
    'butterfly.land(bouquet.roses[7], { soft: 1 })',
    '',
    'letter.open({',
    '  to: "مهرتى",',
    '  from: "سقراط",',
    '  poem: [',
    ...POEM.map((line) => `    "${line}",`),
    '  ],',
    '  paper: "ivory", ink: "#33131c", seal: "gold"',
    '})',
    `whisper("${WHISPER}")`,
  ];

  /* ---------- DOM ---------- */

  const $ = (sel) => document.querySelector(sel);
  const canvas = $("#bouquet");
  const ctx = canvas.getContext("2d");
  const sceneEl = $("#scene");
  const codeEl = $("#code");
  const letterEl = $("#letter");
  const poemEl = $("#poem");
  const whisperEl = $("#whisper");
  const skipBtn = $("#skip");
  const replayBtn = $("#replay");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const rng = Math.random;

  /* ---------- Typing engine ---------- */

  let runId = 0;
  let skip = false;
  let t0 = performance.now();

  const sleep = (ms) =>
    skip ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));

  async function typeText(src, id, render, speed) {
    for (let i = 1; i <= src.length; i++) {
      if (id !== runId) return false;
      if (skip) break;
      render(src.slice(0, i), true);
      await sleep(src[i - 1] === "\n" ? speed * 4 : speed);
    }
    if (id !== runId) return false;
    render(src, false);
    return true;
  }

  /* ---------- Syntax highlighting for the code panel ---------- */

  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const TOKEN = /("[^"]*"?)|(\b(?:const|for|of|new)\b)|(\b\d+(?:\.\d+)?\b)/g;

  function highlight(src) {
    let out = "";
    let last = 0;
    for (const m of src.matchAll(TOKEN)) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? "str" : m[2] ? "kw" : "num";
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  const caretSpan = () => {
    const c = document.createElement("span");
    c.className = "caret";
    return c;
  };

  function renderCode(text, caret) {
    codeEl.innerHTML = highlight(text) + (caret ? '<span class="caret"></span>' : "");
    codeEl.scrollTop = codeEl.scrollHeight;
  }

  function renderPoem(text, caret) {
    poemEl.replaceChildren();
    const lines = text.split("\n");
    lines.forEach((line, i) => {
      const p = document.createElement("p");
      p.textContent = line;
      if (caret && i === lines.length - 1) p.append(caretSpan());
      poemEl.append(p);
    });
  }

  function renderWhisper(text, caret) {
    whisperEl.textContent = text;
    if (caret) whisperEl.append(caretSpan());
  }

  /* ---------- Bouquet scene (drawn in a 300 x 315 unit space) ---------- */

  let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0;
  let parts = [];
  let sparks = [];
  let butterflyPos = { x: 150, y: 100 };

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    k = Math.min(W / 300, H / 315);
    ox = (W - 300 * k) / 2;
    oy = (H - 315 * k) / 2;
  }

  function makeParticle(tx, ty, color, size, delay, dur, alpha = 1) {
    return {
      tx, ty,
      sx: 150 + (rng() - 0.5) * 70,
      sy: 288 + rng() * 22,
      color, size, delay, dur, alpha,
      phase: rng() * TAU,
    };
  }

  function buildScene() {
    parts = [];
    sparks = [];

    const ROSE_COLORS = ["#c4122f", "#d91a3a", "#e8334f", "#ff5c77", "#9e0c24"];
    const N = 23;
    const roses = [];

    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const ang = (u * 2 - 1) * 1.05;
      const rad = 78 + rng() * 14;
      roses.push({
        x: 150 + Math.sin(ang) * rad * 1.05,
        y: 118 - Math.cos(ang) * rad * 0.28 - rng() * 16 + 10,
      });
    }

    roses.forEach((rose, ri) => {
      for (let k2 = 0; k2 < 46; k2++) {
        const a = rng() * TAU;
        const d = Math.sqrt(rng()) * 19;
        parts.push(makeParticle(
          rose.x + Math.cos(a) * d,
          rose.y + Math.sin(a) * d * 0.9,
          ROSE_COLORS[(rng() * ROSE_COLORS.length) | 0],
          1.7 + rng() * 1.3,
          300 + ri * 110 + rng() * 500,
          900 + rng() * 700
        ));
      }
    });

    // Baby's breath between the roses
    for (let i = 0; i < 170; i++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng());
      parts.push(makeParticle(
        150 + Math.cos(a) * 108 * d,
        112 + Math.sin(a) * 38 * d - 8,
        "#ffffff",
        0.8 + rng() * 0.9,
        1800 + rng() * 2200,
        1000 + rng() * 900,
        0.85
      ));
    }

    butterflyPos = { x: roses[7].x + 6, y: roses[7].y - 14 };

    for (let i = 0; i < 60; i++) {
      sparks.push({
        x: rng() * 300,
        y0: rng() * 315,
        v: 8 + rng() * 14,
        s: 0.5 + rng() * 1.2,
        p: rng() * TAU,
      });
    }
  }

  function drawPaper(a) {
    if (a <= 0) return;
    ctx.globalAlpha = a;

    const g = ctx.createLinearGradient(0, 150, 0, 300);
    g.addColorStop(0, "#fbf6ea");
    g.addColorStop(1, "#e9dcc2");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(132, 148);
    ctx.lineTo(168, 148);
    ctx.lineTo(228, 300);
    ctx.quadraticCurveTo(150, 312, 72, 300);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#d8c8a6";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 5; i++) {
      const x = 110 + i * 20;
      ctx.beginPath();
      ctx.moveTo(150 + (x - 150) * 0.25, 150);
      ctx.lineTo(x, 298);
      ctx.stroke();
    }

    ctx.fillStyle = "#d9a441";
    ctx.beginPath(); ctx.ellipse(138, 150, 11, 6, -0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(162, 150, 11, 6, 0.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(150, 150, 3.5, 0, TAU); ctx.fill();

    ctx.save();
    ctx.translate(190, 232);
    ctx.rotate(0.25);
    ctx.fillStyle = "#e9d9b8";
    ctx.fillRect(-18, -12, 36, 24);
    ctx.strokeStyle = "#c9b48a";
    ctx.strokeRect(-18, -12, 36, 24);
    ctx.fillStyle = "#a3142e";
    ctx.font = "7px Amiri, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("إلى مهرتى", 0, 0);
    ctx.restore();

    ctx.globalAlpha = 1;
  }

  function drawButterfly(a, el) {
    if (a <= 0) return;
    const flap = Math.abs(Math.cos(el / 180));
    ctx.save();
    ctx.translate(butterflyPos.x, butterflyPos.y);
    ctx.globalAlpha = a;
    ctx.fillStyle = "#3b82f6";
    ctx.beginPath(); ctx.ellipse(-7, -1, 7 * flap + 1, 5, -0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -1, 7 * flap + 1, 5, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = "#93c5fd";
    ctx.beginPath(); ctx.ellipse(-4, 3, 3, 2, -0.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4, 3, 3, 2, 0.3, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 6); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function draw(el) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(k * dpr, 0, 0, k * dpr, ox * dpr, oy * dpr);

    // Floating sparks
    ctx.fillStyle = "#ffd9c2";
    for (const s of sparks) {
      const y = (((s.y0 - (el / 1000) * s.v) % 315) + 315) % 315;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(el / 900 + s.p) * 4, y, s.s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawPaper(clamp((el - 3000) / 1500));

    // Rose and breath particles fly up from the stem and settle into place
    for (const p of parts) {
      const t = clamp((el - p.delay) / p.dur);
      if (t <= 0) continue;
      const e = easeOutCubic(t);
      const x = p.sx + (p.tx - p.sx) * e + Math.sin(el / 500 + p.phase) * (1 - e) * 3;
      const y = p.sy + (p.ty - p.sy) * e;
      ctx.globalAlpha = p.alpha * Math.min(1, t * 3);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawButterfly(clamp((el - 5200) / 900), el);
  }

  function frame(now) {
    draw(now - t0);
    requestAnimationFrame(frame);
  }

  /* ---------- Sequence: code -> bouquet -> letter ---------- */

  async function run() {
    const id = ++runId;
    if (reduceMotion) skip = true;
    else skip = false;

    skipBtn.hidden = false;
    replayBtn.hidden = true;
    letterEl.hidden = true;
    sceneEl.classList.remove("faded");
    codeEl.textContent = "";
    poemEl.replaceChildren();
    whisperEl.textContent = "";

    t0 = performance.now();
    if (reduceMotion) t0 -= 60000;
    buildScene();

    if (!(await typeText(CODE.join("\n"), id, renderCode, 20))) return;
    await sleep(700);
    if (id !== runId) return;

    sceneEl.classList.add("faded");
    letterEl.hidden = false;
    await sleep(400);
    if (id !== runId) return;

    if (!(await typeText(POEM.join("\n"), id, renderPoem, 38))) return;
    await sleep(300);
    if (id !== runId) return;

    if (!(await typeText(WHISPER, id, renderWhisper, 50))) return;

    skipBtn.hidden = true;
    replayBtn.hidden = false;
  }

  skipBtn.addEventListener("click", () => {
    skip = true;
    t0 = performance.now() - 60000;
  });
  replayBtn.addEventListener("click", run);
  window.addEventListener("resize", resize);

  /* ---------- Boot ---------- */

  resize();
  buildScene();
  draw(60000);
  if (!reduceMotion) requestAnimationFrame(frame);
  run();
})();
