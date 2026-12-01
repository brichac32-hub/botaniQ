(() => {
  const STORAGE_KEY = "botaniq_state_v1";

  const DEFAULT_PLANTS = [
    {
      id: "bazalka",
      name: "Bazalka kuchyňská",
      shortName: "Bazalka",
      location: "Parapet • Kuchyně",
      nodeId: "Node #01",
      topic: "botaniq/kuchyne_bazalka/telemetry",
      rssi: -54,
      moisture: 64,
      minMoisture: 40,
      maxMoisture: 70,
      temp: 22.4,
      humidity: 48,
      light: 1240,
      minLux: 450,
      tank: 78,
      doseMl: 45,
      dailyWateredMl: 45,
      dailyLimitMl: 250,
      autoWater: true,
      autoLed: true,
      ledOn: false,
      ledPwm: 0,
      weather: "☀️ 19 °C • Jasno",
      history: {
        moisture: [68, 66, 63, 60, 56, 52, 48, 44, 65, 65, 64, 64],
        light: [120, 180, 460, 890, 1420, 1680, 1590, 1410, 1320, 1290, 1260, 1240],
        temp: [20.8, 20.6, 21.0, 21.6, 22.4, 23.1, 23.4, 23.2, 22.9, 22.7, 22.5, 22.4]
      },
      logs: [
        { time: "09:15", text: "Automatická zálivka dokončena (45 ml)" },
        { time: "07:40", text: "LED vypnuto – dostatek denního světla" },
        { time: "06:30", text: "Open-Meteo synchronizace: Jasno, 19 °C" }
      ]
    },
    {
      id: "monstera",
      name: "Monstera Deliciosa",
      shortName: "Monstera",
      location: "Obývací pokoj • Stojan",
      nodeId: "Node #02",
      topic: "botaniq/obyvak_monstera/telemetry",
      rssi: -61,
      moisture: 52,
      minMoisture: 38,
      maxMoisture: 65,
      temp: 21.8,
      humidity: 54,
      light: 620,
      minLux: 350,
      tank: 64,
      doseMl: 75,
      dailyWateredMl: 0,
      dailyLimitMl: 300,
      autoWater: true,
      autoLed: true,
      ledOn: false,
      ledPwm: 0,
      weather: "⛅ 18 °C • Polojasno",
      history: {
        moisture: [62, 61, 59, 58, 57, 56, 55, 55, 54, 53, 53, 52],
        light: [90, 140, 310, 520, 740, 820, 780, 710, 680, 650, 630, 620],
        temp: [21.1, 21.0, 21.2, 21.5, 22.0, 22.2, 22.3, 22.1, 22.0, 21.9, 21.9, 21.8]
      },
      logs: [
        { time: "Včera", text: "Automatická zálivka dokončena (75 ml)" },
        { time: "08:00", text: "Denní diagnostika ESP32 bez chyb" }
      ]
    },
    {
      id: "rozmaryn",
      name: "Rozmarýn lékařský",
      shortName: "Rozmarýn",
      location: "Parapet • Pracovna",
      nodeId: "Node #03",
      topic: "botaniq/pracovna_rozmaryn/telemetry",
      rssi: -58,
      moisture: 36,
      minMoisture: 30,
      maxMoisture: 50,
      temp: 22.1,
      humidity: 44,
      light: 1580,
      minLux: 600,
      tank: 91,
      doseMl: 30,
      dailyWateredMl: 0,
      dailyLimitMl: 150,
      autoWater: true,
      autoLed: false,
      ledOn: false,
      ledPwm: 0,
      weather: "☀️ 19 °C • Jasno",
      history: {
        moisture: [44, 43, 42, 41, 40, 39, 39, 38, 38, 37, 37, 36],
        light: [180, 310, 690, 1120, 1650, 1890, 1840, 1760, 1690, 1640, 1610, 1580],
        temp: [20.9, 21.0, 21.4, 21.8, 22.3, 22.6, 22.7, 22.5, 22.4, 22.3, 22.2, 22.1]
      },
      logs: [
        { time: "08:12", text: "Nádržka doplněna na 91 %" },
        { time: "07:00", text: "Bylinný suchomilný profil aktivní" }
      ]
    }
  ];

  let state = loadState();
  let activeChartMetric = "moisture";
  let liveSimulation = true;
  let pumpRunning = false;
  let demoTimers = [];

  const $ = (id) => document.getElementById(id);

  function cloneDefaults() {
    return {
      selectedId: "bazalka",
      plants: JSON.parse(JSON.stringify(DEFAULT_PLANTS))
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.plants) && parsed.plants.length > 0) {
          return parsed;
        }
      }
    } catch (_) {
      // fallback to default state
    }
    return cloneDefaults();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // ignore storage quota errors
    }
  }

  function getPlant() {
    return state.plants.find((p) => p.id === state.selectedId) || state.plants[0];
  }

  function nowTime() {
    const d = new Date();
    return d.toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
  }

  function addLog(plant, text) {
    plant.logs.unshift({ time: nowTime(), text });
    if (plant.logs.length > 10) plant.logs.pop();
  }

  function showToast(message, type = "ok") {
    const container = $("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-dot"></span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-8px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function setRing(el, radius, ratio, levelClass = "") {
    const clamped = Math.max(0.03, Math.min(1, ratio));
    const circumference = 2 * Math.PI * radius;
    el.style.strokeDasharray = `${circumference}`;
    el.style.strokeDashoffset = `${circumference * (1 - clamped)}`;
    el.classList.remove("warn", "danger");
    if (levelClass) el.classList.add(levelClass);
  }

  function getPlantStatus(plant) {
    if (plant.tank < 12) return { cls: "danger", label: "Prázdná nádržka" };
    if (plant.moisture < plant.minMoisture) return { cls: "warn", label: "Potřebuje zalít" };
    if (plant.light < plant.minLux && !plant.ledOn) return { cls: "warn", label: "Málo světla" };
    return { cls: "ok", label: "Optimální" };
  }

  function renderPlantStrip() {
    const strip = $("plant-strip");
    strip.innerHTML = "";
    state.plants.forEach((p) => {
      const status = getPlantStatus(p);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `plant-chip ${p.id === state.selectedId ? "active" : ""}`;
      btn.innerHTML = `<span class="chip-status ${status.cls}"></span>${p.shortName}`;
      btn.addEventListener("click", () => {
        if (pumpRunning) return;
        state.selectedId = p.id;
        saveState();
        renderAll();
      });
      strip.appendChild(btn);
    });
  }

  function renderDashboard() {
    const p = getPlant();
    const status = getPlantStatus(p);

    $("plant-name").textContent = p.name;
    $("plant-location").textContent = `${p.location} • ${p.nodeId}`;

    const pill = $("plant-health-pill");
    pill.textContent = status.label;
    pill.className = `status-pill ${status.cls}`;

    // Hlavní kruh vlhkosti
    const moistureState = p.moisture < p.minMoisture ? "warn" : "";
    $("val-moisture").textContent = `${Math.round(p.moisture)}%`;
    $("val-moisture-target").textContent = `Cíl ${p.minMoisture}–${p.maxMoisture} %`;
    setRing($("ring-moisture"), 74, p.moisture / 100, moistureState);

    // Teplota kruh (rozsah 12–32 °C)
    const tempRatio = (p.temp - 12) / 20;
    const tempState = p.temp > 28 || p.temp < 15 ? "warn" : "";
    $("val-temp").textContent = `${p.temp.toFixed(1)}°C`;
    $("val-humidity").textContent = `Vlhkost ${Math.round(p.humidity)} %`;
    setRing($("ring-temp"), 44, tempRatio, tempState);

    // Světlo kruh (0–2000 lx)
    const effectiveLux = p.ledOn ? p.light + Math.round(p.ledPwm * 9) : p.light;
    const lightRatio = effectiveLux / 2000;
    const lightState = effectiveLux < p.minLux ? "warn" : "";
    $("val-light").textContent = Math.round(effectiveLux).toLocaleString("cs-CZ");
    $("val-light-state").textContent = p.ledOn
      ? `LED aktivní (${p.ledPwm} %)`
      : effectiveLux < p.minLux
        ? "Zataženo / málo"
        : "Denní světlo OK";
    setRing($("ring-light"), 44, lightRatio, lightState);

    // Zásobník vody
    const tankLow = p.tank < 12;
    $("val-tank").textContent = `${Math.round(p.tank)} %`;
    $("bar-tank").style.width = `${Math.max(2, Math.round(p.tank))}%`;
    $("bar-tank").classList.toggle("low", tankLow);
    $("tank-box").classList.toggle("low", tankLow);
    $("tank-sensor-text").textContent = tankLow
      ? "Senzor XKC-Y25-V: Čerpadlo blokováno (doplňte vodu)"
      : "Senzor XKC-Y25-V: Hladina v pořádku";
    $("val-daily-dose").textContent = `Dnes: ${p.dailyWateredMl} / ${p.dailyLimitMl} ml`;

    // Tlačítka
    const waterBtn = $("btn-water-now");
    const limitReached = p.dailyWateredMl + p.doseMl > p.dailyLimitMl;
    waterBtn.disabled = pumpRunning || tankLow || limitReached;
    $("btn-water-text").textContent = pumpRunning
      ? "Zalévám…"
      : tankLow
        ? "Doplňte nádržku"
        : limitReached
          ? "Denní limit dosažen"
          : `Zalít nyní (${p.doseMl} ml)`;

    const ledBtn = $("btn-toggle-led");
    ledBtn.classList.toggle("led-on", p.ledOn);
    $("btn-led-text").textContent = p.ledOn ? `LED: ${p.ledPwm} %` : "LED: Vypnuto";

    // Karta automatizace
    $("weather-chip").textContent = p.weather;
    $("auto-water-desc").textContent = `Zalije ${p.doseMl} ml při poklesu pod ${p.minMoisture} %`;
    $("chk-auto-water").checked = p.autoWater;
    $("chk-auto-led").checked = p.autoLed;
    $("range-pwm").value = p.ledOn ? p.ledPwm : 0;
    $("val-pwm").textContent = `${p.ledOn ? p.ledPwm : 0} %`;

    // Poslední události
    const logList = $("dashboard-log");
    logList.innerHTML = "";
    p.logs.slice(0, 5).forEach((entry) => {
      const li = document.createElement("li");
      li.className = "log-item";
      li.innerHTML = `<span>${entry.text}</span><span class="log-time">${entry.time}</span>`;
      logList.appendChild(li);
    });
  }

  function renderChart() {
    const p = getPlant();
    $("chart-plant-badge").textContent = p.shortName;

    const data = p.history[activeChartMetric];
    const unit = activeChartMetric === "moisture" ? " %" : activeChartMetric === "temp" ? " °C" : " lx";
    const minVal = Math.min(...data);
    const maxVal = Math.max(...data);
    const avgVal = data.reduce((a, b) => a + b, 0) / data.length;

    const fmt = (v) => (activeChartMetric === "temp" ? v.toFixed(1) : Math.round(v).toLocaleString("cs-CZ"));
    $("stat-min").textContent = `${fmt(minVal)}${unit}`;
    $("stat-avg").textContent = `${fmt(avgVal)}${unit}`;
    $("stat-max").textContent = `${fmt(maxVal)}${unit}`;

    // Vykreslení SVG grafu
    const svg = $("telemetry-chart");
    const W = 340;
    const H = 175;
    const padL = 34;
    const padR = 12;
    const padT = 16;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const span = Math.max(1, maxVal - minVal);
    const yMin = minVal - span * 0.22;
    const yMax = maxVal + span * 0.22;

    const pts = data.map((v, i) => {
      const x = padL + (i / (data.length - 1)) * plotW;
      const y = padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
      return { x, y, v };
    });

    const linePath = pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

    const gridLines = [0, 0.5, 1].map((t) => {
      const y = padT + plotH * (1 - t);
      const val = yMin + (yMax - yMin) * t;
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e3ece6" stroke-dasharray="3 3" />
        <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#6b7c72">${activeChartMetric === "temp" ? val.toFixed(0) : Math.round(val)}</text>
      `;
    }).join("");

    const labels = ["-22h", "-16h", "-10h", "-4h", "Teď"].map((lbl, idx) => {
      const x = padL + (idx / 4) * plotW;
      return `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#6b7c72">${lbl}</text>`;
    }).join("");

    const lastPt = pts[pts.length - 1];
    svg.innerHTML = `
      <defs>
        <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38a169" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#38a169" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      ${gridLines}
      <path d="${areaPath}" fill="url(#chartGrad)" />
      <path d="${linePath}" fill="none" stroke="#2e593f" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${lastPt.x.toFixed(1)}" cy="${lastPt.y.toFixed(1)}" r="4.5" fill="#38a169" stroke="#ffffff" stroke-width="2" />
      ${labels}
    `;

    // Vstupní pole prahů
    $("input-min-moisture").value = p.minMoisture;
    $("input-dose-ml").value = p.doseMl;
    $("input-daily-limit").value = p.dailyLimitMl;
    $("input-min-lux").value = p.minLux;
  }

  function renderSystem() {
    const p = getPlant();
    $("sys-node-name").textContent = `BotaniQ ${p.nodeId} • ESP32-WROOM-32`;
    $("sys-node-meta").textContent = `Wi-Fi RSSI ${p.rssi} dBm • Firmware v1.4.2 (OTA)`;
    $("mqtt-topic").textContent = p.topic;

    const payload = {
      device: p.nodeId.toLowerCase().replace(/\s+/g, "_"),
      soil_moisture_pct: Number(p.moisture.toFixed(1)),
      temp_c: Number(p.temp.toFixed(1)),
      air_humidity_pct: Math.round(p.humidity),
      light_lux: Math.round(p.light),
      tank_level_pct: Math.round(p.tank),
      tank_ok: p.tank >= 12,
      led_pwm: p.ledOn ? p.ledPwm : 0,
      daily_water_ml: p.dailyWateredMl,
      ts: new Date().toISOString()
    };
    $("mqtt-payload").textContent = JSON.stringify(payload, null, 2);
  }

  function renderAll() {
    renderPlantStrip();
    renderDashboard();
    renderChart();
    renderSystem();
  }

  function switchView(viewName) {
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
    const target = $(`view-${viewName}`);
    if (target) target.classList.add("active");
    const navBtn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
    if (navBtn) navBtn.classList.add("active");
  }

  function runWateringCycle(reason = "Manuální zálivka") {
    const p = getPlant();
    if (pumpRunning) return;

    if (p.tank < 12) {
      showToast("Čerpadlo zablokováno: prázdný zásobník vody!", "danger");
      return;
    }
    if (p.dailyWateredMl + p.doseMl > p.dailyLimitMl) {
      showToast("Fail-Safe: dosažen denní limit zálivky.", "warn");
      return;
    }

    pumpRunning = true;
    const targetMl = p.doseMl;
    const banner = $("pump-banner");
    banner.classList.remove("hidden");
    $("pump-status-label").textContent = `${reason}…`;
    renderDashboard();

    const steps = 24;
    let step = 0;
    const moistureGain = Math.min(28, Math.max(14, Math.round(targetMl * 0.48)));
    const tankDrop = Math.max(2, Math.round((targetMl / 1500) * 100));
    const startMoisture = p.moisture;
    const startTank = p.tank;

    const timer = setInterval(() => {
      step += 1;
      const ratio = step / steps;
      const currentMl = Math.round(targetMl * ratio);

      $("pump-ml-live").textContent = `${currentMl} / ${targetMl} ml`;
      $("pump-progress-bar").style.width = `${Math.round(ratio * 100)}%`;

      p.moisture = Math.min(88, startMoisture + moistureGain * ratio);
      p.tank = Math.max(0, startTank - tankDrop * ratio);
      renderDashboard();

      if (step >= steps) {
        clearInterval(timer);
        pumpRunning = false;
        p.dailyWateredMl += targetMl;
        p.history.moisture.push(Math.round(p.moisture));
        if (p.history.moisture.length > 12) p.history.moisture.shift();

        addLog(p, `${reason}: nadávkováno ${targetMl} ml`);
        banner.classList.add("hidden");
        $("pump-progress-bar").style.width = "0%";
        saveState();
        renderAll();
        showToast(`${p.shortName}: zálivka dokončena (${targetMl} ml).`, "ok");
      }
    }, 115);
  }

  function clearDemoTimers() {
    demoTimers.forEach((t) => clearTimeout(t));
    demoTimers = [];
  }

  function runDemoScenario(type) {
    clearDemoTimers();
    const p = getPlant();

    if (type === "reset") {
      state = cloneDefaults();
      saveState();
      renderAll();
      switchView("dashboard");
      showToast("Výchozí ukázkový stav byl obnoven.", "ok");
      return;
    }

    switchView("dashboard");

    if (type === "dry-water") {
      showToast("Demo: simulace poklesu vlhkosti za 1,5 s…", "ok");
      demoTimers.push(setTimeout(() => {
        p.tank = Math.max(p.tank, 72);
        p.dailyWateredMl = 0;
        p.moisture = 34;
        renderAll();
      }, 1500));

      demoTimers.push(setTimeout(() => {
        p.moisture = 27;
        p.history.moisture.push(27);
        if (p.history.moisture.length > 12) p.history.moisture.shift();
        addLog(p, "Detekován pokles vlhkosti pod práh (27 %)");
        renderAll();
        showToast(`${p.shortName}: nízká vlhkost (27 %) – spouštím zálivku.`, "warn");
      }, 2700));

      demoTimers.push(setTimeout(() => {
        runWateringCycle("Automatická zálivka");
      }, 3900));
    }

    if (type === "cloudy-led") {
      showToast("Demo: simulace zatažené oblohy za 1,5 s…", "ok");
      demoTimers.push(setTimeout(() => {
        p.ledOn = false;
        p.ledPwm = 0;
        p.weather = "☁️ 14 °C • Zataženo";
        p.light = 190;
        p.history.light.push(190);
        if (p.history.light.length > 12) p.history.light.shift();
        addLog(p, "Open-Meteo: zataženo, osvětlení kleslo na 190 lx");
        renderAll();
        showToast("Málo světla (190 lx) – aktivuji adaptivní LED.", "warn");
      }, 1600));

      demoTimers.push(setTimeout(() => {
        p.ledOn = true;
        p.ledPwm = 80;
        addLog(p, "Adaptivní LED zapnuto na 80 % PWM");
        saveState();
        renderAll();
        showToast("Full-Spectrum LED zapnuto (80 % PWM).", "ok");
      }, 3200));
    }

    if (type === "empty-tank") {
      showToast("Demo: simulace prázdné nádržky za 1,5 s…", "ok");
      demoTimers.push(setTimeout(() => {
        p.tank = 8;
        addLog(p, "VAROVÁNÍ: XKC-Y25-V hlásí prázdnou nádržku (8 %)");
        saveState();
        renderAll();
        showToast("Dochází voda v nádržce! Čerpadlo uzamčeno.", "danger");
      }, 1600));
    }
  }

  // Event listenery
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeChartMetric = btn.dataset.metric;
      renderChart();
    });
  });

  $("btn-water-now").addEventListener("click", () => runWateringCycle("Manuální zálivka"));

  $("btn-toggle-led").addEventListener("click", () => {
    const p = getPlant();
    p.ledOn = !p.ledOn;
    p.ledPwm = p.ledOn ? (p.ledPwm > 0 ? p.ledPwm : 75) : 0;
    addLog(p, p.ledOn ? `Manuální zapnutí LED (${p.ledPwm} %)` : "LED přisvěcování vypnuto");
    saveState();
    renderAll();
  });

  $("range-pwm").addEventListener("input", (e) => {
    const val = Number(e.target.value);
    const p = getPlant();
    p.ledPwm = val;
    p.ledOn = val > 0;
    saveState();
    renderDashboard();
    renderSystem();
  });

  $("chk-auto-water").addEventListener("change", (e) => {
    const p = getPlant();
    p.autoWater = e.target.checked;
    addLog(p, p.autoWater ? "Automatická závlaha povolena" : "Automatická závlaha pozastavena");
    saveState();
    renderDashboard();
  });

  $("chk-auto-led").addEventListener("change", (e) => {
    const p = getPlant();
    p.autoLed = e.target.checked;
    addLog(p, p.autoLed ? "Adaptivní LED řízení povoleno" : "Adaptivní LED řízení vypnuto");
    saveState();
    renderDashboard();
  });

  $("btn-refill-tank").addEventListener("click", () => {
    const p = getPlant();
    p.tank = 100;
    addLog(p, "Zásobník vody doplněn na 100 %");
    saveState();
    renderAll();
    showToast("Zásobník vody doplněn (1,5 l).", "ok");
  });

  $("btn-save-thresholds").addEventListener("click", () => {
    const p = getPlant();
    p.minMoisture = Math.max(15, Math.min(75, Number($("input-min-moisture").value) || 40));
    p.doseMl = Math.max(15, Math.min(150, Number($("input-dose-ml").value) || 45));
    p.dailyLimitMl = Math.max(100, Math.min(600, Number($("input-daily-limit").value) || 250));
    p.minLux = Math.max(100, Math.min(2000, Number($("input-min-lux").value) || 450));
    addLog(p, `Uloženy prahy profilu (${p.minMoisture} %, ${p.doseMl} ml)`);
    saveState();
    renderAll();
    showToast("Nastavení profilu rostliny uloženo.", "ok");
  });

  $("btn-live-sim").addEventListener("click", () => {
    liveSimulation = !liveSimulation;
    $("live-dot").classList.toggle("paused", !liveSimulation);
    showToast(liveSimulation ? "Živá simulace senzorů zapnuta." : "Živá simulace pozastavena.", "ok");
  });

  document.querySelectorAll(".demo-btn").forEach((btn) => {
    btn.addEventListener("click", () => runDemoScenario(btn.dataset.demo));
  });

  // Modal přidání nové rostliny
  $("btn-open-add").addEventListener("click", () => $("add-modal").classList.remove("hidden"));
  $("btn-close-modal").addEventListener("click", () => $("add-modal").classList.add("hidden"));
  $("add-modal").addEventListener("click", (e) => {
    if (e.target === $("add-modal")) $("add-modal").classList.add("hidden");
  });

  $("add-plant-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("new-plant-name").value.trim();
    const location = $("new-plant-loc").value.trim();
    const preset = $("new-plant-preset").value;
    if (!name || !location) return;

    const presets = {
      herbs: { minMoisture: 45, maxMoisture: 70, doseMl: 45, dailyLimitMl: 250, minLux: 500 },
      tropical: { minMoisture: 40, maxMoisture: 65, doseMl: 75, dailyLimitMl: 300, minLux: 350 },
      succulent: { minMoisture: 20, maxMoisture: 40, doseMl: 25, dailyLimitMl: 100, minLux: 700 }
    };
    const cfg = presets[preset] || presets.herbs;
    const nodeNum = String(state.plants.length + 1).padStart(2, "0");
    const slug = name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_");

    const newPlant = {
      id: `${slug}_${Date.now()}`,
      name,
      shortName: name.split(" ")[0],
      location,
      nodeId: `Node #${nodeNum}`,
      topic: `botaniq/${slug}/telemetry`,
      rssi: -52 - Math.floor(Math.random() * 14),
      moisture: cfg.minMoisture + 12,
      minMoisture: cfg.minMoisture,
      maxMoisture: cfg.maxMoisture,
      temp: 22.0,
      humidity: 49,
      light: 1120,
      minLux: cfg.minLux,
      tank: 100,
      doseMl: cfg.doseMl,
      dailyWateredMl: 0,
      dailyLimitMl: cfg.dailyLimitMl,
      autoWater: true,
      autoLed: true,
      ledOn: false,
      ledPwm: 0,
      weather: "☀️ 19 °C • Jasno",
      history: {
        moisture: Array(12).fill(cfg.minMoisture + 12),
        light: [400, 520, 710, 920, 1180, 1340, 1300, 1250, 1210, 1180, 1150, 1120],
        temp: [21.2, 21.3, 21.5, 21.8, 22.1, 22.3, 22.4, 22.3, 22.2, 22.1, 22.0, 22.0]
      },
      logs: [{ time: nowTime(), text: `Jednotka Node #${nodeNum} spárována přes BLE` }]
    };

    state.plants.push(newPlant);
    state.selectedId = newPlant.id;
    saveState();
    renderAll();
    $("add-plant-form").reset();
    $("add-modal").classList.add("hidden");
    showToast(`Jednotka ${newPlant.nodeId} (${name}) byla přidána.`, "ok");
  });

  // Jemná živá simulace telemetrie každých 4,5 s
  setInterval(() => {
    if (!liveSimulation || pumpRunning) return;
    const p = getPlant();
    p.temp = Math.max(18, Math.min(27, p.temp + (Math.random() - 0.5) * 0.2));
    p.humidity = Math.max(32, Math.min(72, p.humidity + (Math.random() - 0.5) * 0.8));
    p.light = Math.max(80, Math.min(1950, p.light + (Math.random() - 0.5) * 28));
    renderDashboard();
    renderSystem();
  }, 4500);

  renderAll();
})();
