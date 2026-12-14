// paranoia audio: carousel, hero scope trace, gallery lightbox
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- project carousel ---------- */
  const carousel = document.querySelector("[data-carousel]");
  if (carousel) {
    const track = carousel.querySelector(".track");
    const slides = [...track.querySelectorAll(".slide")];
    const prev = carousel.querySelector("[data-prev]");
    const next = carousel.querySelector("[data-next]");
    const dots = carousel.querySelector(".dots");
    const picker = document.querySelector("[data-picker]");
    const tabs = picker ? [...picker.querySelectorAll("button")] : [];
    let active = -1;

    slides.forEach(() => dots.appendChild(document.createElement("span")));

    const scrollToSlide = (i) => {
      const s = slides[Math.max(0, Math.min(slides.length - 1, i))];
      track.scrollTo({
        left: s.offsetLeft - (track.clientWidth - s.clientWidth) / 2,
        behavior: reduceMotion ? "auto" : "smooth",
      });
    };

    const setActive = (i) => {
      if (i === active) return;
      active = i;
      slides.forEach((s, j) => {
        const on = j === i;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        s.querySelectorAll("a, button").forEach((el) => (el.tabIndex = on ? 0 : -1));
      });
      [...dots.children].forEach((d, j) => d.classList.toggle("on", j === i));
      tabs.forEach((t, j) => t.setAttribute("aria-selected", j === i ? "true" : "false"));
      prev.disabled = i === 0;
      next.disabled = i === slides.length - 1;
    };

    // the slide whose centre is nearest the track's centre is the active one
    const measure = () => {
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0, bestD = Infinity;
      slides.forEach((s, i) => {
        const d = Math.abs(s.offsetLeft + s.clientWidth / 2 - mid);
        if (d < bestD) { bestD = d; best = i; }
      });
      setActive(best);
    };

    let raf = 0;
    track.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    }, { passive: true });
    addEventListener("resize", () => scrollToSlide(active));

    prev.addEventListener("click", () => scrollToSlide(active - 1));
    next.addEventListener("click", () => scrollToSlide(active + 1));
    tabs.forEach((t, i) => t.addEventListener("click", () => scrollToSlide(i)));

    // clicking a dimmed neighbour selects it instead of following its links
    slides.forEach((s, i) => s.addEventListener("click", (e) => {
      if (i !== active) { e.preventDefault(); scrollToSlide(i); }
    }));

    track.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); scrollToSlide(active + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); scrollToSlide(active - 1); }
    });
    if (picker) picker.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const i = Math.max(0, Math.min(tabs.length - 1, active + d));
      tabs[i].focus();
      scrollToSlide(i);
    });

    measure();
    if (active !== 0) setActive(0);
  }

  /* ---------- hero: slow oscilloscope traces ---------- */
  const cv = document.querySelector("[data-scope]");
  if (cv) {
    const ctx = cv.getContext("2d");
    let w = 0, h = 0, dpr = 1;
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const traces = [
      { c: "rgba(245,217,10,.55)", a: .16, f: 1.3, s: .35, y: .62 },
      { c: "rgba(25,227,239,.35)", a: .10, f: 2.7, s: -.22, y: .66 },
      { c: "rgba(236,238,241,.12)", a: .22, f: .7, s: .12, y: .60 },
    ];
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      // graticule
      ctx.strokeStyle = "rgba(255,255,255,.035)";
      ctx.lineWidth = 1;
      const step = 48;
      ctx.beginPath();
      for (let x = (w % step) / 2; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
      for (let y = (h % step) / 2; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
      ctx.stroke();
      for (const tr of traces) {
        ctx.strokeStyle = tr.c;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const u = x / w;
          const env = Math.sin(Math.PI * u) ** 1.5;
          const y = h * tr.y + h * tr.a * env *
            (Math.sin(u * Math.PI * 2 * tr.f * 3 + t * tr.s) * .7 +
             Math.sin(u * Math.PI * 2 * tr.f * 7.1 - t * tr.s * 1.7) * .3);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
    };
    size();
    addEventListener("resize", () => { size(); if (reduceMotion) draw(0); });
    if (reduceMotion) draw(0);
    else {
      let visible = true;
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(cv);
      const loop = (ms) => { if (visible) draw(ms / 1000); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  }

  /* ---------- gallery lightbox ---------- */
  const gallery = document.querySelector("[data-gallery]");
  if (gallery) {
    const dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.innerHTML = '<button type="button" aria-label="Close">×</button><img alt=""><p></p>';
    document.body.appendChild(dlg);
    const img = dlg.querySelector("img"), cap = dlg.querySelector("p");
    dlg.querySelector("button").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    gallery.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const src = b.querySelector("img");
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      cap.textContent = b.querySelector("span")?.textContent || "";
      dlg.showModal();
    }));
  }
})();
