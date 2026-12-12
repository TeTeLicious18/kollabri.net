(function () {
  "use strict";

  const carousel = document.querySelector("[data-home-showcase]");
  if (!carousel) return;
  const slides = [...carousel.querySelectorAll("[data-slide]")];
  const pickers = [...carousel.querySelectorAll("[data-pick]")];
  const stage = carousel.querySelector("[data-slideshow-stage]");
  const rotation = carousel.querySelector("[data-rotation]");
  const count = carousel.querySelector("[data-count]");
  const progress = carousel.querySelector("[data-carousel-progress] span");
  const status = carousel.querySelector("[data-carousel-status]");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const interval = 6400;
  let index = 0;
  let playing = !reducedMotion.matches;
  let inView = false;
  let timer;
  let animation;
  let touchStart;
  let pointerRotation;

  function schedule() {
    window.clearTimeout(timer);
    animation?.cancel();
    rotation.dataset.playing = String(playing);
    rotation.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    if (!playing || !inView || document.hidden || carousel.matches(":hover")) return;
    if (!reducedMotion.matches) {
      animation = progress.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], interval);
    }
    timer = window.setTimeout(() => select(index + 1), interval);
  }

  function select(next, manual = false) {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.toggleAttribute("data-active", active);
      slide.inert = !active;
      if (active) slide.removeAttribute("aria-hidden");
      else slide.setAttribute("aria-hidden", "true");
      if (active) pickers[i].setAttribute("aria-current", "true");
      else pickers[i].removeAttribute("aria-current");
    });
    count.textContent = `${index + 1} / ${slides.length}`;
    if (manual) {
      playing = false;
      status.textContent = slides[index].getAttribute("aria-label");
    }
    schedule();
  }

  carousel.querySelector("[data-prev]").addEventListener("click", () => select(index - 1, true));
  carousel.querySelector("[data-next]").addEventListener("click", () => select(index + 1, true));
  pickers.forEach((picker, i) => picker.addEventListener("click", () => select(i, true)));

  // Pointer focus can pause rotation before the same gesture clicks the pause button.
  rotation.addEventListener("pointerdown", () => { pointerRotation = playing; });
  rotation.addEventListener("pointercancel", () => { pointerRotation = undefined; });
  rotation.addEventListener("click", (event) => {
    playing = !(event.detail > 0 ? pointerRotation ?? playing : playing);
    pointerRotation = undefined;
    schedule();
  });
  carousel.addEventListener("focusin", (event) => {
    if (carousel.contains(event.relatedTarget)) return;
    playing = false;
    schedule();
  });
  carousel.addEventListener("pointerenter", schedule);
  carousel.addEventListener("pointerleave", schedule);
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", (event) => {
    if (event.matches) playing = false;
    schedule();
  });

  carousel.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    if (!horizontal && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = horizontal ? index + (event.key === "ArrowRight" ? 1 : -1)
      : event.key === "Home" ? 0 : slides.length - 1;
    select(next, true);
    if (pickers.includes(event.target)) pickers[index].focus();
  });

  stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch" && event.isPrimary) touchStart = { x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointercancel", () => { touchStart = undefined; });
  stage.addEventListener("pointerup", (event) => {
    if (!touchStart || event.pointerType !== "touch" || !event.isPrimary) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.4) select(index + (dx < 0 ? 1 : -1), true);
  });

  slides.forEach((slide) => { slide.hidden = false; });
  carousel.querySelectorAll("[data-carousel-controls], [data-slide-pickers], [data-carousel-progress]")
    .forEach((control) => { control.hidden = false; });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      schedule();
    }, { threshold: .35 }).observe(carousel);
  } else {
    inView = true;
  }
  schedule();
})();
