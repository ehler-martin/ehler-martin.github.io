(() => {
  const figure = document.getElementById("retinal-fluid");
  const controls = figure.querySelector(".research-controls");
  const button = controls.querySelector(".toggle-outline");
  const outlined = figure.querySelector(".annotated");
  const raw = figure.querySelector(".raw");

  function enableComparison() {
    if (raw.naturalWidth && outlined.naturalWidth) controls.hidden = false;
  }
  outlined.addEventListener("load", enableComparison);
  raw.addEventListener("load", enableComparison);
  enableComparison();

  button.addEventListener("click", () => {
    const showOutline = outlined.hidden;
    outlined.hidden = !showOutline;
    raw.hidden = showOutline;
    button.textContent = showOutline ? "Hide outline" : "Show outline";
  });
})();
