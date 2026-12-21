// paranoia audio: experimental effects layer.
// Loaded after site.js. Everything degrades: no JS = plain site, reduced motion = calm site.
(() => {
  const html = document.documentElement;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FINE = matchMedia("(pointer: fine)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  if (RM) html.classList.add("fx-rm");

  // palette, shared with chroma.js through window.PA
  const PAL = { lime: "#c4ff3a", cyan: "#34e7ff", violet: "#8a5cff", mag: "#ff3dd8", orange: "#ff6a2b", yellow: "#ffe600", red: "#ff2e4a" };
  const ACC = { microdac: PAL.lime, parasustain: PAL.orange, pararoom: PAL.cyan, paraportaguitar: PAL.yellow, paraintercom: PAL.red, about: PAL.violet, index: PAL.mag };
  const accFor = (path) => {
    const m = /([a-z]+)\.html$/.exec(path.toLowerCase());
    return ACC[m ? m[1] : "index"] || PAL.mag;
  };

  // Lite mode: fewer lines, lower resolution, lower frame rate. Switched on when the
  // first seconds run slowly (see watchFrames), and remembered for the rest of the visit.
  let LITE = false;
  try { LITE = sessionStorage.getItem("pa-lite") === "1"; } catch {}
  if (LITE) html.classList.add("fx-lite");
  const liteHooks = [];
  function goLite() {
    if (LITE) return;
    LITE = true;
    html.classList.add("fx-lite");
    try { sessionStorage.setItem("pa-lite", "1"); } catch {}
    liteHooks.forEach((f) => f());
  }
  // frame budget for the canvas animations: 30 fps is plenty for slow-moving lines
  const frameGap = () => 1000 / (LITE ? 20 : 30) - 3;

  /* =========================================================
     SOUND: a small generative synth, opt-in only.
     Everything visual reads spectrum(), which falls back to a
     fake, smoothly wandering spectrum when sound is off.
     ========================================================= */
  const snd = { on: false, ctx: null, master: null, analyser: null, data: null, filt: null, timer: 0, blip: null };

  function startSound() {
    if (!snd.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const master = ctx.createGain(); master.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      const analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.82;
      master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);

      // drone: three detuned saws through a resonant low-pass, slowly swept
      const filt = ctx.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 420; filt.Q.value = 9;
      filt.connect(master);
      [55, 55.35, 82.41, 110.2].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = i === 3 ? "triangle" : "sawtooth"; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = i === 3 ? 0.12 : 0.16; o.connect(g); g.connect(filt); o.start();
      });
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(filt.frequency); lfo.start();

      // ping-pong-ish delay for the plucks
      const delay = ctx.createDelay(1.5); delay.delayTime.value = 0.375;
      const fb = ctx.createGain(); fb.gain.value = 0.42;
      const dl = ctx.createBiquadFilter(); dl.type = "lowpass"; dl.frequency.value = 2600;
      delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(master);
      const bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(master); bus.connect(delay);

      const pluck = (freq, when, vol = 0.22, type = "triangle", dur = 0.7) => {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, when);
        g.gain.linearRampToValueAtTime(vol, when + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
        o.connect(g); g.connect(bus); o.start(when); o.stop(when + dur + 0.05);
      };
      const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
      let step = 0;
      const tick = () => {
        if (!snd.on) return;
        const t = ctx.currentTime + 0.05;
        if (Math.random() < (step % 4 === 0 ? 0.85 : 0.45)) {
          const n = scale[Math.floor(Math.random() * scale.length)];
          pluck(220 * Math.pow(2, n / 12), t, 0.16 + Math.random() * 0.1);
        }
        if (step % 16 === 0) pluck(55, t, 0.5, "sine", 1.6);
        step++;
      };
      Object.assign(snd, { ctx, master, analyser, filt, data: new Uint8Array(analyser.frequencyBinCount), pluck, tick });
    }
    snd.ctx.resume();
    snd.on = true;
    const t = snd.ctx.currentTime;
    snd.master.gain.cancelScheduledValues(t);
    snd.master.gain.setTargetAtTime(0.32, t, 0.6);
    clearInterval(snd.timer); snd.timer = setInterval(snd.tick, 187);
    syncSoundUI();
  }
  function stopSound() {
    if (!snd.ctx) return;
    snd.on = false;
    const t = snd.ctx.currentTime;
    snd.master.gain.cancelScheduledValues(t);
    snd.master.gain.setTargetAtTime(0, t, 0.25);
    clearInterval(snd.timer);
    setTimeout(() => { if (!snd.on) snd.ctx.suspend(); }, 1200);
    syncSoundUI();
  }
  const toggleSound = () => (snd.on ? stopSound() : startSound());
  const uiBlip = (f = 880) => { if (snd.on) snd.pluck(f, snd.ctx.currentTime + 0.01, 0.12, "square", 0.12); };

  // n bands, 0..1, log-spaced 40 Hz to 9 kHz
  function spectrum(n) {
    const out = new Float32Array(n);
    if (snd.on && snd.analyser) {
      snd.analyser.getByteFrequencyData(snd.data);
      const hz = snd.ctx.sampleRate / snd.analyser.fftSize;
      for (let i = 0; i < n; i++) {
        const f0 = 40 * Math.pow(9000 / 40, i / n), f1 = 40 * Math.pow(9000 / 40, (i + 1) / n);
        let a = Math.floor(f0 / hz), b = Math.max(a + 1, Math.floor(f1 / hz)), s = 0;
        for (let k = a; k < b; k++) s += snd.data[k] || 0;
        out[i] = clamp((s / (b - a)) / 200, 0, 1);
      }
      return out;
    }
    // fake: smooth wandering values with a tilt toward the lows
    const t = performance.now() * 0.0019;   // time-based, so it moves the same at any frame rate
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const v = 0.42 + 0.22 * Math.sin(t * 1.7 + i * 0.9) + 0.16 * Math.sin(t * 3.1 - i * 0.43) + 0.12 * Math.sin(t * 0.6 + i * 2.3);
      out[i] = clamp(v * (1 - u * 0.45), 0, 1);
    }
    return out;
  }

  /* ---------- small helpers ---------- */
  const GLY = "█▓▒░/\\|<>_-=+*#01";
  function scramble(node, dur = 750) {
    if (RM || !node) return;
    const target = node.nodeType === 3 ? node : (node.childNodes.length === 1 && node.firstChild.nodeType === 3 ? node.firstChild : null);
    if (!target) return;
    const final = target.__final || (target.__final = target.textContent);
    const n = final.length, t0 = performance.now();
    const at = [...final].map((_, i) => (i / n) * dur * 0.65 + Math.random() * dur * 0.35);
    let last = 0;
    cancelAnimationFrame(target.__raf);
    const frame = (now) => {
      const e = now - t0;
      if (now - last > 40) {
        last = now;
        let s = "";
        for (let i = 0; i < n; i++) {
          const c = final[i];
          s += e >= at[i] || c === " " ? c : GLY[(Math.random() * GLY.length) | 0];
        }
        target.textContent = s;
      }
      if (e < dur) target.__raf = requestAnimationFrame(frame);
      else target.textContent = final;
    };
    target.__raf = requestAnimationFrame(frame);
  }
  const firstText = (e) => [...e.childNodes].find((c) => c.nodeType === 3 && c.textContent.trim());

  /* =========================================================
     BOOT SCREEN (first page of a visit) and PAGE WIPES
     ========================================================= */
  const booting = html.classList.contains("fx-boot");
  const ready = new Promise((resolve) => {
    if (!booting) {
      if (!RM) {
        const w = el("div", "wipe cover", document.body);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          w.classList.add("anim", "leave"); w.classList.remove("cover");
          setTimeout(() => w.remove(), 700);
        }));
      }
      html.classList.add("fx-ready");
      resolve();
      return;
    }
    const b = el("div", "boot", document.body);
    b.setAttribute("aria-hidden", "true");
    b.innerHTML = '<div class="boot-in"><pre class="boot-log"></pre><div class="boot-bar"><i></i></div><div class="boot-row"><span>paranoia audio</span><span class="boot-pct">000%</span></div></div>';
    html.classList.add("fx-ready");
    const log = $(".boot-log", b), bar = $(".boot-bar i", b), pct = $(".boot-pct", b);
    const lines = [
      "<b>PARANOIA AUDIO</b> // OPEN HARDWARE",
      "> POWER RAILS .............. OK",
      "> XU316 USB AUDIO 2.0 ...... OK",
      "> CLOCKS 44.1K / 48K ....... LOCKED",
      "> CS43131 .................. 130 DB",
      "> DSP CHAIN ................ BIT-EXACT",
      "> LOADING SITE",
    ];
    let i = 0, done = false;
    const finish = () => {
      if (done) return; done = true;
      sessionStorage.setItem("pa-booted", "1");
      bar.style.width = "100%"; pct.textContent = "100%";
      setTimeout(() => {
        b.classList.add("out"); html.classList.remove("fx-boot"); resolve();
        setTimeout(() => b.remove(), 1000);
      }, 180);
    };
    const step = () => {
      if (done) return;
      if (i < lines.length) {
        log.innerHTML = lines.slice(0, ++i).join("\n") + ' <span class="boot-caret"></span>';
        const p = Math.round((i / lines.length) * 100);
        bar.style.width = p + "%"; pct.textContent = String(p).padStart(3, "0") + "%";
        setTimeout(step, 150 + Math.random() * 90);
      } else setTimeout(finish, 220);
    };
    step();
    b.addEventListener("click", finish);
    addEventListener("keydown", finish, { once: true });
  });

  // wipe out when following an internal link
  if (!RM) document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, location.href);
    if (a.target || url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
    e.preventDefault();
    uiBlip(660);
    const w = el("div", "wipe", document.body);
    w.style.background = accFor(url.pathname);
    w.textContent = ((a.textContent || "").replace(/[←→]/g, "").trim() || (a.querySelector("img") || {}).alt || "").slice(0, 28) || "…";
    requestAnimationFrame(() => { w.classList.add("anim", "cover"); });
    setTimeout(() => { location.href = a.href; }, 520);
  });
  addEventListener("pageshow", (e) => { if (e.persisted) $$(".wipe").forEach((w) => w.remove()); });

  /* =========================================================
     HEADER: 80-LED spectrum meter that doubles as sound toggle
     ========================================================= */
  const topWrap = $(".top .wrap");
  const meterBtn = el("button", "meter");
  meterBtn.type = "button";
  meterBtn.innerHTML = '<canvas width="118" height="62"></canvas><span>Sound off</span>';
  meterBtn.title = "Turn sound on. 10 bands × 8 LEDs, like the microDAC's display";
  topWrap.insertBefore(meterBtn, $(".top nav"));
  meterBtn.addEventListener("click", toggleSound);
  const mctx = $("canvas", meterBtn).getContext("2d");
  const peaks = new Float32Array(10);
  function drawMeter(dt = 16.7) {
    const s = spectrum(10), W = 118, H = 62, cw = 10, ch = 6, gx = 2, gy = 2;
    mctx.clearRect(0, 0, W, H);
    for (let c = 0; c < 10; c++) {
      const lit = Math.round(s[c] * 8);
      peaks[c] = Math.max(peaks[c] - 0.0036 * dt, lit);   // peak hold falls at the same speed at any frame rate
      for (let r = 0; r < 8; r++) {
        const on = r < lit, pk = r === Math.round(peaks[c]) - 1;
        const hot = r >= 7 ? "#ff3b3b" : r >= 5 ? "#ffb02e" : PAL.lime;   // VU colours
        mctx.fillStyle = on || pk ? hot : "#1a1a1a";
        mctx.fillRect(c * (cw + gx), H - (r + 1) * (ch + gy) + gy, cw, ch);
      }
    }
  }
  function syncSoundUI() {
    meterBtn.classList.toggle("on", snd.on);
    $("span", meterBtn).textContent = snd.on ? "Sound on" : "Sound off";
    meterBtn.title = snd.on ? "Turn sound off" : "Turn sound on. 10 bands × 8 LEDs, like the microDAC's display";
    $$("[data-sound]").forEach((b) => (b.textContent = snd.on ? "■ Sound off" : "▶ Sound on"));
  }
  $$("[data-sound]").forEach((b) => b.addEventListener("click", toggleSound));

  /* scroll progress */
  const prog = el("div", "progress", document.body);

  /* =========================================================
     CUSTOM CURSOR + MAGNETIC BUTTONS
     ========================================================= */
  const mouse = { x: innerWidth / 2, y: innerHeight / 2, nx: 0.5, ny: 0.5, active: false };
  addEventListener("pointermove", (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / innerWidth; mouse.ny = e.clientY / innerHeight; mouse.active = true;
    if (snd.on && snd.filt) snd.filt.frequency.setTargetAtTime(220 + mouse.nx * 1900, snd.ctx.currentTime, 0.15);
  }, { passive: true });

  if (FINE && !RM) {
    html.classList.add("fx-cursor");
    const dot = el("div", "cur", document.body), ring = el("div", "cur-ring", document.body);
    const label = el("span", "", ring);
    let rx = mouse.x, ry = mouse.y, moving = false;
    // runs only while the ring is still catching up with the mouse, then sleeps
    const loop = () => {
      rx = lerp(rx, mouse.x, 0.18); ry = lerp(ry, mouse.y, 0.18);
      dot.style.transform = `translate(${mouse.x}px, ${mouse.y}px)`;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      if (Math.abs(rx - mouse.x) + Math.abs(ry - mouse.y) > 0.3) requestAnimationFrame(loop);
      else moving = false;
    };
    const wake = () => { if (!moving) { moving = true; requestAnimationFrame(loop); } };
    addEventListener("pointermove", wake, { passive: true });
    wake();
    document.addEventListener("mouseover", (e) => {
      const t = e.target.closest("[data-cursor], a, button, .tabs button");
      const lab = t && t.closest("[data-cursor]") ? t.closest("[data-cursor]").dataset.cursor : "";
      ring.classList.toggle("hover", !!t && !lab);
      ring.classList.toggle("label", !!lab);
      label.textContent = lab;
    });
    addEventListener("pointerdown", () => ring.classList.add("down"));
    addEventListener("pointerup", () => ring.classList.remove("down"));
    document.addEventListener("mouseleave", () => html.classList.add("cur-hidden"));
    document.addEventListener("mouseenter", () => html.classList.remove("cur-hidden"));

    $$(".btn, .car-ctrl button").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.28}px, ${(e.clientY - r.top - r.height / 2) * 0.4}px)`;
      });
      b.addEventListener("pointerleave", () => (b.style.transform = ""));
    });
  }
  document.addEventListener("click", (e) => { if (e.target.closest("button")) uiBlip(990); });

  /* =========================================================
     LOGO BUILD + GLITCH
     ========================================================= */
  function glitch(svg) {
    if (RM) return;
    const blks = $$(".blk", svg);
    const hit = blks.sort(() => Math.random() - 0.5).slice(0, 2 + ((Math.random() * 3) | 0));
    let k = 0;
    const jump = () => {
      const live = k < 3, s = 4 + Math.random() * 8;
      hit.forEach((b) => (b.style.translate = live ? `${(Math.random() - 0.5) * 60}px ${(Math.random() - 0.5) * 16}px` : ""));
      svg.style.filter = live ? `drop-shadow(${s}px 0 0 ${PAL.mag}) drop-shadow(${-s}px 0 0 ${PAL.cyan})` : "";
      if (k++ < 3) setTimeout(jump, 55);
    };
    jump();
  }
  function armLogo(svg) {
    svg.classList.add("on");
    svg.addEventListener("pointerenter", () => glitch(svg));
    if (!RM) setInterval(() => { if (Math.random() < 0.5 && svg.getBoundingClientRect().bottom > 0) glitch(svg); }, 3800);
  }

  /* =========================================================
     HERO: ridgeline field (Unknown-Pleasures style), mouse + audio reactive
     ========================================================= */
  const hero = $(".fx-hero");
  function ridge(cv) {
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, L = 46, P = 110, visible = true, last = 0, grad = "#fff";
    let env = new Float32Array(0);
    const ph = [];
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, LITE ? 1 : 1.5);   // thin lines don't need full retina resolution
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const small = W < 700;
      L = small ? 30 : LITE ? 32 : 46; P = small ? 70 : LITE ? 80 : 110;
      // the bell-shaped envelope only depends on x, so work it out once
      const cx = small ? 0.5 : 0.66, spread = small ? 0.2 : 0.14;
      env = new Float32Array(P + 1);
      for (let i = 0; i <= P; i++) env[i] = Math.exp(-((i / P - cx) ** 2) / (2 * spread * spread));
      grad = accFor(location.pathname);   // one accent colour, not a rainbow
      ph.length = 0; for (let l = 0; l < L; l++) ph.push([Math.random() * 9, Math.random() * 9, Math.random() * 9]);
    };
    liteHooks.push(size);
    const m = { x: -9999, y: -9999, s: 0 };
    hero.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; });
    hero.addEventListener("pointerleave", () => { m.x = m.y = -9999; });
    const draw = (t) => {
      ctx.clearRect(0, 0, W, H);
      const top = H * (W < 700 ? 0.64 : 0.36), bot = H * 1.02, sp = (bot - top) / L;
      const spec = snd.on ? spectrum(P + 1) : null;
      const loud = (snd.on ? 1.9 : 1) * (html.classList.contains("rave") ? 1.8 : 1);
      ctx.fillStyle = "#000";
      ctx.lineWidth = 1.4;
      for (let l = 0; l < L; l++) {
        const y0 = top + l * sp, p = ph[l];
        const near = Math.abs(y0 - m.y) < 420;   // the mouse bump is invisible further away than this
        const sw = 0.6 + 0.4 * Math.sin(l * 0.7 + t);
        ctx.beginPath();
        for (let i = 0; i <= P; i++) {
          const u = i / P, x = u * W, e = env[i];
          let amp = 0;
          if (e > 0.004) {   // out at the flat edges the lines don't move, so skip the maths
            let n = Math.sin(u * 23 + p[0] + t * 0.9) * 0.5 + Math.sin(u * 51 + p[1] - t * 1.4) * 0.3 + Math.sin(u * 9 + p[2] + t * 0.35) * 0.2;
            n = ((n + 1) / 2) ** 2.2;
            amp = sp * 7.5 * e * n * loud;
            if (spec) amp += sp * 10 * e * spec[i] * sw;
          }
          if (near) {
            const dx = x - m.x, dy = y0 - m.y;
            const mb = Math.exp(-(dx * dx) / (2 * 70 * 70) - (dy * dy) / (2 * 140 * 140));
            if (mb > 0.002) amp += mb * sp * 9 * (0.6 + 0.4 * Math.sin(u * 60 - t * 6));
          }
          const y = y0 - amp;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        // Fill only down to this line's own baseline: everything behind it sits higher up,
        // so that's enough to hide it, and it avoids repainting the whole hero 46 times a frame.
        ctx.lineTo(W, y0 + 2); ctx.lineTo(0, y0 + 2); ctx.closePath();
        ctx.fill();
        // back lines take the page's accent colour, front lines are white
        const k = l / L;
        ctx.globalAlpha = 0.25 + 0.75 * k;
        ctx.strokeStyle = k > 0.82 ? "#fff" : grad;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };
    size();
    addEventListener("resize", () => { size(); if (RM) draw(0); });
    if (RM) { draw(0); return; }
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
    const loop = (ms) => {
      if (visible && !document.hidden && ms - last >= frameGap()) { last = ms; draw(ms / 1000); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* =========================================================
     REVEALS + SCRAMBLE
     ========================================================= */
  const REV = [
    "main .bar", "main section:not(.fx-hero) p", "main .btns", "main .spec tr", "main .cv li", "main .cards article",
    "main .gallery button", "main .list li", "main pre.chain", "main .frame", "main .tabs", "main .facts > div",
    "main .status > div", "main .pager a", "main .cols > h3", "main .nums > div", "main .car-ctrl", ".p-head h1", ".me h1",
  ].join(",");
  function setupReveals() {
    let items = $$(REV).filter((e) => !e.closest(".fx-hero"));
    const set = new Set(items);
    // skip anything whose ancestor already animates (frames keep their own wipe)
    items = items.filter((e) => e.matches(".frame") || ![...set].some((a) => a !== e && a.contains(e)));
    const seen = new Map();
    items.forEach((e) => {
      const p = e.parentElement, k = seen.get(p) || 0;
      seen.set(p, k + 1);
      e.style.setProperty("--d", Math.min(k * 0.07, 0.42) + "s");
      e.setAttribute("data-rv", "");
    });
    // Chrome reports an element hidden by clip-path as not intersecting, so
    // clip-path reveals (frames, bars) are triggered by watching their parent.
    const watchers = new Map();
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      (watchers.get(en.target) || []).forEach((e) => {
        e.classList.add("in");
        if (e.matches(".bar")) setTimeout(() => scramble(firstText(e), 700), 200);
        if (e.matches(".p-head h1, .me h1, .cards article")) scramble(e.matches("article") ? $("h3", e) : e, 900);
        if (e.matches(".nums > div")) count($("b", e));
      });
    }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    items.forEach((e) => {
      const w = e.matches(".frame, .bar") ? e.parentElement : e;
      if (!watchers.has(w)) watchers.set(w, []);
      watchers.get(w).push(e);
    });
    watchers.forEach((_, w) => io.observe(w));
  }

  function count(b) {
    if (!b) return;
    const to = +b.dataset.count, t0 = performance.now(), dur = RM ? 0 : 1600;
    const f = (now) => {
      const k = dur ? clamp((now - t0) / dur, 0, 1) : 1;
      b.textContent = Math.round(to * (1 - Math.pow(1 - k, 4)));
      if (k < 1) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }

  /* =========================================================
     MARQUEE (speed follows scroll velocity)
     ========================================================= */
  function marquees() {
    const tracks = $$(".mq-track");
    tracks.forEach((t) => { const base = t.innerHTML; while (t.scrollWidth < innerWidth * 2.4) t.innerHTML += base; t.innerHTML += t.innerHTML; });
    if (RM || !tracks.length) return;
    const st = tracks.map((t, i) => ({ t, x: 0, dir: i % 2 ? 1 : -1, half: 0 }));
    // measure once (and on resize or font load) instead of every frame
    const measure = () => st.forEach((s) => (s.half = s.t.scrollWidth / 2));
    measure();
    addEventListener("resize", measure);
    if (document.fonts) document.fonts.ready.then(measure);
    let lastY = scrollY, vel = 0, prev = 0, running = false, visible = false;
    const loop = (now) => {
      const k = prev ? Math.min((now - prev) / 16.7, 4) : 1;   // same speed on 60 Hz and 144 Hz screens
      prev = now;
      const dy = scrollY - lastY; lastY = scrollY;
      vel = lerp(vel, dy / k, Math.min(0.1 * k, 1));
      st.forEach((s) => {
        s.x += k * s.dir * (0.6 + Math.abs(vel) * 0.9) * (vel < -0.5 ? -1 : 1);
        if (s.x <= -s.half) s.x += s.half; if (s.x > 0) s.x -= s.half;
        s.t.style.transform = `translate3d(${s.x}px,0,0)`;
      });
      if (visible) requestAnimationFrame(loop);
      else { running = false; prev = 0; }   // asleep while scrolled out of view
    };
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !running) { running = true; lastY = scrollY; requestAnimationFrame(loop); }
    }).observe(tracks[0].closest(".marquee") || tracks[0]);
  }

  /* =========================================================
     CAROUSEL EXTRAS: sliding tab block, autoplay with progress, tilt
     ========================================================= */
  function carousel() {
    const c = $("[data-carousel]");
    if (!c) return;
    const tabs = $(".tabs", c), btns = $$("button", tabs), ind = el("span", "tab-ind", tabs);
    const slides = $$(".slide", c);
    const ctrl = $(".car-ctrl", c), prog = el("div", "car-prog"), bar = el("i", "", prog);
    ctrl.insertBefore(prog, $("[data-next]", ctrl));
    const cur = () => Math.max(0, btns.findIndex((b) => b.getAttribute("aria-selected") === "true"));
    const DUR = 7000;
    let last = -1, t0 = performance.now(), k = 0, paused = false, inView = false, running = false;
    const place = () => {
      const i = cur(), b = btns[i];
      ind.style.left = b.offsetLeft + "px"; ind.style.width = b.offsetWidth + "px";
      ind.style.top = b.offsetTop + "px"; ind.style.height = b.offsetHeight + "px";   // tabs can wrap onto rows
      if (i !== last) {
        last = i; t0 = performance.now(); k = 0;
        scramble($("h3", slides[i]), 650);
      }
    };
    new MutationObserver(place).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
    addEventListener("resize", place);
    place();
    c.addEventListener("pointerenter", () => (paused = true));
    c.addEventListener("pointerleave", () => { paused = false; t0 = performance.now() - k * DUR; });
    const loop = (now) => {
      if (paused || document.hidden) t0 = now - k * DUR;
      k = clamp((now - t0) / DUR, 0, 1);
      bar.style.transform = `scaleX(${k})`;
      if (k >= 1) { const i = cur(); (i === btns.length - 1 ? btns[0] : $("[data-next]", c)).click(); t0 = now; k = 0; }
      if (inView) requestAnimationFrame(loop);
      else running = false;   // asleep while scrolled out of view; progress is kept
    };
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView && !running && !RM) { running = true; t0 = performance.now() - k * DUR; requestAnimationFrame(loop); }
    }, { threshold: 0.4 }).observe(c);
  }

  function tilt(sel, max = 8) {
    if (RM || !FINE) return;
    $$(sel).forEach((f) => {
      f.classList.add("tilt", "glare");
      f.addEventListener("pointermove", (e) => {
        const r = f.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        f.style.transform = `perspective(1000px) rotateX(${(0.5 - y) * max}deg) rotateY(${(x - 0.5) * max}deg) scale(1.015)`;
        f.style.setProperty("--gx", x * 100 + "%"); f.style.setProperty("--gy", y * 100 + "%");
      });
      f.addEventListener("pointerleave", () => (f.style.transform = ""));
    });
  }

  /* =========================================================
     FOOTER GIANT LOGO (inlined so its blocks can animate)
     ========================================================= */
  async function giantLogo() {
    const foot = $(".foot"); if (!foot) return;
    const src = $(".brand img").getAttribute("src");
    const box = el("div", "giant"); foot.parentNode.insertBefore(box, foot);
    try {
      const txt = await (await fetch(src)).text();
      box.innerHTML = txt;
      const svg = $("svg", box); svg.classList.add("logo-svg"); svg.setAttribute("aria-hidden", "true");
      const parts = $$("path", svg);
      parts.forEach((p, i) => { if (i === parts.length - 1) p.classList.add("barpath"); else { p.classList.add("blk"); p.style.setProperty("--i", i); } });
      const r = $("rect", svg); if (r) r.classList.add("rule");
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { armLogo(svg); o.disconnect(); } }, { threshold: 0.3 }).observe(svg);
    } catch { box.innerHTML = `<img src="${src}" alt="">`; }
  }

  /* =========================================================
     ABOUT: "no signal" static in the empty photo frame
     ========================================================= */
  function noSignal() {
    const ph = $(".photo"); if (!ph || $("img", ph)) return;
    ph.textContent = "";
    const cv = el("canvas", "", ph); cv.width = 80; cv.height = 100;
    const tag = el("span", "nosig", ph); tag.textContent = "No signal";
    const ctx = cv.getContext("2d"), img = ctx.createImageData(80, 100);
    // TV colour bars, with bursts of static every few seconds
    const BARS = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
    const BOT = ["#0000c0", "#131313", "#c000c0", "#131313", "#00c0c0", "#131313", "#c0c0c0"];
    const bars = () => {
      const w = 80 / 7;
      BARS.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.floor(i * w), 0, Math.ceil(w), 67); });
      BOT.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.floor(i * w), 67, Math.ceil(w), 8); });
      ["#00214c", "#fff", "#32006a", "#131313", "#090909", "#131313", "#1d1d1d"].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.floor(i * w), 75, Math.ceil(w), 25); });
    };
    const noise = () => {
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      ctx.putImageData(img, 0, 0);
    };
    let last = 0, visible = true;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
    const loop = (now) => {
      if (visible && now - last > 70) {
        last = now;
        (now % 4200) < 650 ? noise() : bars();
      }
      if (!RM) requestAnimationFrame(loop);
    };
    if (RM) bars();
    requestAnimationFrame(loop);
  }

  /* =========================================================
     MAIN LOOP: meter, scroll progress, parallax
     ========================================================= */
  const heroImg = $(".p-head .frame img");
  let meterLast = 0;
  const tickers = (now) => {
    const dt = now - meterLast;
    if (dt >= frameGap()) { meterLast = now; drawMeter(Math.min(dt, 100)); }   // an LED meter looks the same at 30 fps
    requestAnimationFrame(tickers);
  };
  // scroll bar and parallax only change when the page scrolls, so update them then, once per frame at most
  let scrollQueued = false;
  const onScroll = () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => {
      scrollQueued = false;
      const max = document.documentElement.scrollHeight - innerHeight;
      prog.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      if (heroImg && !RM) heroImg.style.translate = `0 ${scrollY * 0.12}px`;
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  /* =========================================================
     SLOW-MACHINE CHECK: if the page can't hold ~40 fps for its
     first couple of seconds, switch to lite mode
     ========================================================= */
  function watchFrames() {
    if (RM || LITE) return;
    let n = 0, sum = 0, prev = 0;
    const f = (now) => {
      if (document.hidden) prev = 0;               // background tabs are throttled; don't count them
      else { if (prev) { sum += Math.min(now - prev, 100); n++; } prev = now; }
      if (n < 120) return requestAnimationFrame(f);
      if (sum / n > 25) goLite();
    };
    requestAnimationFrame(f);
  }

  // for chroma.js (colour layer)
  window.PA = { snd, startSound, stopSound, toggleSound, spectrum, scramble, mouse, RM, FINE, PAL, accFor,
    isLite: () => LITE, frameGap, onLite: (f) => liteHooks.push(f) };

  /* =========================================================
     GO
     ========================================================= */
  if (!RM) setupReveals();
  marquees();
  carousel();
  tilt(".slide .frame, .gallery .frame, .cards .frame", 9);
  giantLogo();
  noSignal();
  if (hero) ridge($(".ridge", hero));
  requestAnimationFrame(tickers);
  onScroll();
  if (RM) $$(".nums b").forEach(count);

  ready.then(() => {
    const logo = $(".fx-hero .logo-svg");
    if (logo) setTimeout(() => armLogo(logo), 120);
    setTimeout(watchFrames, 1500);   // after the intro animations, which would skew the reading
    if (hero) setTimeout(() => {
      hero.classList.add("on");
      scramble($(".say", hero), 1100);
    }, RM ? 0 : 900);
  });
})();
