// paranoia audio: colour layer (experimental branch). Needs fx.js, which exposes window.PA.
(() => {
  const PA = window.PA;
  if (!PA) return;
  const html = document.documentElement;
  const { PAL, RM, FINE, snd } = PA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
  const PALS = [PAL.lime, PAL.cyan, PAL.violet, PAL.mag, PAL.orange];
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

  /* =========================================================
     ACCENT COLOUR: per page, and on the home page per carousel slide
     ========================================================= */
  const base = PA.accFor(location.pathname);
  const setAcc = (c) => { html.style.setProperty("--acc", c); acc = c; };
  let acc = base;
  setAcc(base);

  const car = $("[data-carousel]");
  if (car) {
    const tabs = $$(".tabs button", car), slides = $$(".slide", car);
    let inView = false;
    const upd = () => {
      if (!inView) return setAcc(base);
      const i = Math.max(0, tabs.findIndex((b) => b.getAttribute("aria-selected") === "true"));
      const a = slides[i] && slides[i].querySelector('a[href*="projects/"]');
      setAcc(a ? PA.accFor(a.getAttribute("href")) : base);
    };
    new MutationObserver(upd).observe($(".tabs", car), { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; upd(); }, { threshold: 0.35 }).observe(car);
  }

  /* =========================================================
     HERO: WebGL aurora behind the ridgelines
     ========================================================= */
  const hero = $(".fx-hero");
  function aurora() {
    const cv = el("canvas", "aurora");
    cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, $(".ridge", hero));
    const gl = cv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return cv.remove();
    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const fs = `precision mediump float;
      uniform vec2 r; uniform float t; uniform vec2 m; uniform float lv; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
      void main(){
        vec2 uv=gl_FragCoord.xy/r;
        vec2 p=uv*vec2(r.x/r.y,1.)*1.7;
        float tt=t*.05;
        vec2 q=vec2(fbm(p+vec2(0.,tt)),fbm(p+vec2(5.2,1.3)-tt));
        vec2 w=vec2(fbm(p+3.*q+vec2(1.7,9.2)+tt*1.6),fbm(p+3.*q+vec2(8.3,2.8)-tt*1.2));
        float f=fbm(p+3.5*w+(m-.5)*.6);
        vec3 col=mix(c1,c2,clamp(f*f*2.2,0.,1.));
        col=mix(col,c3,clamp(length(w)*.75-.25,0.,1.));
        float d=distance(uv*vec2(r.x/r.y,1.),m*vec2(r.x/r.y,1.));
        col+=mix(c2,c3,.5)*.35*exp(-d*d*9.);
        float mask=smoothstep(.2,.95,uv.y);
        col*=(f*f*1.9+.08)*mask*(.62+lv*.9);
        gl_FragColor=vec4(col,1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return cv.remove();
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(pr, n);
    const u = { r: U("r"), t: U("t"), m: U("m"), lv: U("lv"), c1: U("c1"), c2: U("c2"), c3: U("c3") };
    gl.uniform3fv(u.c1, hex("#2a0f8f")); gl.uniform3fv(u.c2, hex(PAL.cyan)); gl.uniform3fv(u.c3, hex(PAL.mag));
    const SCALE = 0.5;   // render at half resolution, the blur suits it
    const size = () => { cv.width = Math.max(2, cv.clientWidth * SCALE | 0); cv.height = Math.max(2, cv.clientHeight * SCALE | 0); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(u.r, cv.width, cv.height); };
    size(); addEventListener("resize", size);
    let mx = 0.7, my = 0.6, lv = 0, visible = true;
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
    const draw = (ms) => {
      const r = cv.getBoundingClientRect();
      const tx = PA.mouse.active ? (PA.mouse.x - r.left) / r.width : 0.7, ty = PA.mouse.active ? 1 - (PA.mouse.y - r.top) / r.height : 0.6;
      mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
      let target = 0;
      if (snd.on) { const s = PA.spectrum(6); target = (s[0] + s[1] + s[2]) / 3; }
      if (html.classList.contains("rave")) target = Math.max(target, 0.8);
      lv += (target - lv) * 0.08;
      gl.uniform1f(u.t, ms / 1000 * (html.classList.contains("rave") ? 4 : 1)); gl.uniform2f(u.m, mx, my); gl.uniform1f(u.lv, lv);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    requestAnimationFrame(() => cv.classList.add("on"));
    if (RM) { draw(9000); return; }
    const loop = (ms) => { if (visible) draw(ms); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  if (hero) aurora();

  /* =========================================================
     CURSOR SPARKS: small coloured squares, bursts on click
     ========================================================= */
  const sparks = { list: [], run: false, burst: () => {} };
  if (FINE && !RM) {
    const cv = el("canvas", "sparks", document.body);
    const ctx = cv.getContext("2d");
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
    size(); addEventListener("resize", size);
    let hue = 0, lx = -1, ly = -1;
    const add = (x, y, vx, vy, s, life) => {
      if (sparks.list.length > 320) sparks.list.shift();
      sparks.list.push({ x, y, vx, vy, s, a: 1, d: life, c: (hue++ % 3) ? acc : "#fff" });   // accent colour with a few white sparks
      if (!sparks.run) { sparks.run = true; requestAnimationFrame(loop); }
    };
    sparks.burst = (x, y, n = 26, power = 6) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * power;
        add(x, y, Math.cos(a) * v, Math.sin(a) * v - 1.5, 3 + Math.random() * 5, 0.012 + Math.random() * 0.018);
      }
    };
    addEventListener("pointermove", (e) => {
      if (lx < 0) { lx = e.clientX; ly = e.clientY; return; }
      const dx = e.clientX - lx, dy = e.clientY - ly;
      if (dx * dx + dy * dy < 140) return;
      add(e.clientX, e.clientY, dx * 0.04 + (Math.random() - 0.5), dy * 0.04 + (Math.random() - 0.5), 2 + Math.random() * 3, 0.03 + Math.random() * 0.03);
      lx = e.clientX; ly = e.clientY;
    }, { passive: true });
    addEventListener("pointerdown", (e) => sparks.burst(e.clientX, e.clientY));
    const loop = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      const L = sparks.list;
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i];
        p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vx *= 0.985; p.a -= p.d;
        if (p.a <= 0) { L.splice(i, 1); continue; }
        ctx.globalAlpha = p.a; ctx.fillStyle = p.c;
        ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
      ctx.globalAlpha = 1;
      if (L.length) requestAnimationFrame(loop); else { sparks.run = false; ctx.clearRect(0, 0, cv.width, cv.height); }
    };
  }

  /* holographic foil on the images that tilt */
  $$(".tilt").forEach((f) => f.classList.add("foil"));

  /* =========================================================
     SIGNAL LAB: 8x8 step sequencer + oscilloscope
     ========================================================= */
  const lab = $(".lab");
  if (lab) {
    lab.hidden = false;
    const grid = $(".seq", lab);
    const R = 8, S = 8;
    const NOTES = [587.33, 523.25, 440, 392, 329.63, 293.66, 261.63, 220];   // A minor pentatonic, top row highest
    const NAMES = ["D5", "C5", "A4", "G4", "E4", "D4", "C4", "A3"];
    const ROWC = [PAL.mag, "#ff4f9a", PAL.orange, "#ffd23a", PAL.lime, "#3dffa8", PAL.cyan, PAL.violet];
    const pat = Array.from({ length: R }, () => Array(S).fill(false));
    [[7, 0], [4, 1], [2, 2], [4, 3], [6, 4], [3, 5], [1, 6], [3, 7], [0, 6], [5, 0]].forEach(([r, s]) => (pat[r][s] = true));
    const cells = [];
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) {
      const b = el("button", "", grid);
      b.type = "button"; b.style.setProperty("--c", ROWC[r]);
      b.setAttribute("aria-label", `Step ${s + 1}, ${NAMES[r]}`);
      cells.push(b);
    }
    const cell = (r, s) => cells[r * S + s];
    const paint = () => cells.forEach((b, i) => {
      const on = pat[(i / S) | 0][i % S];
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
    paint();

    // click, or press and drag to paint
    let painting = null;
    grid.addEventListener("pointerdown", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const i = cells.indexOf(b), r = (i / S) | 0, s = i % S;
      painting = !pat[r][s]; pat[r][s] = painting; paint();
      if (painting && snd.on) snd.pluck(NOTES[r], snd.ctx.currentTime + 0.005, 0.18, "triangle", 0.4);
      // touch captures the pointer to the first cell; release it so dragging paints
      if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
      e.preventDefault();
    });
    grid.addEventListener("pointerover", (e) => {
      if (painting === null) return;
      const b = e.target.closest("button"); if (!b) return;
      const i = cells.indexOf(b); pat[(i / S) | 0][i % S] = painting; paint();
    });
    addEventListener("pointerup", () => (painting = null));
    grid.addEventListener("keydown", (e) => {          // keyboard: Enter/Space toggles (default button click)
      if (e.key !== "Enter" && e.key !== " ") return;
      const i = cells.indexOf(e.target); if (i < 0) return;
      e.preventDefault(); pat[(i / S) | 0][i % S] = !pat[(i / S) | 0][i % S]; paint();
    });

    // audio
    let playing = false, step = 0, nextT = 0, timer = 0, noise = null;
    const queue = [];
    const bpmIn = $("[data-seq-bpm]", lab), bpmOut = $("output", bpmIn.parentElement);
    bpmIn.addEventListener("input", () => (bpmOut.textContent = bpmIn.value));
    const stepDur = () => 60 / +bpmIn.value / 2;
    const kick = (t) => {
      const c = snd.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + 0.36);
    };
    const hat = (t, v = 0.1) => {
      const c = snd.ctx;
      if (!noise) { noise = c.createBuffer(1, c.sampleRate * 0.08, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noise; f.type = "highpass"; f.frequency.value = 7000;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(f); f.connect(g); g.connect(snd.master); src.start(t);
    };
    const schedule = () => {
      if (!snd.on) return stop();
      const c = snd.ctx;
      while (nextT < c.currentTime + 0.12) {
        for (let r = 0; r < R; r++) if (pat[r][step]) snd.pluck(NOTES[r], nextT, 0.2, "triangle", 0.55);
        if (step % 4 === 0) kick(nextT);
        hat(nextT, step % 2 ? 0.12 : 0.05);
        queue.push({ step, t: nextT });
        nextT += stepDur(); step = (step + 1) % S;
      }
    };
    const playBtn = $("[data-seq-play]", lab);
    const show = () => {
      if (!playing) return;
      while (queue.length && queue[0].t <= snd.ctx.currentTime) {
        const s = queue.shift().step;
        cells.forEach((b, i) => b.classList.toggle("col", i % S === s));
        for (let r = 0; r < R; r++) if (pat[r][s]) { const b = cell(r, s); b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 110); }
        if (s % 4 === 0 && FINE && !RM) {
          const g = grid.getBoundingClientRect();
          if (g.bottom > 0 && g.top < innerHeight) sparks.burst(g.left + (s + 0.5) * g.width / S, g.top + 6, 6, 3);
        }
      }
      requestAnimationFrame(show);
    };
    function play() {
      if (!snd.on) PA.startSound();
      if (!snd.ctx) return;
      playing = true; snd.seq = true; step = 0; queue.length = 0;
      nextT = snd.ctx.currentTime + 0.08;
      clearInterval(timer); timer = setInterval(schedule, 25);
      playBtn.textContent = "■ Stop"; requestAnimationFrame(show);
    }
    function stop() {
      playing = false; snd.seq = false; clearInterval(timer); queue.length = 0;
      cells.forEach((b) => b.classList.remove("col", "hit"));
      playBtn.textContent = "▶ Play";
    }
    playBtn.addEventListener("click", () => (playing ? stop() : play()));
    $("[data-seq-rand]", lab).addEventListener("click", () => {
      pat.forEach((row) => row.fill(false));
      for (let s = 0; s < S; s++) {
        if (Math.random() < 0.85) pat[(Math.random() * R) | 0][s] = true;
        if (Math.random() < 0.25) pat[4 + ((Math.random() * 4) | 0)][s] = true;
      }
      paint();
    });
    $("[data-seq-clear]", lab).addEventListener("click", () => { pat.forEach((row) => row.fill(false)); paint(); });

    // oscilloscope
    const sc = $(".scope", lab), sctx = sc.getContext("2d"), tag = $(".scope-tag", lab);
    let mode = "xy", dpr = 1, visible = false, frame = 0;
    const buf = new Float32Array(2048);
    const ssize = () => { dpr = Math.min(devicePixelRatio || 1, 2); sc.width = sc.clientWidth * dpr; sc.height = sc.clientHeight * dpr; };
    ssize(); addEventListener("resize", ssize);
    $$("[data-scope]", lab).forEach((b) => b.addEventListener("click", () => {
      mode = b.dataset.scope;
      $$("[data-scope]", lab).forEach((x) => x.setAttribute("aria-pressed", x === b));
      sctx.clearRect(0, 0, sc.width, sc.height);
    }));
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(sc);
    const drawScope = (ms) => {
      const W = sc.width, H = sc.height, cx = W / 2, cy = H / 2, Rr = Math.min(W, H) * 0.42, t = ms / 1000;
      sctx.globalCompositeOperation = "destination-out";
      sctx.fillStyle = "rgba(0,0,0,.24)"; sctx.fillRect(0, 0, W, H);       // phosphor persistence
      sctx.globalCompositeOperation = "lighter";
      sctx.strokeStyle = acc; sctx.shadowColor = acc; sctx.shadowBlur = 12 * dpr; sctx.lineWidth = 1.8 * dpr;
      sctx.beginPath();
      const live = snd.on && snd.analyser;
      if (live) snd.analyser.getFloatTimeDomainData(buf);
      if (mode === "xy") {
        if (live) {
          let pk = 0.02; for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]));
          const g = 0.95 / pk, d = 109;
          for (let i = 0; i < buf.length - d; i += 2) {
            const x = cx + buf[i] * Rr * g, y = cy - buf[i + d] * Rr * g;
            i ? sctx.lineTo(x, y) : sctx.moveTo(x, y);
          }
        } else {
          const ph = t * 0.5, a = 3, b = 2 + Math.sin(t * 0.07) * 0.004;
          for (let i = 0; i <= 600; i++) {
            const u = (i / 600) * Math.PI * 2;
            const x = cx + Math.sin(a * u + ph) * Rr, y = cy - Math.sin(b * u) * Rr;
            i ? sctx.lineTo(x, y) : sctx.moveTo(x, y);
          }
        }
      } else {
        const N = 1024;
        if (live) {
          let i0 = 1; while (i0 < 1000 && !(buf[i0 - 1] < 0 && buf[i0] >= 0)) i0++;
          let pk = 0.02; for (let i = 0; i < buf.length; i++) pk = Math.max(pk, Math.abs(buf[i]));
          for (let i = 0; i < N; i++) { const x = (i / N) * W, y = cy - (buf[i0 + i] || 0) * Rr * (0.9 / pk); i ? sctx.lineTo(x, y) : sctx.moveTo(x, y); }
        } else {
          for (let i = 0; i <= N; i++) {
            const u = i / N, x = u * W;
            const y = cy - Rr * (0.55 * Math.sin(u * 18 + t * 3) + 0.25 * Math.sin(u * 54 - t * 5) + 0.12 * Math.sin(u * 7 + t));
            i ? sctx.lineTo(x, y) : sctx.moveTo(x, y);
          }
        }
      }
      sctx.stroke();
      sctx.globalCompositeOperation = "source-over"; sctx.shadowBlur = 0;
      if (frame++ % 20 === 0) tag.textContent = `${mode === "xy" ? "XY" : "Time"} · ${live ? (playing ? "Live · sequencer" : "Live") : "Demo"}`;
    };
    if (RM) drawScope(0);
    else { const loop = (ms) => { if (visible) drawScope(ms); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
  }

  /* =========================================================
     PARANOIA MODE: type "paranoia", or tap the footer logo 5 times
     ========================================================= */
  const toast = el("div", "toast", document.body);
  toast.setAttribute("role", "status");
  let toastT = 0;
  const say = (msg) => { toast.textContent = msg; toast.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove("show"), 2600); };
  const rave = () => {
    const on = html.classList.toggle("rave");
    say(on ? "■ Paranoia mode ■ do it again to leave" : "Back to normal");
    if (on) for (let i = 0; i < 6; i++) setTimeout(() => sparks.burst(Math.random() * innerWidth, Math.random() * innerHeight * 0.8, 30, 8), i * 120);
    if (snd.on && on) for (let i = 0; i < 8; i++) snd.pluck(220 * Math.pow(2, [0, 3, 5, 7, 10, 12, 15, 19][i] / 12), snd.ctx.currentTime + i * 0.06, 0.18, "square", 0.25);
  };
  let typed = "";
  addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea")) return;
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-8);
    if (typed === "paranoia") { typed = ""; rave(); }
  });
  let taps = [];
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".giant")) return;
    const now = Date.now();
    taps = taps.filter((t) => now - t < 2000); taps.push(now);
    if (taps.length >= 5) { taps = []; rave(); }
  });
})();
