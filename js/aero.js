// paranoia audio, Frutiger Aero edition: everything that behaves like a desktop.
(() => {
  const PA = (window.PA = window.PA || {});
  const html = document.documentElement;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ROOT = html.dataset.root || "";
  const store = {
    get(k, s = localStorage) { try { return s.getItem(k); } catch { return null; } },
    set(k, v, s = localStorage) { try { s.setItem(k, v); } catch {} },
  };
  const el = (markup) => { const t = document.createElement("template"); t.innerHTML = markup.trim(); return t.content.firstElementChild; };
  const icon = (n, c) => `<svg class="ico" aria-hidden="true"${c ? ` style="--c:${c}"` : ""}><use href="${ROOT}assets/icons.svg#${n}"/></svg>`;
  const glyph = (n) => `<svg aria-hidden="true"><use href="${ROOT}assets/icons.svg#${n}"/></svg>`;
  const ORB = $(".taskbar .orb").innerHTML;

  /* =========================================================
     SOUND. All generated here, nothing plays until asked.
     ========================================================= */
  const A = { ctx: null, playing: false, track: 0, vol: .7 };
  function audio() {
    if (A.ctx) { if (A.ctx.state === "suspended") A.ctx.resume(); return A.ctx; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    A.ctx = new AC();
    wire(A, A.ctx);
    return A.ctx;
  }
  // music -> music gain -> compressor -> analyser -> out, with a generated reverb on the side
  function wire(a, c) {
    a.music = c.createGain(); a.music.gain.value = a.vol;
    a.fx = c.createGain(); a.fx.gain.value = .5;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    a.an = c.createAnalyser(); a.an.fftSize = 1024; a.an.smoothingTimeConstant = .8;
    a.rev = c.createConvolver();
    const len = c.sampleRate * 2.2, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    a.rev.buffer = ir; const wet = c.createGain(); wet.gain.value = .22;
    a.rev.connect(wet); wet.connect(a.music); wet.connect(a.fx);
    a.music.connect(comp); a.fx.connect(comp); comp.connect(a.an); a.an.connect(c.destination);
    a.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const n = a.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // a small two-operator FM voice: ratio and index decide if it's a bell, an e-piano or a marimba
  function fm(a, c, t, m, dur, gain, ratio, index, out, send) {
    const f = hz(m), car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    car.frequency.value = f; mod.frequency.value = f * ratio;
    mg.gain.setValueAtTime(f * index, t); mg.gain.exponentialRampToValueAtTime(f * .02 + .01, t + dur * .7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(out);
    if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(a.rev); }
    car.start(t); mod.start(t); car.stop(t + dur + .05); mod.stop(t + dur + .05);
  }
  function pad(a, c, t, m, dur, gain) {
    const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * .35); g.gain.linearRampToValueAtTime(0, t + dur * 1.15);
    [-6, 5].forEach((d) => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + dur * 1.2); });
    lp.connect(g); g.connect(a.music); g.connect(a.rev);
  }
  function bass(a, c, t, m, dur, gain) {
    const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.value = hz(m);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); g.connect(a.music); o.start(t); o.stop(t + dur + .05);
  }
  function hat(a, c, t, gain, freq = 7000, dur = .05) {
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = a.noise; f.type = "highpass"; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur); s.connect(f); f.connect(g); g.connect(a.music); s.start(t, Math.random() * .8, dur + .02);
  }
  const chance = (s) => { const x = Math.sin(s * 127.1) * 43758.5453; return x - Math.floor(x); };
  // each track: a step function called on every 16th note
  const TRACKS = [
    { name: "Sample Music", note: "bossa, 96 bpm", bpm: 96,
      ch: [[48, 64, 67, 71, 74], [45, 64, 67, 72, 76], [50, 65, 69, 72, 76], [43, 65, 69, 71, 76]], scale: [72, 74, 76, 79, 81, 83, 84, 86],
      step(a, c, t, i, b) {
        const s = i % 16, bar = Math.floor(i / 16), k = this.ch[bar % 4];
        if ([0, 3, 6, 10, 13].includes(s)) k.slice(1).forEach((m, j) => fm(a, c, t + j * .004, m, b * 5, .055, 1, 1.1, a.music, .4));
        if (s === 0 || s === 8) bass(a, c, t, k[0] - (s ? 5 : 0) , b * 6, .26); if (s === 6 || s === 14) bass(a, c, t, k[0] + (s === 6 ? 7 : 0), b * 2, .18);
        hat(a, c, t, s % 4 === 2 ? .045 : .018);
        if (bar % 8 > 1 && s % 2 === 0 && chance(bar % 16 * 16 + s) > .66) fm(a, c, t, this.scale[Math.floor(chance(i % 128 + 9) * 8)], b * 8, .075, 3, .9, a.music, .8);
      } },
    { name: "Aquarium Screensaver", note: "ambient, 72 bpm", bpm: 72,
      ch: [[39, 58, 62, 65, 67], [44, 60, 63, 67, 70], [36, 58, 60, 63, 67], [46, 60, 62, 65, 68]], scale: [70, 72, 75, 77, 79, 82, 84, 87],
      step(a, c, t, i, b) {
        const s = i % 16, bar = Math.floor(i / 16), k = this.ch[bar % 4];
        if (s === 0) { k.slice(1).forEach((m) => pad(a, c, t, m, b * 16, .022)); bass(a, c, t, k[0], b * 15, .22); }
        if (chance(i % 256 + 3) > .74) fm(a, c, t, this.scale[Math.floor(chance(i % 256 + 77) * 8)], b * 10, .06, 2, .5, a.music, 1);
      } },
    { name: "Dentist Waiting Room", note: "marimba, 112 bpm", bpm: 112,
      ch: [[41, 65, 69, 72, 76], [40, 64, 67, 71, 74], [38, 62, 65, 69, 72], [43, 62, 65, 69, 71]], scale: [72, 74, 76, 77, 79, 81, 84, 88],
      step(a, c, t, i, b) {
        const s = i % 16, bar = Math.floor(i / 16), k = this.ch[bar % 4];
        if (s % 2 === 0) fm(a, c, t, k[1 + [0, 2, 1, 3, 2, 1, 3, 2][s / 2]] , b * 2.4, .11, 4, .55, a.music, .3);
        if (s % 4 === 0) bass(a, c, t, k[0] + (s === 8 ? 7 : 0), b * 3, .24);
        if (s === 4 || s === 12) hat(a, c, t, .07, 2500, .09); hat(a, c, t, .014);
        if (bar % 4 > 1 && chance(bar % 8 * 16 + s) > .7) fm(a, c, t, this.scale[Math.floor(chance(i % 128 + 40) * 8)], b * 6, .06, 3, 1.2, a.music, .7);
      } },
  ];
  let timer = 0, stepI = 0, nextT = 0;
  function pump() {
    const c = A.ctx, tr = TRACKS[A.track], b = 60 / tr.bpm / 4;
    if (nextT < c.currentTime) nextT = c.currentTime + .05;
    while (nextT < c.currentTime + 1.2) { tr.step(A, c, nextT, stepI++, b); nextT += b; }   // long look-ahead: background tabs tick once a second
  }
  function play(i = A.track) {
    const c = audio(); if (!c) return;
    stop(); A.track = i; A.playing = true; stepI = 0;
    // fresh bus per start, so notes already scheduled by the last track stay silent
    const g = c.createGain(); g.gain.value = A.vol; g.connect(A.fx); A.music = g; A.fx.gain.value = 1;
    nextT = c.currentTime + .08; pump(); timer = setInterval(pump, 250);
    dispatchEvent(new Event("pa:play"));
  }
  function stop() {
    clearInterval(timer); A.playing = false;
    if (A.ctx && A.music) { const g = A.music; g.gain.setTargetAtTime(0, A.ctx.currentTime, .06); setTimeout(() => g.disconnect(), 500); A.music = A.ctx.createGain(); }
    dispatchEvent(new Event("pa:play"));
  }
  const setVol = (v) => { A.vol = v; if (A.playing) A.music.gain.value = v; };
  // interface sounds only once the visitor has turned sound on or clicked Welcome
  let sfxOn = false;
  const sfx = (notes, gain = .1, gap = .09, ratio = 2) => { if (!sfxOn) return; const c = audio(); if (!c) return; notes.forEach((m, i) => fm(A, c, c.currentTime + .02 + i * gap, m, 1.1, gain, ratio, .7, A.fx, .7)); };
  const chime = () => { sfxOn = true; const c = audio(); if (!c) return; [[63, 0], [70, .16], [75, .34], [79, .52], [82, .74], [87, .74]].forEach(([m, d]) => fm(A, c, c.currentTime + .05 + d, m, 3.2, .13, 2, .6, A.fx, 1)); };
  addEventListener("pa:pop", (e) => sfx([Math.round(96 - e.detail * .5)], .12));
  PA.audio = { A, TRACKS, wire, play, stop };

  /* =========================================================
     WELCOME SCREEN, once per visit
     ========================================================= */
  if (html.classList.contains("boot")) {
    const b = el(`<button type="button" class="boot-ui"><span class="orb">${ORB}</span><strong>Welcome</strong><span>Click for sound, press any key without</span></button>`);
    document.body.append(b);
    html.classList.remove("boot");
    store.set("pa-welcome", "1", sessionStorage);
    let done = false;
    const go = (sound) => { if (done) return; done = true; if (sound) chime(); b.classList.add("out"); removeEventListener("keydown", key); setTimeout(() => b.remove(), 600); reveal(); };
    const key = () => go(false);
    b.addEventListener("click", (e) => go(e.detail > 0));
    addEventListener("keydown", key);
    setTimeout(() => go(false), 4500);
  }

  /* =========================================================
     TOASTS
     ========================================================= */
  function toast(text, action, fn, ms = 6000) {
    $(".toast")?.remove();
    const t = el(`<div class="toast" role="status"><span></span></div>`); t.firstChild.textContent = text;
    if (action) { const b = el(`<button type="button" class="btn line small"></button>`); b.textContent = action; b.addEventListener("click", () => { t.remove(); fn(); }); t.append(b); }
    document.body.append(t); setTimeout(() => t.remove(), ms);
  }

  /* =========================================================
     WINDOWS: minimise, maximise, close
     ========================================================= */
  const X = (d) => `<svg viewBox="0 0 11 11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="${d}"/></svg>`;
  $$("main .win").forEach((w) => {
    const bar = $(".bar", w); if (!bar || w.dataset.fixed != null) return;
    const name = $(".t", bar).textContent.trim();
    const c = el(`<div class="ctl"><button type="button" aria-label="Minimise ${name}" aria-expanded="true">${X("M1 9H10")}</button><button type="button" aria-label="Maximise ${name}">${X("M1.500 1.500H9.500V9.500H1.500ZM1.500 3H9.500")}</button><button type="button" aria-label="Close ${name}">${X("M1.500 1.500L9.500 9.500M9.500 1.500L1.500 9.500")}</button></div>`);
    const [min, max, close] = c.children;
    min.addEventListener("click", () => { const m = w.classList.toggle("min"); min.setAttribute("aria-expanded", String(!m)); sfx(m ? [79, 74] : [74, 79], .07, .06); });
    max.addEventListener("click", () => { w.classList.toggle("max"); w.classList.remove("min"); dispatchEvent(new Event("resize")); });
    close.addEventListener("click", () => {
      w.classList.add("closing"); sfx([76, 69], .07, .07);
      setTimeout(() => {
        w.hidden = true; w.classList.remove("closing"); dispatchEvent(new Event("pa:closed"));
        toast(`You closed “${name}”. Bold.`, "Undo", () => { w.hidden = false; w.scrollIntoView({ block: "nearest" }); });
      }, RM ? 0 : 230);
    });
    bar.after(c); // the title bar is a heading, so the buttons sit beside it
    const head = el(`<div style="display:flex;gap:8px"></div>`); bar.before(head); bar.style.flex = "1"; head.append(bar, c);
  });
  // windows open as you scroll to them
  function reveal() {
    if (RM || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      e.target.classList.add("in"); e.target.classList.remove("pre"); setTimeout(() => e.target.classList.remove("in"), 600);
    }), { rootMargin: "0px 0px -8% 0px" });
    $$("main .win").forEach((w) => { if (w.getBoundingClientRect().top > innerHeight) { w.classList.add("pre"); io.observe(w); } });
  }
  if (!$(".boot-ui")) reveal();

  /* =========================================================
     TASKBAR: tray and start menu
     ========================================================= */
  const tray = el(`<div class="tray"><button type="button" aria-pressed="false" aria-label="Music"></button><div class="date"></div></div>`);
  $(".taskbar").append(tray);
  const spk = $("button", tray), date = $(".date", tray);
  const syncSpk = () => { spk.innerHTML = glyph(A.playing ? "sound" : "mute"); spk.setAttribute("aria-pressed", String(A.playing)); spk.title = A.playing ? `Playing: ${TRACKS[A.track].name}` : "Play music"; };
  spk.addEventListener("click", () => { sfxOn = true; A.playing ? stop() : play(); });
  addEventListener("pa:play", syncSpk); syncSpk();
  const tick = () => { const d = new Date(); date.innerHTML = `${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}<br>${d.toLocaleDateString()}`; };
  tick(); setInterval(tick, 5000);

  const P = [["microdac", "microDAC", "microdac/board-iso"], ["parasustain", "paraSustain", "parasustain/board-top"], ["pararoom", "paraRoom", "pararoom/case"], ["paraportaguitar", "paraPortaGuitar", "paraportaguitar/case"], ["paraintercom", "paraIntercom", "paraintercom/case"]];
  const start = el(`<div class="start" id="start" hidden>
    <div class="l">${P.map(([f, n, i]) => `<a href="${ROOT}projects/${f}.html"><img src="${ROOT}assets/img/${i}.webp" alt="" loading="lazy">${n}</a>`).join("")}
      <input type="search" placeholder="Search the site" aria-label="Search the site"></div>
    <div class="r"><a href="${ROOT}index.html">${icon("home", "#1487d8")}Desktop</a><a href="${ROOT}about.html">${icon("user", "#7a55d8")}About me</a><a href="${ROOT}about.html#other">${icon("folder", "#e0a010")}Other projects</a>
      <a href="${ROOT}index.html#threats">${icon("shield", "#d0401c")}paraDefender</a><a href="https://github.com/Micr0wave3">${icon("code", "#444f5a")}GitHub</a>
      <p>Change the scenery</p><div class="sw">${[["day", "Day", "#0d6fd1,#bdeaff 55%,#6fc11f 56%"], ["lagoon", "Lagoon", "#0095c8,#d6fff2 55%,#3df0d8 56%"], ["sunset", "Sunset", "#5a3aa8,#ffc27a 60%,#4b5a12 61%"], ["aurora", "Aurora", "#020b2a,#17b07a 55%,#04331f 60%"]].map(([k, n, g]) => `<button type="button" data-s="${k}" aria-label="${n}" title="${n}" style="background:linear-gradient(${g})"></button>`).join("")}</div>
      <button type="button" class="off">${icon("power", "#c22a12")}Shut down</button></div></div>`);
  document.body.append(start);
  const orb = $(".taskbar .orb");
  orb.setAttribute("role", "button"); orb.setAttribute("aria-expanded", "false"); orb.setAttribute("aria-controls", "start"); orb.setAttribute("aria-label", "Start menu");
  const openStart = (o) => { start.hidden = !o; orb.setAttribute("aria-expanded", String(o)); if (o) sfx([72, 79], .06, .05); };
  orb.addEventListener("click", (e) => { e.preventDefault(); openStart(start.hidden); });
  orb.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); openStart(start.hidden); } });
  addEventListener("pointerdown", (e) => { if (!start.hidden && !e.target.closest(".start,.orb")) openStart(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !start.hidden) { openStart(false); orb.focus(); } });
  start.addEventListener("click", (e) => { if (e.target.closest("a")) openStart(false); });
  $("input", start).addEventListener("input", (e) => { const q = e.target.value.trim().toLowerCase(); $$("a", start).forEach((a) => (a.style.display = !q || a.textContent.toLowerCase().includes(q) ? "" : "none")); });
  const sw = $$(".sw button", start), syncSw = () => sw.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.s === html.dataset.scene)));
  sw.forEach((b) => b.addEventListener("click", () => { PA.setScene?.(b.dataset.s); store.set("pa-scene", b.dataset.s); syncSw(); sfx([84], .06); })); syncSw();
  $(".off", start).addEventListener("click", () => {
    openStart(false); sfx([82, 79, 75, 70], .12, .2); if (A.playing) stop();
    const o = el(`<button type="button" class="off-ui">It's now safe to turn off your computer.<br>It still isn't safe to buy a dongle.</button>`);
    document.body.append(o); o.focus(); o.addEventListener("click", () => { o.remove(); orb.focus(); });
  });

  /* =========================================================
     COVER FLOW
     ========================================================= */
  const flow = $("[data-flow]");
  if (flow) {
    const stage = $(".stage", flow), covers = $$(".cover", flow), infos = $$(".info article", flow), range = $("input", flow), [prev, next] = $$(".flowbar button", flow);
    const COL = ["#a9e01a", "#ff7a2b", "#25c4e8", "#f2d400", "#f0402c"];
    let at = -1;
    const go = (i, quiet) => {
      i = Math.max(0, Math.min(covers.length - 1, i)); if (i === at) return; at = i;
      const small = innerWidth < 620, near = small ? 118 : 205, gap = small ? 34 : 74;
      covers.forEach((c, j) => {
        const d = j - i, s = Math.sign(d), k = Math.abs(d);
        c.style.transform = d ? `translateX(${s * (near + (k - 1) * gap)}px) translateZ(-150px) rotateY(${-s * 62}deg)` : "translateZ(40px)";
        c.style.zIndex = 20 - k; c.style.filter = d ? "brightness(.72)" : "none"; c.tabIndex = -1;
      });
      infos.forEach((a, j) => a.classList.toggle("on", j === i));
      range.value = i; range.setAttribute("aria-valuetext", $("h3", infos[i]).textContent);
      prev.disabled = i === 0; next.disabled = i === covers.length - 1;
      stage.style.setProperty("--pc", COL[i]); if (!quiet) sfx([76 + i * 2], .05);
    };
    let x0 = null, i0 = 0, moved = false;
    stage.addEventListener("pointerdown", (e) => { x0 = e.clientX; i0 = at; moved = false; });
    addEventListener("pointermove", (e) => { if (x0 == null) return; const dx = e.clientX - x0; if (Math.abs(dx) > 12) moved = true; if (moved) go(i0 - Math.round(dx / 110)); });
    addEventListener("pointerup", () => (x0 = null)); addEventListener("pointercancel", () => (x0 = null));
    covers.forEach((c, i) => { c.addEventListener("dragstart", (e) => e.preventDefault()); c.addEventListener("click", (e) => { e.preventDefault(); if (moved) return; i === at ? (location.href = c.href) : go(i); }); });
    prev.addEventListener("click", () => go(at - 1)); next.addEventListener("click", () => go(at + 1));
    range.addEventListener("input", () => go(+range.value));
    addEventListener("resize", () => { const i = at; at = -1; go(i, true); });
    go(0, true);
  }

  /* =========================================================
     paraDefender: scan and quarantine
     ========================================================= */
  $$("[data-defender]").forEach((d) => {
    const items = $$(".threat", d), bar = $(".meter i", d), line = $(".scan p", d), head = $(".alert b", d), sub = $(".alert span", d);
    const files = ["C:\\Desk\\drawer\\dongles\\old\\older\\", "C:\\Phone\\back\\magnets.sys", "C:\\Guitar\\neck_pickup\\routing_template.pdf", "C:\\Studio\\menu_bar\\calibrator.exe", "C:\\Kitchen\\listening\\always.dll", "C:\\Wallet\\remaining.txt", "C:\\Users\\you\\receipts\\do_not_open\\"];
    const count = () => items.filter((t) => t.isConnected && t.dataset.self == null).length;
    const report = () => {
      const n = count(), self = items.some((t) => t.dataset.self != null);
      d.classList.toggle("safe", n === 0);
      head.textContent = n ? `${n} ${n === 1 ? "competitor" : "competitors"} found on your desk` : "Your desk is protected";
      sub.textContent = n ? "Quarantine them before they release a Pro version." : self ? "Mostly. One item can't be removed." : "Until the next firmware update.";
    };
    items.forEach((t) => $("button", t).addEventListener("click", (e) => {
      const b = e.currentTarget;
      if (t.dataset.self != null) { b.textContent = "Can't remove"; b.disabled = true; sfx([50, 49], .14, .16); return toast("Access denied. This item owns the website."); }
      if (t.dataset.stubborn != null && !t.dataset.tried) { t.dataset.tried = 1; b.textContent = "Try again"; sfx([50, 49], .14, .16); return toast("Quarantine failed. There are four more of these in the drawer."); }
      const nextBtn = (t.nextElementSibling || t.previousElementSibling)?.querySelector?.("button");
      t.style.height = t.offsetHeight + "px"; t.offsetHeight; t.classList.add("gone"); t.style.height = t.style.paddingBlock = "0px"; sfx([84, 88, 91], .07, .05);
      setTimeout(() => { t.remove(); $$(".group", d).forEach((g) => { if (!g.nextElementSibling?.matches(".threat")) g.remove(); }); report(); nextBtn?.focus({ preventScroll: true }); }, RM ? 0 : 450);
    }));
    const finish = () => { bar.style.setProperty("--p", "100%"); line.textContent = "Scan complete. It's worse than we thought."; };
    if (RM || !("IntersectionObserver" in window)) return finish();
    line.textContent = "Waiting to scan";
    new IntersectionObserver((es, io) => {
      if (!es.some((e) => e.isIntersecting)) return; io.disconnect();
      let i = 0; const id = setInterval(() => {
        if (i >= files.length) { clearInterval(id); finish(); return sfx([67, 63], .1, .14); }
        line.textContent = "Scanning " + files[i++]; bar.style.setProperty("--p", (i / files.length * 94) + "%");
      }, 420);
    }, { threshold: .15 }).observe($(".scan", d));
  });

  /* =========================================================
     PROJECT PROGRESS: counted from the Done and Next lists
     ========================================================= */
  const st = $(".status");
  if (st) {
    const done = $$(".list:not(.todo) li", st).length, all = $$("li", st).length;
    const p = el(`<div class="prog"><p>${done} of ${all} steps done</p><div class="meter"><i></i></div></div>`); st.before(p);
    const fill = () => $("i", p).style.setProperty("--p", (done / all * 100) + "%");
    "IntersectionObserver" in window ? new IntersectionObserver((es, io) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fill(); } }).observe(p) : fill();
  }

  /* =========================================================
     GALLERY VIEWER
     ========================================================= */
  const gal = $("[data-gallery]");
  if (gal) {
    const dlg = el(`<dialog class="lightbox"><div class="win"><div style="display:flex;gap:8px"><p class="bar" style="flex:1;margin:0;max-width:none"><span class="t"></span></p><div class="ctl"><button type="button" aria-label="Close" style="border-radius:0 0 6px 6px">${X("M1.500 1.500L9.500 9.500M9.500 1.500L1.500 9.500")}</button></div></div><div class="client"><img alt=""></div></div></dialog>`);
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("button")) dlg.close(); });
    $$("button", gal).forEach((b) => b.addEventListener("click", () => { const s = $("img", b), i = $("img", dlg); i.src = s.src; i.alt = s.alt; $(".t", dlg).textContent = $("span", b).textContent; dlg.showModal(); sfx([79], .05); }));
  }

  /* =========================================================
     GADGETS: clock and paranoia meter
     ========================================================= */
  const clock = $("[data-clock]");
  if (clock) {
    const [h, m, s] = $$("[data-h]", clock);
    const set = () => { const d = new Date(), S = d.getSeconds(), M = d.getMinutes() + S / 60, Hh = d.getHours() % 12 + M / 60; h.setAttribute("transform", `rotate(${Hh * 30} 100 100)`); m.setAttribute("transform", `rotate(${M * 6} 100 100)`); s.setAttribute("transform", `rotate(${S * 6} 100 100)`); };
    set(); setInterval(set, 1000);
  }
  const gauge = $("[data-gauge]");
  if (gauge) {
    const needle = $("[data-needle]", gauge), out = $("text[data-v]", gauge); let v = 12, px = 0, py = 0;
    addEventListener("pointermove", (e) => { v = Math.min(100, v + Math.hypot(e.clientX - px, e.clientY - py) * .018); px = e.clientX; py = e.clientY; }, { passive: true });
    const set = () => { v += ((PA.paranoid ? 100 : A.playing ? 34 : 12) - v) * .06; needle.setAttribute("transform", `rotate(${-120 + v * 2.4} 100 100)`); out.textContent = Math.round(v) + "%"; };
    set(); setInterval(set, 90);
  }

  /* =========================================================
     paraPlayer
     ========================================================= */
  const pl = $("[data-player]");
  if (pl) {
    const cv = $("canvas", pl), x = cv.getContext("2d"), list = $(".tracks", pl), [bk, pp, fw] = $$(".deck button", pl); let mode = 0, visible = false;
    list.innerHTML = TRACKS.map((t) => `<li><button type="button"><span>${t.name}</span><span>${t.note}</span></button></li>`).join("");
    const btns = $$("button", list), go = (i) => { sfxOn = true; play((i + TRACKS.length) % TRACKS.length); };
    btns.forEach((b, i) => b.addEventListener("click", () => go(i)));
    pp.addEventListener("click", () => (A.playing ? stop() : go(A.track))); bk.addEventListener("click", () => go(A.track - 1)); fw.addEventListener("click", () => go(A.track + 1));
    $("input", pl).addEventListener("input", (e) => setVol(+e.target.value));
    const sync = () => { pp.innerHTML = glyph(A.playing ? "pause" : "play"); pp.setAttribute("aria-label", A.playing ? "Pause" : "Play"); btns.forEach((b, i) => b.setAttribute("aria-current", String(A.playing && i === A.track))); };
    addEventListener("pa:play", sync); sync();
    cv.addEventListener("click", () => { mode = (mode + 1) % 2; });
    const fit = () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; x.fillStyle = "#000"; x.fillRect(0, 0, cv.width, cv.height); }; fit(); addEventListener("resize", fit);
    const F = new Uint8Array(512), T = new Uint8Array(1024), peak = new Float32Array(48);
    function draw(t) {
      const w = cv.width, h = cv.height; if (!w) return;
      if (A.an && A.playing) { A.an.getByteFrequencyData(F); A.an.getByteTimeDomainData(T); } else { for (let i = 0; i < 512; i++) F[i] *= .9; T.fill(128); }
      if (mode === 0) {                       // glass bars over a reflecting floor
        x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
        const n = 48, bw = w / n, base = h * .74;
        const g = x.createLinearGradient(0, 0, 0, base); g.addColorStop(0, "#e8ff8a"); g.addColorStop(.35, "#58e06a"); g.addColorStop(1, "#0a7fe0");
        for (let i = 0; i < n; i++) {
          const v = F[Math.floor(Math.pow(i / n, 2) * 260) + 1] / 255, idle = .03 + .02 * Math.sin(t / 700 + i * .4), H = Math.max(v, idle) * base * .92;
          peak[i] = Math.max(peak[i] - 1.6, H);
          x.fillStyle = g; x.fillRect(i * bw + 1.5, base - H, bw - 3, H); x.fillStyle = "rgba(255,255,255,.28)"; x.fillRect(i * bw + 1.5, base - H, (bw - 3) * .42, H);
          x.fillStyle = "#dff8ff"; x.fillRect(i * bw + 1.5, base - peak[i] - 4, bw - 3, 2);
          x.globalAlpha = .22; x.fillStyle = g; x.fillRect(i * bw + 1.5, base + 3, bw - 3, Math.min(H * .4, h - base)); x.globalAlpha = 1;
        }
      } else {                                 // ribbons that smear outwards
        x.globalCompositeOperation = "source-over"; x.globalAlpha = .93; x.drawImage(cv, -w * .012, -h * .012, w * 1.024, h * 1.024); x.globalAlpha = 1;
        x.fillStyle = "rgba(0,2,12,.09)"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "lighter";
        for (let k = 0; k < 3; k++) {
          x.strokeStyle = `hsl(${(t / 40 + k * 55) % 360} 95% 60% / .55)`; x.lineWidth = 2; x.beginPath();
          for (let i = 0; i <= 90; i++) { const a = i / 90 * 6.283, r = h * (.16 + k * .05) + (T[i * 8] - 128) * .75 + Math.sin(a * (3 + k) + t / 600) * 12; const X1 = w / 2 + Math.cos(a + t / 2500) * r * 1.7, Y1 = h / 2 + Math.sin(a + t / 2500) * r; i ? x.lineTo(X1, Y1) : x.moveTo(X1, Y1); }
          x.stroke();
        }
        x.globalCompositeOperation = "source-over";
      }
    }
    let last = 0; const loop = (t) => { if (!visible) return; requestAnimationFrame(loop); if (t - last < 30 || (RM && !A.playing && last)) return; last = t; draw(t); };
    new IntersectionObserver((es) => { const v = es[es.length - 1].isIntersecting; if (v && !visible) { visible = true; requestAnimationFrame(loop); } visible = v; }).observe(cv);
  }

  /* =========================================================
     paraMessenger: the dongle would like a word
     ========================================================= */
  if (html.dataset.page === "home" && !store.get("pa-chat", sessionStorage)) {
    setTimeout(() => {
      store.set("pa-chat", "1", sessionStorage);
      const t = el(`<button type="button" class="toast"><span class="ico-wrap">${icon("chat", "#3aa91f")}</span><span><b>nine_dollar_dongle</b> has just signed in.<br>Click to read their message.</span></button>`);
      if ($(".toast")) return; document.body.append(t); sfx([79, 84, 88], .08, .08);
      const gone = setTimeout(() => t.remove(), 14000);
      t.addEventListener("click", () => { clearTimeout(gone); t.remove(); chat(); });
    }, 16000);
  }
  function chat() {
    const SAY = [["d", "hey"], ["d", "heard you're a DAC too"], ["m", "32-bit / 384 kHz. DSD. An 80-LED spectrum display."], ["d", "cool cool"], ["d", "i'm nine dollars"], ["m", "I have a CNC aluminium case."],
      ["d", "have?"], ["m", "I have a CNC aluminium case design."], ["d", "i've been through the wash twice"], ["d", "still work btw"], ["n", "nine_dollar_dongle just sent you a nudge!"], ["m", "I'm telling the XMOS."], ["s", "microDAC appears to be offline."]];
    const BACK = ["k", "sorry can't hear you, someone's using me for a call", "that's a lot of words for someone without a case", "gtg, being borrowed forever"];
    const w = el(`<section class="win chat" aria-label="Conversation"><div style="display:flex;gap:8px"><p class="bar" style="flex:1;margin:0">${icon("chat", "#3aa91f")}<span class="t">nine_dollar_dongle</span></p><div class="ctl"><button type="button" aria-label="Close conversation" style="border-radius:0 0 6px 6px">${X("M1.500 1.500L9.500 9.500M9.500 1.500L1.500 9.500")}</button></div></div>
      <div class="client"><div class="log" role="log" tabindex="0" aria-label="Messages"></div><form><input aria-label="Message" placeholder="Defend the microDAC" autocomplete="off" maxlength="200"><button class="btn small">Send</button></form></div></section>`);
    document.body.append(w); const log = $(".log", w); let alive = true;
    $(".ctl button", w).addEventListener("click", () => { alive = false; w.remove(); });
    const add = (who, text) => { const p = document.createElement("p"); if (who === "s" || who === "n") p.className = "sys"; else { const b = document.createElement("b"); b.textContent = { d: "nine_dollar_dongle says:", m: "microDAC says:", y: "You say:" }[who]; p.append(b); } p.append(text); log.append(p); log.scrollTop = 1e6; if (who === "d") sfx([84, 79], .06, .07); if (who === "n") { w.classList.remove("nudge"); w.offsetWidth; w.classList.add("nudge"); sfx([48, 48, 48], .16, .08); } };
    let i = 0; const nextLine = () => { if (!alive || i >= SAY.length) return; add(...SAY[i++]); setTimeout(nextLine, 900 + (SAY[i]?.[1].length || 0) * 32); }; nextLine();
    let r = 0; $("form", w).addEventListener("submit", (e) => { e.preventDefault(); const f = $("input", w), v = f.value.trim(); if (!v) return; add("y", v); f.value = ""; setTimeout(() => alive && add("d", BACK[r++ % BACK.length]), 1100); });
  }

  PA.ui = { el, toast, sfx, icon, X, store };

  /* =========================================================
     VISIT COUNTER: this browser only
     ========================================================= */
  const odo = $("[data-odo]");
  if (odo) {
    let n = +(store.get("pa-visits") || 0); if (!store.get("pa-counted", sessionStorage)) { n++; store.set("pa-visits", n); store.set("pa-counted", "1", sessionStorage); }
    $(".odo", odo).innerHTML = String(n).padStart(6, "0").split("").map((c) => `<b>${c}</b>`).join(""); $(".odo", odo).setAttribute("aria-label", n); odo.hidden = false;
  }
})();
