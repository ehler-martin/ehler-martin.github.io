(() => {
  "use strict";

  const stages = [...document.querySelectorAll(".lab-stage")];
  const succeeded = stages.map(() => false);
  const $ = id => document.getElementById(id);

  // These are real Julia programs sent to the site's existing Binder kernel.
  // Parameters are inserted only from fixed options or numeric range inputs.
  function source(index) {
    switch (index) {
      case 0: return String.raw`using Downloads, Statistics, LinearAlgebra, Plots
weather_url = "https://dataset.api.hub.geosphere.at/v1/station/historical/klima-v2-1h?parameters=tl,tl_flag&station_ids=105,106,107,4115,5802,5925,5935,5972&start=2025-07-14T06:00&end=2025-07-14T18:00&output_format=csv"
weather_csv = try
    read(Downloads.download(weather_url), String)
catch
    # Same dated data if the source API is temporarily unavailable.
    read(Downloads.download("https://ehler-martin.github.io/data/weather-2025-07-14.csv"), String)
end
weather_lines = split(chomp(weather_csv), '\n')
weather_rows = [(hour=parse(Int, r[1][12:13]), id=r[2], temp=parse(Float64,r[3]), quality=parse(Int,r[4]))
    for line in weather_lines[2:end] for r in (split(line, ','),)]
@assert length(weather_rows) == 104 && all(row -> row.quality == 10, weather_rows)
(measurements=length(weather_rows), stations=length(unique(row.id for row in weather_rows)), unit="°C")`;
      case 1: return String.raw`weather_hours = collect(6:18)
weather_values = [only(row.temp for row in weather_rows
    if row.id == "5925" && row.hour == hour) for hour in weather_hours]
plot(weather_hours, weather_values; marker=:circle, linewidth=2,
    xlabel="Hour (UTC)", ylabel="Air temperature (°C)",
    title="Wien Innere Stadt · 14 July 2025", label="measured")`;
      case 2: return String.raw`weather_t = collect(0.0:12.0)
weather_X = hcat(ones(13), weather_t, weather_t .^ 2)
weather_beta = weather_X \ weather_values
weather_fit = weather_X * weather_beta
weather_rms = sqrt(sum(abs2, weather_values - weather_fit) / 13)
weather_figure = plot(weather_hours, weather_values; marker=:circle,
    xlabel="Hour (UTC)", ylabel="Temperature (°C)", label="measured")
plot!(weather_figure, weather_hours, weather_fit;
    linewidth=2, linestyle=:dash, label="least squares")
display(weather_figure)
(coefficients=round.(weather_beta,digits=3), rms_residual=round(weather_rms,digits=2))`;
      case 3: {
        const hidden = $("weather-hidden").value;
        const hour = Number($("weather-hour").value);
        return String.raw`weather_sites = [
    (id="105", name="Hohe Warte", lon=16.35639, lat=48.24861),
    (id="106", name="Mariabrunn", lon=16.22944, lat=48.20694),
    (id="107", name="Unterlaa", lon=16.41944, lat=48.12500),
    (id="4115", name="Stammersdorf", lon=16.40556, lat=48.30581),
    (id="5802", name="Jubiläumswarte", lon=16.26528, lat=48.22111),
    (id="5925", name="Innere Stadt", lon=16.36694, lat=48.19833),
    (id="5935", name="Donaufeld", lon=16.43139, lat=48.25722),
    (id="5972", name="Groß-Enzersdorf", lon=16.55917, lat=48.19975)]
weather_temp(id,h) = only(r.temp for r in weather_rows if r.id == id && r.hour == h)
weather_x(s) = (s.lon - 16.2) * 74.1  # approximately km, east–west
weather_y(s) = (s.lat - 48.2) * 111.2 # approximately km, north–south
weather_d2(a,b) = (weather_x(a)-weather_x(b))^2 + (weather_y(a)-weather_y(b))^2
weather_hidden = "${hidden}"; weather_hour = ${hour}
weather_target = only(s for s in weather_sites if s.id == weather_hidden)
weather_known = [s for s in weather_sites if s.id != weather_hidden]
weather_known_t = [weather_temp(s.id,weather_hour) for s in weather_known]
weather_w = [1/weather_d2(s,weather_target) for s in weather_known]
weather_idw = sum(weather_w .* weather_known_t) / sum(weather_w)
weather_A = hcat(ones(7), weather_x.(weather_known), weather_y.(weather_known))
weather_plane = dot([1.0,weather_x(weather_target),weather_y(weather_target)],
    weather_A \ weather_known_t)
weather_actual = weather_temp(weather_hidden,weather_hour)
(station=weather_target.name, observed=weather_actual,
 idw=round(weather_idw,digits=2), idw_error=round(weather_idw-weather_actual,digits=2),
 plane=round(weather_plane,digits=2), plane_error=round(weather_plane-weather_actual,digits=2))`;
      }
      case 4: {
        const kappa = Number($("weather-kappa").value);
        const heating = Number($("weather-heating").value);
        const dt = Number($("weather-dt").value);
        return String.raw`weather_kappa = ${kappa}; weather_heating = ${heating}; weather_dt = ${dt}/60
weather_grid = collect(range(minimum(weather_x.(weather_sites)),
    maximum(weather_x.(weather_sites)), length=21))
weather_dx = weather_grid[2] - weather_grid[1]
function weather_interpolate(lon, lat, hour)
    target = (lon=lon,lat=lat)
    weights = [1/weather_d2(s,target) for s in weather_sites]
    sum(weights .* [weather_temp(s.id,hour) for s in weather_sites]) / sum(weights)
end
weather_initial = [weather_interpolate(16.2+x/74.1,48.2,6) for x in weather_grid]
function weather_evolve(initial,kappa,q,dt,dx)
    u = copy(initial); t = 0.0
    while t < 6 - 1e-9
        h = min(dt,6-t); next = copy(u)
        for i in 2:length(u)-1
            next[i] = u[i] + h*(kappa*(u[i+1]-2u[i]+u[i-1])/dx^2+q)
        end
        next[1] = next[2]; next[end] = next[end-1]
        u = next; t += h
    end
    u
end
weather_noon = weather_evolve(weather_initial,weather_kappa,weather_heating,weather_dt,weather_dx)
weather_limit = weather_kappa == 0 ? Inf : weather_dx^2/(2weather_kappa)
weather_plot = plot(weather_grid, weather_initial;
    linestyle=:dash, label="06:00 initial", xlabel="East–west position (km)",
    ylabel="Temperature (°C)", ylims=(10,45))
plot!(weather_plot,weather_grid,weather_noon; linewidth=2,label="12:00 model")
scatter!(weather_plot,weather_x.(weather_sites),
    [weather_temp(s.id,12) for s in weather_sites]; label="12:00 observed")
display(weather_plot)
(stable=weather_dt<=weather_limit,
 max_stable_minutes=round(60weather_limit,digits=1), chosen_minutes=${dt})`;
      }
    }
  }

  function showResult(output, results) {
    output.replaceChildren();
    const hasOutput = results.some(entry => entry.image || (entry.text && !entry.stderr));
    const diagnostics = [];
    for (const entry of results) {
      if (entry.image) {
        const image = document.createElement("img");
        image.alt = "Figure calculated by Julia from the weather observations";
        image.src = entry.image;
        output.append(image);
      } else if (entry.stderr && hasOutput) diagnostics.push(entry.text);
      else {
        output.append(document.createTextNode(entry.text));
        if (entry.display) output.append(document.createTextNode("\n"));
      }
    }
    if (diagnostics.length) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Julia messages";
      details.append(summary, document.createTextNode(diagnostics.join("")));
      output.append(details);
    }
  }

  function invalidateFrom(index) {
    stages.slice(index).forEach((stage, offset) => {
      const i = index + offset;
      succeeded[i] = false;
      stage.querySelector(".cell-result").hidden = true;
      stage.querySelector(".execute").disabled = i > 0 && !succeeded[i-1];
    });
  }

  stages.forEach((stage, index) => {
    const textarea = stage.querySelector(".snippet-source");
    const execute = stage.querySelector(".execute");
    const edit = stage.querySelector(".edit-code");
    const restore = stage.querySelector(".restore");
    const result = stage.querySelector(".cell-result");
    const label = stage.querySelector(".result-label");
    const output = stage.querySelector(".snippet-output");
    textarea.value = source(index);

    edit.addEventListener("click", () => {
      textarea.readOnly = !textarea.readOnly;
      edit.textContent = textarea.readOnly ? "Edit code" : "Lock code";
      if (!textarea.readOnly) textarea.focus();
    });
    textarea.addEventListener("input", () => {
      restore.hidden = textarea.value === source(index);
      invalidateFrom(index);
    });
    restore.addEventListener("click", () => {
      textarea.value = source(index);
      restore.hidden = true;
      invalidateFrom(index);
    });
    execute.addEventListener("click", async () => {
      if (execute.disabled || !textarea.value.trim()) return;
      invalidateFrom(index);
      execute.disabled = true;
      textarea.readOnly = true;
      edit.disabled = true;
      restore.disabled = true;
      edit.textContent = "Edit code";
      execute.textContent = "Running…";
      result.hidden = false;
      result.classList.remove("run-error");
      label.textContent = "Output";
      output.textContent = "Waiting for Julia…";
      try {
        const values = await JuliaSession.execute(textarea.value, false, status => {
          output.textContent = status;
        });
        showResult(output,values);
        succeeded[index] = true;
        if (stages[index+1]) stages[index+1].querySelector(".execute").disabled = false;
      } catch (error) {
        result.classList.add("run-error");
        label.textContent = "Execution error";
        output.textContent = error instanceof TypeError
          ? "Could not reach Binder. Check your connection and retry."
          : error.message;
      } finally {
        execute.disabled = false;
        edit.disabled = false;
        restore.disabled = false;
        execute.textContent = "Execute";
      }
    });
  });

  for (const id of ["weather-hidden","weather-hour","weather-kappa","weather-heating","weather-dt"]) {
    const control = $(id);
    control.addEventListener("input", () => {
      if (id === "weather-kappa") $("value-kappa").textContent = control.value;
      if (id === "weather-heating") $("value-heating").textContent = control.value;
      if (id === "weather-dt") $("value-dt").textContent = control.value;
      const index = id === "weather-hidden" || id === "weather-hour" ? 3 : 4;
      stages[index].querySelector(".snippet-source").value = source(index);
      stages[index].querySelector(".restore").hidden = true;
      invalidateFrom(index);
    });
  }

  JuliaSession.start().catch(() => {});
})();
