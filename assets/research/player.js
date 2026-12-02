// The two animations share playback, scrubbing and reduced-motion behaviour.
function createResearchPlayer(figure, seconds, draw) {
  const controls = figure.querySelector(".research-controls");
  const button = controls.querySelector(".play");
  const slider = controls.querySelector('input[type="range"]');
  const status = controls.querySelector(".frame-status");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let phase = 0;
  let playing = !reduced.matches;
  let visible = true;
  let lastTime = null;
  let frame = null;

  function paint() {
    const description = draw(phase);
    slider.value = Math.round(1000 * phase);
    if (status.textContent !== description) {
      status.textContent = description;
      slider.setAttribute("aria-valuetext", description);
    }
  }

  function canAnimate() {
    return playing && visible && !document.hidden;
  }

  function tick(now) {
    frame = null;
    if (!canAnimate()) return;
    if (lastTime !== null) phase = (phase + (now - lastTime) / (seconds * 1000)) % 1;
    lastTime = now;
    paint();
    frame = requestAnimationFrame(tick);
  }

  function updatePlayback() {
    const label = playing ? "Pause" : "Play";
    if (button.textContent !== label) button.textContent = label;
    if (canAnimate()) {
      if (frame === null) frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
      frame = null;
      lastTime = null;
    }
  }

  function seek(value) {
    phase = Math.max(0, Math.min(1, value));
    playing = false;
    updatePlayback();
    paint();
  }

  slider.addEventListener("input", () => seek(slider.valueAsNumber / 1000));
  button.addEventListener("click", () => {
    playing = !playing;
    updatePlayback();
  });
  document.addEventListener("visibilitychange", updatePlayback);
  window.addEventListener("resize", paint);
  const onMotionChange = () => {
    if (reduced.matches) {
      playing = false;
      updatePlayback();
    }
  };
  if (reduced.addEventListener) reduced.addEventListener("change", onMotionChange);
  else reduced.addListener(onMotionChange);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(figure);
  }
  controls.hidden = false;
  paint();
  updatePlayback();
  return seek;
}
