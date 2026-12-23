// paranoia audio, Frutiger Aero edition: five secrets. Stop reading if you want to find them yourself.
(() => {
  const PA = window.PA, { el, toast, sfx, icon, X, store } = PA.ui, RM = PA.RM;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const NAMES = { paranoia: "Paranoia mode", rain: "Dongle storm", mines: "Donglesweeper", jack: "Jack, your assistant", stop: "The blue screen" };
  const TOTAL = Object.keys(NAMES).length;
  const DONGLE = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M13 14C13 26 27 16 27 28" fill="none" stroke="#8fa3b1" stroke-width="5.500" stroke-linecap="round"/><path d="M13 14C13 26 27 16 27 28" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/><rect x="8.500" y="7" width="9" height="9" rx="2" fill="#fff" stroke="#8fa3b1"/><rect x="10.500" y="2" width="5" height="5.500" rx="1.500" fill="#c3ced6" stroke="#7d909d"/><rect x="21.500" y="25" width="11" height="12" rx="3" fill="#fff" stroke="#8fa3b1"/><circle cx="27" cy="33" r="2.200" fill="#23323d"/></svg>`;

  /* ---------- keeping score, in this browser only ---------- */
  const list = () => (store.get("pa-secrets") || "").split(",").filter((k) => NAMES[k]);
  const trophy = () => { const s = $(".sticker span"); if (s && list().length === TOTAL) s.innerHTML = "100%<br>paranoid<small>all secrets found</small>"; };
  function found(k) {
    const l = list(); if (l.includes(k)) return;
    l.push(k); store.set("pa-secrets", l.join(",")); trophy();
    setTimeout(() => { sfx([72, 76, 79, 84], .09, .08); toast(l.length === TOTAL ? `Secret ${TOTAL} of ${TOTAL}: ${NAMES[k]}. That's all of them. Go outside.` : `Secret ${l.length} of ${TOTAL} found: ${NAMES[k]}`); }, 900);
  }
  trophy();

  /* ---------- 1. paranoia mode: everything looks at you ---------- */
  const TITLES = ["They know", "Behind you", "Don't scroll", "We saw that", "Not a window", "Who sent you?", "It's listening", "Act natural"];
  const LINES = ["Your headphones are listening back.", "This window was open before you got here.", "paraDefender found nothing. That's what worries us.", "The fish have been briefed.", "Somebody moved your cursor. It was you. Probably.", "Don't look at the clock. It's looking at you."];
  let eyes = null, timer = 0, saved = null;
  const look = (e) => $$("i", eyes).forEach((p) => { const r = p.parentNode.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); p.style.transform = `translate(${Math.cos(a) * r.width * .2}px, ${Math.sin(a) * r.width * .2}px)`; });
  function paranoia() {
    PA.paranoid = !PA.paranoid; html.classList.toggle("paranoid", PA.paranoid);
    if (!PA.paranoid) {
      clearInterval(timer); removeEventListener("pointermove", look); eyes.remove(); eyes = null;
      saved.titles.forEach(([n, t]) => (n.textContent = t)); document.title = saved.doc; PA.setScene(saved.scene);
      return toast("Paranoia mode is off. They're still there, though.");
    }
    const ts = $$("main .win .bar .t");
    saved = { titles: ts.map((n) => [n, n.textContent]), doc: document.title, scene: html.dataset.scene };
    ts.forEach((n, i) => (n.textContent = TITLES[i % TITLES.length])); document.title = "we see you";
    PA.setScene("aurora");
    eyes = el(`<div class="eyes" aria-hidden="true"></div>`);
    const n = innerWidth < 700 ? 9 : 20;
    for (let i = 0; i < n; i++) { const s = 18 + Math.random() * 30; eyes.append(el(`<div style="left:${(i + Math.random()) / n * 96}%;top:${8 + Math.random() * 78}%;--s:${s}px;--d:${(-Math.random() * 6).toFixed(1)}s"><b><i></i></b><b><i></i></b></div>`)); }
    $(".scene.life").after(eyes); addEventListener("pointermove", look, { passive: true }); look({ clientX: innerWidth / 2, clientY: innerHeight / 2 });
    let i = 0; timer = setInterval(() => toast(LINES[i++ % LINES.length]), 11000);
    sfx([51, 50, 45], .16, .3, 1.41); found("paranoia");
  }

  /* ---------- 2. dongle storm ---------- */
  let raining = false;
  function rain() {
    found("rain"); if (raining || RM) return; raining = true; let n = 0;
    const id = setInterval(() => {
      if (++n > 90) { clearInterval(id); raining = false; return; }
      const s = 34 + Math.random() * 60, d = el(`<div class="drop" style="left:${Math.random() * 100}%;width:${s}px;margin-left:${-s / 2}px">${DONGLE}</div>`), a = Math.random() * 360;
      document.body.append(d); if (n % 6 === 0) sfx([88 + Math.floor(Math.random() * 10)], .05);
      d.animate([{ transform: `translateY(-120px) rotate(${a}deg)` }, { transform: `translateY(${innerHeight + 120}px) rotate(${a + (Math.random() - .5) * 900}deg)` }], { duration: 1500 + Math.random() * 1700, easing: "cubic-bezier(.4,0,.9,.7)" }).onfinish = () => d.remove();
    }, 60);
  }

  /* ---------- 3. Donglesweeper: 9 by 9, ten dongles ---------- */
  function mines() {
    if ($(".mines")) return; found("mines");
    const S = 9, M = 10, back = document.activeElement;
    const w = el(`<section class="win mines" role="dialog" aria-label="Donglesweeper"><div style="display:flex;gap:8px"><p class="bar" style="flex:1"><svg class="ico" viewBox="0 0 40 40" style="padding:1px">${DONGLE.replace(/<\/?svg[^>]*>/g, "")}</svg><span class="t">Donglesweeper</span></p><div class="ctl"><button type="button" aria-label="Close Donglesweeper" style="border-radius:0 0 6px 6px">${X("M1.500 1.500L9.500 9.500M9.500 1.500L1.500 9.500")}</button></div></div>
      <div class="client"><div class="mtop"><output></output><button type="button" class="btn small">New game</button><label><input type="checkbox"> Flag</label></div><div class="field"></div><p role="status"></p></div></section>`);
    document.body.append(w);
    const field = $(".field", w), left = $("output", w), msg = $("p[role]", w), flagMode = $("input", w);
    let cells, over;
    const near = (i) => { const x = i % S, y = Math.floor(i / S), r = []; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < S && y + dy >= 0 && y + dy < S) r.push(i + dx + dy * S); return r; };
    const label = (c, i) => c.b.setAttribute("aria-label", `Row ${Math.floor(i / S) + 1}, column ${i % S + 1}: ${c.open ? (c.mine ? "dongle" : c.n || "empty") : c.flag ? "flagged" : "covered"}`);
    const count = () => (left.textContent = `${M - cells.filter((c) => c.flag).length} left`);
    const flag = (i) => { const c = cells[i]; if (over || c.open) return; c.flag = !c.flag; c.b.innerHTML = c.flag ? `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3V18" stroke="#23323d" stroke-width="2"/><path d="M7 3L16 7L7 11Z" fill="#e0340c"/></svg>` : ""; label(c, i); count(); };
    const show = (c, i) => { c.open = true; c.b.classList.add("open"); c.b.innerHTML = c.mine ? DONGLE : c.n || ""; if (!c.mine && c.n) c.b.dataset.n = c.n; label(c, i); };
    function open(i) {
      if (over || cells[i].flag || cells[i].open) return;
      if (!cells.some((c) => c.mine)) {        // the first square and its neighbours are always safe
        const safe = new Set([i, ...near(i)]); let k = M;
        while (k) { const r = Math.floor(Math.random() * S * S); if (!safe.has(r) && !cells[r].mine) { cells[r].mine = true; k--; } }
        cells.forEach((c, j) => (c.n = near(j).filter((q) => cells[q].mine).length));
      }
      if (cells[i].mine) { over = true; cells.forEach((c, j) => c.mine && show(c, j)); cells[i].b.classList.add("hit"); msg.textContent = "You stepped on a dongle. That's nine dollars."; return sfx([52, 48, 43], .16, .12); }
      const todo = [i]; while (todo.length) { const j = todo.pop(), c = cells[j]; if (c.open || c.flag) continue; show(c, j); if (!c.n) todo.push(...near(j)); }
      sfx([80], .05);
      if (cells.every((c) => c.open || c.mine)) { over = true; msg.textContent = "Drawer cleared. You are ready for a real DAC."; sfx([72, 76, 79, 84, 88], .1, .08); }
    }
    function reset() {
      over = false; field.innerHTML = ""; msg.textContent = "Right-click, press F or tick Flag to mark a dongle.";
      cells = Array.from({ length: S * S }, (_, i) => {
        const b = document.createElement("button"); b.type = "button"; field.append(b); const c = { b, mine: false, open: false, flag: false, n: 0 };
        b.addEventListener("click", () => (flagMode.checked ? flag(i) : open(i)));
        b.addEventListener("contextmenu", (e) => { e.preventDefault(); flag(i); });
        b.addEventListener("keydown", (e) => { const d = { ArrowLeft: i % S ? -1 : 0, ArrowRight: i % S < S - 1 ? 1 : 0, ArrowUp: -S, ArrowDown: S }[e.key]; if (d != null) { e.preventDefault(); cells[i + d]?.b.focus(); } if (e.key.toLowerCase() === "f") flag(i); });
        label(c, i); return c;
      }); count();
    }
    const close = () => { w.remove(); removeEventListener("keydown", esc); back?.focus?.({ preventScroll: true }); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", esc); $(".ctl button", w).addEventListener("click", close); $(".mtop .btn", w).addEventListener("click", reset);
    reset(); cells[40].b.focus({ preventScroll: true });
  }

  /* ---------- 4. Jack, a helpful jack plug ---------- */
  function jack() {
    if ($(".jack")) return; found("jack");
    const TIPS = ["It looks like you're trying to buy a dongle. Would you like help getting over it?", "Tip: a cable sounds better if you tell people what it cost.", "Did you know? Every hi-fi forum thread ends in either a blind test or a divorce.", "It looks like you're designing a circuit board. Have you tried adding one more revision?",
      "Psst. Somebody hid a mode behind the name on the door. Type it.", "Psst. The start menu can search for a certain game from 1990.", "Psst. Up, up, down, down. You know the rest.", "Psst. I dare you to close every window on this page."];
    const j = el(`<aside class="jack" aria-label="Jack, your assistant"><div class="say2"><p role="status"></p><div class="btns"><button type="button" class="btn small">Next tip</button><button type="button" class="btn line small">Go away</button></div></div>
      <svg viewBox="0 0 90 170" aria-hidden="true"><defs><linearGradient id="jm"><stop offset="0" stop-color="#8a7431"/><stop offset=".3" stop-color="#fff6c9"/><stop offset=".55" stop-color="#e6c052"/><stop offset="1" stop-color="#7a5f16"/></linearGradient><linearGradient id="jb"><stop offset="0" stop-color="#0a3f86"/><stop offset=".3" stop-color="#8fe2ff"/><stop offset=".6" stop-color="#1487d8"/><stop offset="1" stop-color="#062c62"/></linearGradient></defs>
      <path d="M45 4C54 8 55 18 51 24H54V62H36V24H39C35 18 36 8 45 4Z" fill="url(#jm)" stroke="#5c4710"/><path d="M36 34H54M36 46H54" stroke="#222" stroke-width="4"/><rect x="26" y="60" width="38" height="12" rx="3" fill="url(#jm)" stroke="#5c4710"/><path d="M20 72H70V130C70 146 58 150 53 152H37C32 150 20 146 20 130Z" fill="url(#jb)" stroke="#04224a"/><path d="M45 152C45 170 70 158 84 168" fill="none" stroke="#222b33" stroke-width="7" stroke-linecap="round"/>
      <g class="blink"><circle cx="35" cy="94" r="10" fill="#fff"/><circle cx="56" cy="94" r="10" fill="#fff"/><circle cx="37" cy="95" r="5" fill="#0a1a2a"/><circle cx="54" cy="95" r="5" fill="#0a1a2a"/></g><path d="M26 80L40 77M65 80L51 77" stroke="#04224a" stroke-width="3" stroke-linecap="round"/><path d="M34 114Q45 124 57 114" fill="none" stroke="#04224a" stroke-width="3" stroke-linecap="round"/></svg></aside>`);
    document.body.append(j); const p = $("p", j), [next, bye] = $$("button", j); let i = 0;
    const tip = () => { p.textContent = TIPS[i++ % TIPS.length]; sfx([79, 83], .06, .06); }; tip();
    next.addEventListener("click", tip);
    bye.addEventListener("click", () => { p.textContent = "Fine. I'll be in the drawer with the dongles."; $(".btns", j).remove(); setTimeout(() => j.remove(), 2200); });
  }

  /* ---------- 5. close every window ---------- */
  function stop() {
    const b = el(`<button type="button" class="bsod"><span>A problem has been detected and paranoia audio has been shut down to prevent damage to your taste.

DONGLE_NOT_LESS_OR_EQUAL

If this is the first time you've seen this screen, stop closing things. If it appears again, follow these steps:

Check that every window you closed was one you actually wanted closed. It wasn't. Remove any newly installed headphone adapters.

Technical information:

*** STOP: 0x00000009 (0x00000384, 0x00004096, 0x00000080, 0x00000005)

Beginning dump of physical dongles
Dump complete.

Press any key to put everything back.</span></button>`);
    document.body.append(b); b.focus(); sfx([40, 40], .2, .2);
    const back = (e) => { e.preventDefault(); e.stopPropagation(); removeEventListener("keydown", back, true); b.remove(); $(".toast")?.remove(); $$("main .win[hidden]").forEach((w) => { w.hidden = false; w.classList.remove("pre"); }); scrollTo(0, 0); found("stop"); };
    b.addEventListener("click", back); setTimeout(() => b.isConnected && addEventListener("keydown", back, true), 400);
  }
  addEventListener("pa:closed", () => { if (!$("main .win:not([hidden])")) setTimeout(stop, 500); });

  /* ---------- ways in ---------- */
  const WORDS = { paranoia, minesweeper: mines, help: jack, dongle: rain };
  const KONAMI = "ArrowUp ArrowUp ArrowDown ArrowDown ArrowLeft ArrowRight ArrowLeft ArrowRight b a".split(" ");
  let typed = "", at = 0;
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input:not([type=range]),textarea,.mines")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    at = k === KONAMI[at] ? at + 1 : k === KONAMI[0] ? (at === 2 ? 2 : 1) : 0; if (at === KONAMI.length) { at = 0; rain(); }
    if (e.key === "Escape" && PA.paranoid) return paranoia();
    if (k.length !== 1) return;
    typed = (typed + k).slice(-16);
    for (const w in WORDS) if (typed.endsWith(w)) { typed = ""; WORDS[w](); break; }
  });
  // the start menu search knows the same words, which also makes them work on phones
  const start = $(".start"), box = $("input", start), none = el(`<p class="none" hidden>No results. It's 2007, try Minesweeper.</p>`);
  box.before(none);
  box.addEventListener("input", () => {
    const q = box.value.trim().toLowerCase();
    none.hidden = !q || $$("a", start).some((a) => a.style.display !== "none");
    if (!Object.hasOwn(WORDS, q)) return;
    box.value = ""; box.dispatchEvent(new Event("input")); $(".taskbar .orb").click(); WORDS[q]();
  });
  // and five quick taps: the logo for paranoia, the sticker for weather
  [[".logo", paranoia], [".sticker", rain]].forEach(([s, fn]) => { let n = 0, t = 0; $(s)?.addEventListener("click", (e) => { n = e.timeStamp - t < 600 ? n + 1 : 1; t = e.timeStamp; if (n === 5) { n = 0; fn(); } }); });

  console.log("%c paranoia audio %c Five secrets on this site. One is the name on the door.", "background:linear-gradient(#8fe2ff,#0a72c9);color:#fff;border-radius:9px;padding:3px 8px;font-weight:bold", "color:#0a72c9");
})();
