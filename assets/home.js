(() => {
  const figure = document.querySelector(".home-plate");
  if (!figure) return;
  const canvas = figure.querySelector(".spherical-curve");
  const ctx = canvas.getContext("2d");
  const controls = figure.querySelector(".curve-controls");
  const play = controls.querySelector(".play-curve");
  const slider = controls.querySelector("input");
  const readout = controls.querySelector(".parameter-value");
  const curveDetails = figure.querySelector(".curve-details");
  const curveMoments = curveDetails.querySelectorAll("output");
  const choices = figure.querySelector(".curve-choices");
  const geometryView = figure.querySelector(".geometry-view");
  let geometryViewer;
  let geometryLoading;
  const showDesign = controls.querySelector(".show-design");
  const poster = figure.querySelector(".sphere-poster");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Equation (15) and Example 3.3 in Ehler & Gröchenig. At each design
  // value the normalized arc-length mean of z² equals 1/3.
  const families = {
    2: {design: 0.7777999002629707, title: "Tennis-ball curve", poster: "sphere.png?v=vienna"},
    3: {design: 0.7660487581673754, title: "Spherical curve", poster: "sphere-k3.png?v=vienna"}
  };
  const tau = 2 * Math.PI;
  let degree, design, harmonics, stops;
  let parameter, origin;
  let stop = 0;
  let elapsed = 0;
  let playing = !reducedMotion.matches;
  let onScreen = true;
  let frame;
  let lastTime;

  // Fixed orthographic view. Depth determines which part of the seam is dashed.
  const azimuth = 0.42, elevation = 0.31, tilt = 0.16;
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth);
  const ce = Math.cos(elevation), se = Math.sin(elevation);
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  function project(x, y, z) {
    const horizontal = -sa * x + ca * y;
    const radial = ca * x + sa * y;
    const vertical = ce * z - se * radial;
    return {
      x: 160 + 146 * (ct * horizontal + st * vertical),
      y: 160 + 146 * (st * horizontal - ct * vertical),
      depth: ce * radial + se * z
    };
  }

  function splitAtHorizon(points) {
    const front = new Path2D(), back = new Path2D();
    let previous = points[0];
    let path = previous.depth >= 0 ? front : back;
    path.moveTo(previous.x, previous.y);
    for (let i = 1; i < points.length; i++) {
      const point = points[i];
      const next = point.depth >= 0 ? front : back;
      if (next !== path) {
        const t = previous.depth / (previous.depth - point.depth);
        const x = previous.x + t * (point.x - previous.x);
        const y = previous.y + t * (point.y - previous.y);
        path.lineTo(x, y);
        next.moveTo(x, y);
        path = next;
      }
      path.lineTo(point.x, point.y);
      previous = point;
    }
    return {front, back};
  }

  const globe = document.createElement("canvas");
  globe.width = canvas.width;
  globe.height = canvas.height;
  function drawGlobe() {
    const g = globe.getContext("2d");
    g.scale(globe.width / 320, globe.height / 320);
    const light = g.createRadialGradient(109, 93, 2, 152, 155, 157);
    light.addColorStop(0, "#ffffff");
    light.addColorStop(0.72, "#dbeef7");
    light.addColorStop(1, "#b8d7e9");
    g.beginPath();
    g.arc(160, 160, 146, 0, tau);
    g.fillStyle = light;
    g.fill();
    g.strokeStyle = "#638fab";
    g.lineWidth = 0.8;
    g.stroke();

    function gridLine(pointAt) {
      const points = Array.from({length: 129}, (_, i) => pointAt(i / 128));
      const {front, back} = splitAtHorizon(points);
      g.lineWidth = 0.55;
      g.strokeStyle = "#bdd3df";
      g.stroke(back);
      g.lineWidth = 0.75;
      g.strokeStyle = "#7099b3";
      g.stroke(front);
    }
    function spherical(lon, lat) {
      return project(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat));
    }
    for (let i = 0; i < 16; i++) gridLine(t => spherical(tau * i / 16, Math.PI * (t - 0.5)));
    for (let i = -3; i <= 3; i++) gridLine(t => spherical(tau * t, i * Math.PI / 8));
  }

  function sampleHarmonics(k) {
    const n = 2 * k - 1;
    return Array.from({length: 360}, (_, i) => {
      const t = tau * i / 360;
      return [Math.cos(t), Math.sin(t), Math.cos(n * t), Math.sin(n * t), Math.sin(k * t), Math.cos(k * t)];
    });
  }
  function drawCurve(a) {
    parameter = a;
    const b = 1 - a;
    const height = 2 * Math.sqrt(a * b);
    const n = 2 * degree - 1;
    const sums = [0, 0, 0, 0];
    let totalSpeed = 0;
    const points = harmonics.map(([cosT, sinT, cosN, sinN, sinK, cosK]) => {
      const x = a * cosT + b * cosN, y = a * sinT - b * sinN, z = height * sinK;
      // Uniform parameter samples need speed weights to give arc-length averages.
      const speed = Math.hypot(-a * sinT - n * b * sinN, a * cosT - n * b * cosN, degree * height * cosK);
      sums[0] += x * x * speed;
      sums[1] += y * y * speed;
      sums[2] += z * z * speed;
      sums[3] += x * y * z * speed;
      totalSpeed += speed;
      return project(x, y, z);
    });
    points.push(points[0]); // Close the drawing after integrating one period.
    const {front, back} = splitAtHorizon(points);
    ctx.clearRect(0, 0, 320, 320);
    ctx.drawImage(globe, 0, 0, 320, 320);
    ctx.lineWidth = 1.65;
    ctx.strokeStyle = "#c18b72";
    ctx.setLineDash([3, 4]);
    ctx.stroke(back);
    ctx.setLineDash([]);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = "#b44218";
    ctx.stroke(front);

    const value = a.toFixed(4);
    readout.textContent = value;
    slider.value = value;
    figure.dataset.atDesign = String(a === design);
    const means = sums.map(sum => {
      const mean = sum / totalSpeed;
      if (Math.abs(mean) < Number.EPSILON) return "0";
      const rounded = mean.toFixed(4);
      return rounded === "-0.0000" ? "0.0000" : rounded;
    });
    curveMoments.forEach((output, i) => {
      if (output.value !== means[i]) output.value = means[i];
    });
    const valueText = a === design ? `${value}, spherical ${degree}-design` : value;
    slider.setAttribute("aria-valuetext", `${valueText}, arc-length means: x squared ${means[0]}, y squared ${means[1]}, z squared ${means[2]}, x times y times z ${means[3]}. Sphere means: one third for each square and zero for the product.`);
  }

  function animate(time) {
    frame = requestAnimationFrame(animate);
    if (lastTime === undefined) lastTime = time;
    if (time - lastTime < 32) return;
    elapsed += time - lastTime;
    lastTime = time;
    const target = stops[stop];
    const travel = 20000 * Math.abs(target - origin);
    if (elapsed < travel) {
      const blend = (1 - Math.cos(Math.PI * elapsed / travel)) / 2;
      drawCurve(origin + (target - origin) * blend);
    } else {
      if (parameter !== target) drawCurve(target);
      if (elapsed >= travel + (target === design ? 2400 : 200)) {
        origin = target;
        stop = (stop + 1) % stops.length;
        elapsed = 0;
      }
    }
  }
  function updatePlayback() {
    cancelAnimationFrame(frame);
    lastTime = undefined;
    play.textContent = playing ? "Pause" : "Play";
    play.setAttribute("aria-label", playing ? "Pause parameter animation" : "Play parameter animation");
    if (ctx && geometryView.inert && playing && onScreen && !document.hidden) frame = requestAnimationFrame(animate);
  }
  function startAt(a) {
    origin = a;
    elapsed = 0;
    stop = 0;
    drawCurve(a);
    updatePlayback();
  }

  function selectParameter(a) {
    playing = false;
    startAt(a);
  }

  function chooseFamily(k) {
    if (degree === k) return;
    degree = k;
    const family = families[k];
    design = family.design;
    const rounded = design.toFixed(4);
    canvas.setAttribute("aria-labelledby", `curve-title-${k}`);
    slider.setAttribute("aria-describedby", `design-note-${k}`);
    showDesign.textContent = `Show ${k}-design`;
    if (!ctx) {
      curveMoments[3].value = k === 2 ? "0.0516" : "0";
      poster.src = "assets/" + family.poster;
      poster.alt = `${family.title} at the spherical ${k}-design parameter, approximately ${rounded}. Its far side is dashed.`;
      return;
    }
    const designFraction = (design - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
    controls.style.setProperty("--design-position", (designFraction * 100) + "%");
    harmonics = sampleHarmonics(k);
    stops = [design, 1, design, 0.5];
    startAt(design);
  }

  if (ctx) {
    ctx.scale(canvas.width / 320, canvas.height / 320);
    ctx.lineJoin = ctx.lineCap = "round";
    drawGlobe();
    poster.hidden = true;
    canvas.hidden = controls.hidden = false;
    play.addEventListener("click", () => { playing = !playing; updatePlayback(); });
    slider.addEventListener("input", () => {
      selectParameter(slider.valueAsNumber === Number(design.toFixed(4)) ? design : slider.valueAsNumber);
    });
    showDesign.addEventListener("click", () => selectParameter(design));
    reducedMotion.addEventListener("change", () => {
      if (reducedMotion.matches) selectParameter(design);
    });
    document.addEventListener("visibilitychange", updatePlayback);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        updatePlayback();
      }).observe(figure);
    }
  }

  function selectView(button) {
    const geometry = button.dataset.view === "geometry";
    for (const choice of choices.querySelectorAll("button")) {
      choice.setAttribute("aria-pressed", String(choice === button));
    }
    geometryView.inert = !geometry;
    curveDetails.toggleAttribute("inert", geometry);
    figure.querySelector(".curves-heading").inert = geometry;
    figure.querySelector(".geometry-heading").inert = !geometry;
    figure.querySelector(".curve-view").inert = geometry;
    const selected = geometry ? "geometry" : button.dataset.degree;
    for (const caption of figure.querySelectorAll("[data-caption]")) {
      caption.inert = caption.dataset.caption !== selected;
    }
    if (geometry && !geometryLoading) {
      geometryLoading = import("./geometry/viewer.js")
        .then(module => module.createViewer(geometryView))
        .then(viewer => { geometryViewer = viewer; viewer.setVisible(!geometryView.inert); })
        .catch(() => {
          geometryView.querySelector(".geometry-status").textContent =
            "The 3D view could not be loaded.";
        });
    }
    geometryViewer?.setVisible(geometry);
    if (!geometry) chooseFamily(Number(button.dataset.degree));
    updatePlayback();
  }
  for (const button of choices.querySelectorAll("button")) {
    button.addEventListener("click", () => selectView(button));
  }
  const initialView = location.hash === "#geometry" ? "[data-view=geometry]"
    : location.hash === "#design-3" ? "#design-3" : "[data-degree='2']";
  selectView(choices.querySelector(initialView));
  choices.hidden = false;
})();
