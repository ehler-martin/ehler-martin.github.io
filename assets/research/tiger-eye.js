(async () => {
  const figure = document.getElementById("tiger-eye");
  const originals = [...figure.querySelectorAll(".tiger-frame img")];
  const photo = originals[0].src;
  const urls = [photo];
  for (let i = 1; i <= 11; i++) {
    urls.push(new URL("tiger-" + String(i).padStart(2, "0") + ".jpg", photo).href);
  }

  // Preload the published stages before enabling playback or jumping between them.
  try {
    await Promise.all(urls.map(url => new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    })));
  } catch {
    return; // The original photograph and its enlarged detail remain visible.
  }
  const overlays = originals.map(base => {
    const next = new Image();
    next.alt = "";
    next.style.opacity = "0";
    base.after(next);
    return next;
  });
  const sequence = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0];
  const times = [0, 2.7, 3.8, 4.9, 6, 7.1, 8.2, 9.3, 10.4, 11.5, 12.6, 13.7, 16.9];
  const duration = 19;
  let lastStage = -1;
  const seek = createResearchPlayer(figure, duration, phase => {
    const time = phase * duration;
    let stage = 0;
    while (stage + 1 < times.length && time >= times[stage + 1]) stage++;
    const current = sequence[stage];
    const next = sequence[stage + 1] ?? current;
    if (stage !== lastStage) {
      originals.forEach(image => { image.src = urls[current]; });
      overlays.forEach(image => { image.src = urls[next]; });
      lastStage = stage;
    }
    const fade = stage === 0 || current === 11 ? 1.05 : 0.65;
    const t = Math.max(0, Math.min(1, 1 - ((times[stage + 1] ?? duration) - time) / fade));
    const opacity = t * t * (3 - 2 * t);
    overlays.forEach(image => { image.style.opacity = opacity; });
    const shown = opacity > 0.5 ? next : current;
    return shown ? "Curve " + shown + " of 11" : "Original image";
  });
  figure.querySelector(".original").addEventListener("click", () => seek(0));
  figure.querySelector(".finest").addEventListener("click", () => seek(14.2 / duration));
})();
