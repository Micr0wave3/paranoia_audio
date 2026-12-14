// paranoia audio: project carousel and image viewer
(() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- project carousel ---------- */
  const carousel = document.querySelector("[data-carousel]");
  if (carousel) {
    const track = carousel.querySelector(".track");
    const slides = [...track.children];
    const tabs = [...carousel.querySelectorAll(".tabs button")];
    const prev = carousel.querySelector("[data-prev]");
    const next = carousel.querySelector("[data-next]");
    const count = carousel.querySelector(".count");
    let active = -1;
    const pos = (i) => slides[i].offsetLeft - slides[0].offsetLeft;
    const step = () => (slides[1] ? pos(1) : track.clientWidth);

    const go = (i) => {
      i = Math.max(0, Math.min(slides.length - 1, i));
      track.scrollTo({ left: pos(i), behavior: reduceMotion ? "auto" : "smooth" });
    };

    const setActive = (i) => {
      if (i === active) return;
      active = i;
      slides.forEach((s, j) => {
        s.setAttribute("aria-hidden", j === i ? "false" : "true");
        s.querySelectorAll("a").forEach((a) => (a.tabIndex = j === i ? 0 : -1));
      });
      tabs.forEach((t, j) => t.setAttribute("aria-selected", j === i ? "true" : "false"));
      count.textContent = `${i + 1} / ${slides.length}`;
      prev.disabled = i === 0;
      next.disabled = i === slides.length - 1;
    };

    let raf = 0;
    track.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setActive(Math.round(track.scrollLeft / step())));
    }, { passive: true });
    addEventListener("resize", () => track.scrollTo({ left: pos(active) }));

    prev.addEventListener("click", () => go(active - 1));
    next.addEventListener("click", () => go(active + 1));
    tabs.forEach((t, i) => t.addEventListener("click", () => go(i)));
    carousel.addEventListener("keydown", (e) => {
      if (e.target.closest("a")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(active + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(active - 1); }
    });

    setActive(0);
  }

  /* ---------- gallery image viewer ---------- */
  const gallery = document.querySelector("[data-gallery]");
  if (gallery) {
    const dlg = document.createElement("dialog");
    dlg.className = "lightbox";
    dlg.innerHTML = '<button type="button">Close</button><img alt=""><p></p>';
    document.body.appendChild(dlg);
    const img = dlg.querySelector("img"), cap = dlg.querySelector("p");
    dlg.querySelector("button").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target === img) dlg.close(); });
    gallery.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const src = b.querySelector("img");
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      cap.textContent = b.querySelector("span")?.textContent || "";
      dlg.showModal();
    }));
  }
})();
