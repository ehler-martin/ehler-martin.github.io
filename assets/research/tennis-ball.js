(() => {
  const figure = document.getElementById("tennis-ball-curve");
  const movie = figure.querySelector("video");
  const controls = figure.querySelector(".research-controls");
  const button = controls.querySelector("button");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function showPlaybackState() {
    button.textContent = movie.paused ? "Play" : "Pause";
  }

  function play() {
    movie.play().catch(showPlaybackState);
  }

  movie.addEventListener("play", showPlaybackState);
  movie.addEventListener("pause", showPlaybackState);
  button.addEventListener("click", () => {
    if (movie.paused) play();
    else movie.pause();
  });
  function applyMotionPreference() {
    movie.autoplay = !reducedMotion.matches;
    if (reducedMotion.matches) movie.pause();
  }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener("change", applyMotionPreference);
  else reducedMotion.addListener(applyMotionPreference);

  applyMotionPreference();
  movie.controls = false;
  controls.hidden = false;
  if (!reducedMotion.matches) play();
})();
