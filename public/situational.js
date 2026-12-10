(() => {
  let map,
    marker,
    seq = 0;
  const $ = (id) => document.getElementById(id);
  const region = $("region");
  const weatherCache = new Map();

  function locationPopup() {
    const label = document.createElement("span");
    label.textContent = region.selectedOptions[0].textContent;
    return label;
  }

  async function weather() {
    const id = ++seq;
    const location = region.value;
    const [lat, lon] = location.split(",").map(Number);
    const panel = $("weather");

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    ) {
      panel.textContent = "Invalid location.";
      return;
    }

    function show(lines) {
      panel.replaceChildren();
      for (const text of lines) {
        const p = document.createElement("p");
        p.textContent = text;
        panel.append(p);
      }
    }

    try {
      if (window.L) {
        if (!map) {
          map = L.map("geoMap").setView([lat, lon], 12);
          L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap contributors",
          }).addTo(map);
          marker = L.marker([lat, lon], {
            draggable: true,
          }).addTo(map);

          map.on("click", (event) => {
            selectLocation(
              event.latlng.lat,
              event.latlng.lng,
              "Map selected location",
            );
          });

          marker.on("dragend", () => {
            const point = marker.getLatLng();
            selectLocation(point.lat, point.lng, "Marker selected location");
          });
        }
        map.setView([lat, lon], map.getZoom());
        marker.setLatLng([lat, lon]).bindPopup(locationPopup());
      }
    } catch (error) {
      console.warn("Map unavailable", error);
    }

    panel.textContent = "Fetching latest weather...";

    try {
      const params = new URLSearchParams({
        latitude: lat,
        longitude: lon,
        current: "temperature_2m,precipitation,wind_speed_10m,weather_code",
        hourly: "precipitation_probability,wind_speed_10m",
        forecast_hours: 24,
        timezone: "auto",
        timeformat: "unixtime",
      });

      const response = await fetch(
        "https://api.open-meteo.com/v1/forecast?" + params,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        },
      );

      if (!response.ok) {
        throw new Error("Weather API error");
      }

      const data = await response.json();
      const c = data.current;

      if (
        !c ||
        ![
          c.temperature_2m,
          c.precipitation,
          c.wind_speed_10m,
          c.weather_code,
          c.time,
        ].every(Number.isFinite)
      ) {
        throw new Error("Invalid weather response");
      }

      if (id !== seq) return;

      const fetched = new Date();
      const validTime = new Date(c.time * 1000);
      const age = (fetched.getTime() - validTime.getTime()) / 60000;

      const format = (date) =>
        date.toLocaleString("en-IN", {
          timeZone: data.timezone || "UTC",
        });

      const elevated =
        c.wind_speed_10m >= 40 || c.precipitation >= 5 || c.weather_code >= 95;

      function forecastValues(values) {
        return Array.isArray(values)
          ? values.slice(0, 24).filter(Number.isFinite)
          : [];
      }
      const rain = forecastValues(data.hourly?.precipitation_probability);
      const wind = forecastValues(data.hourly?.wind_speed_10m);

      const lines = [
        "Source: Open-Meteo weather model",
        age > 60 || age < -20
          ? "WARNING: Weather timestamp outside freshness window"
          : "Latest response received",
        `Temperature: ${c.temperature_2m} °C`,
        `Precipitation: ${c.precipitation} mm`,
        `Wind: ${c.wind_speed_10m} km/h`,
        elevated
          ? "Elevated weather signal"
          : "No elevated signal from selected thresholds",
        `24h maximum rain probability: ${rain.length ? Math.max(...rain) + "%" : "Unavailable"}`,
        `24h maximum wind: ${wind.length ? Math.max(...wind) + " km/h" : "Unavailable"}`,
        `Weather valid time: ${format(validTime)}`,
        `Last fetched: ${format(fetched)}`,
        `Timezone: ${data.timezone || "UTC"}`,
        "Auto refresh: Every 5 minutes",
        "Model-based data, not an official disaster alert.",
      ];

      weatherCache.delete(location);
      weatherCache.set(location, lines);
      if (weatherCache.size > 30)
        weatherCache.delete(weatherCache.keys().next().value);
      show(lines);
    } catch (error) {
      if (id !== seq) return;

      const previous = weatherCache.get(location);

      show(
        previous
          ? [
              "STALE DATA: Refresh failed. Last successful response:",
              ...previous,
            ]
          : ["Weather unavailable. Check internet and retry."],
      );
    }
  }

  setInterval(() => {
    if (!document.hidden) weather();
  }, 300000);
  let searchSequence = 0;
  let selectionSequence = 0;

  function selectLocation(lat, lon, name) {
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180
    )
      return;

    selectionSequence++;
    searchSequence++;

    lat = Number(lat.toFixed(5));
    lon = Number(lon.toFixed(5));

    const option = document.createElement("option");
    option.value = `${lat},${lon}`;
    option.textContent = name;

    region.replaceChildren(option);

    $("locationStatus").textContent = `Selected: ${name} | ${lat}, ${lon}`;

    $("locationSearch").value = name;
    $("searchResults").replaceChildren();

    weather();
  }

  async function searchPlaces() {
    const query = $("locationSearch").value.trim();
    const results = $("searchResults");
    const status = $("locationStatus");
    const id = ++searchSequence;

    results.replaceChildren();

    if (query.length < 2) {
      status.textContent = "Enter at least two characters.";
      return;
    }

    status.textContent = "Searching locations...";

    try {
      const params = new URLSearchParams({
        q: query,
        countrycodes: "in",
        limit: 6,
        "accept-language": "en",
        format: "json",
      });

      const response = await fetch(
        "https://nominatim.openstreetmap.org/search?" + params,
        { signal: AbortSignal.timeout(12000) },
      );

      if (!response.ok) {
        throw new Error("Search unavailable");
      }

      const data = await response.json();

      if (id !== searchSequence) return;

      if (!Array.isArray(data) || !data.length) {
        status.textContent =
          "No locations found. Try another name or select on the map.";
        return;
      }

      status.textContent = "Choose a matching location:";

      for (const place of data.slice(0, 6)) {
        if (!place || typeof place.display_name !== "string") continue;
        const name = [place.display_name, place.admin1, place.country]
          .filter((part) => typeof part === "string" && part.length)
          .join(", ")
          .slice(0, 300);

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = name;
        button.style.textAlign = "left";

        button.onclick = () => {
          selectLocation(Number(place.lat), Number(place.lon), name);
          $("locationSearch").focus();
        };

        results.append(button);
      }
    } catch (error) {
      if (id === searchSequence) {
        status.textContent = "Location search unavailable. Please retry.";
      }
    }
  }

  $("searchLocation").onclick = searchPlaces;

  $("locationSearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchPlaces();
    }
  });

  $("gpsLocation").onclick = () => {
    const status = $("locationStatus");

    if (!navigator.geolocation) {
      status.textContent = "GPS unavailable in this browser.";
      return;
    }

    const id = ++selectionSequence;
    searchSequence++;
    $("searchResults").replaceChildren();

    status.textContent = "Requesting your current location...";

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (id !== selectionSequence) return;

        selectLocation(
          position.coords.latitude,
          position.coords.longitude,
          "Current location",
        );
      },
      (error) => {
        if (id !== selectionSequence) return;

        status.textContent =
          error.code === 1
            ? "Location permission denied. Use search or map selection."
            : "Unable to detect location. Please retry.";
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };
  region.onchange = weather;
  $("weatherRefresh").onclick = weather;
  function analytics() {
    const { state, plan } = Mission.snapshot();
    const el = $("analytics");
    el.replaceChildren();
    for (const item of ["water", "food", "medicine"]) {
      const demand = state.requests
          .filter((r) => r.item === item && r.status !== "Delivered")
          .reduce((n, r) => n + r.qty, 0),
        planned = plan.orders
          .filter((o) => o.item === item)
          .reduce((n, o) => n + o.qty, 0);
      const label = document.createElement("div");
      label.textContent = `${item}: ${planned} / ${demand} units planned`;
      const bar = document.createElement("div");
      bar.className = "bar";
      const fill = document.createElement("span");
      fill.style.width = (demand ? (100 * planned) / demand : 0) + "%";
      bar.append(fill);
      el.append(label, bar);
    }
  }
  Mission.subscribe(analytics);
  analytics();
  weather();
  $("report").onclick = () => {
    const { state, plan } = Mission.snapshot();
    const report = {
      generatedAt: new Date().toISOString(),
      scenario: "Synthetic simulation; not real dispatch",
      delivered: state.delivered,
      plan,
      requests: state.requests,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "rescuegrid-mission.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})();
