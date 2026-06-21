/**
 * app.js
 * -------
 * Main application logic for the CarboonTrack dashboard.
 *
 * Responsibilities:
 * - Auth guard (redirect if not signed in)
 * - Quick-log form → CO₂ calculation → Firestore save
 * - Chart.js 7-day bar chart
 * - Metric cards (today, week, streak)
 * - AI insights integration (via gemini.js)
 * - Demo-mode with local-storage fallback
 */

(function () {
  "use strict";

  // ──────────────────────────────────────
  //  CONSTANTS — EPA / standard emission factors
  // ──────────────────────────────────────
  const FACTORS = {
    transport: {          // kg CO₂ per km
      car:  0.21,
      bus:  0.089,
      bike: 0.0,
      walk: 0.0
    },
    energy: 0.42,         // kg CO₂ per hour of avg household electricity
    food: {
      meat: 3.3,          // kg CO₂ per meat meal (avg beef/poultry)
      veg:  0.7           // kg CO₂ per vegetarian meal
    }
  };

  // ──────────────────────────────────────
  //  AUTH GUARD
  // ──────────────────────────────────────
  const uid  = sessionStorage.getItem("eco_uid");
  const name = sessionStorage.getItem("eco_name");
  const photo = sessionStorage.getItem("eco_photo");
  const isDemo = sessionStorage.getItem("eco_demo") === "true";

  if (!uid) {
    window.location.href = "login.html";
    return;
  }

  // ──────────────────────────────────────
  //  DOM REFS
  // ──────────────────────────────────────
  const navUserName       = document.getElementById("nav-user-name");
  const navAvatar         = document.getElementById("nav-avatar");
  const btnSignout        = document.getElementById("btn-signout");
  const logForm           = document.getElementById("log-form");
  const btnLog            = document.getElementById("btn-log");
  const insightsContainer = document.getElementById("insights-container");
  const insightsEmpty     = document.getElementById("insights-empty");
  const btnRefreshInsights = document.getElementById("btn-refresh-insights");
  const metricToday       = document.getElementById("metric-today");
  const metricWeek        = document.getElementById("metric-week");
  const metricStreak      = document.getElementById("metric-streak");
  const catTransport      = document.getElementById("cat-transport");
  const catEnergy         = document.getElementById("cat-energy");
  const catFood           = document.getElementById("cat-food");
  const toast             = document.getElementById("toast");
  const toastMessage      = document.getElementById("toast-message");

  // ──────────────────────────────────────
  //  NAV — populate user info
  // ──────────────────────────────────────
  navUserName.textContent = name || "User";
  if (photo) {
    navAvatar.src = photo;
    navAvatar.classList.remove("hidden");
  }

  btnSignout.addEventListener("click", () => {
    sessionStorage.clear();
    if (!isDemo) auth.signOut();
    window.location.href = "login.html";
  });

  // ──────────────────────────────────────
  //  HELPERS
  // ──────────────────────────────────────

  /** Returns today's date as YYYY-MM-DD */
  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  /** Returns an array of the last N day keys */
  function lastNDays(n) {
    const days = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }

  /** Show a toast notification */
  function showToast(msg, duration = 3000) {
    toastMessage.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), duration);
  }

  // ──────────────────────────────────────
  //  DEMO-MODE LOCAL STORAGE
  // ──────────────────────────────────────
  function demoGetLogs() {
    const raw = localStorage.getItem("eco_demo_logs");
    return raw ? JSON.parse(raw) : {};
  }

  function demoSaveLog(dateKey, entry) {
    const logs = demoGetLogs();
    if (logs[dateKey]) {
      logs[dateKey].transport += entry.transport;
      logs[dateKey].energy    += entry.energy;
      logs[dateKey].food      += entry.food;
      logs[dateKey].total     += entry.total;
    } else {
      logs[dateKey] = { ...entry };
    }
    localStorage.setItem("eco_demo_logs", JSON.stringify(logs));
  }

  // ──────────────────────────────────────
  //  FIRESTORE — read / write
  // ──────────────────────────────────────

  /** Save (merge) a log entry for the given date */
  async function saveLog(dateKey, entry) {
    if (isDemo) {
      demoSaveLog(dateKey, entry);
      return;
    }
    const docRef = db.collection("users").doc(uid).collection("logs").doc(dateKey);
    const snap   = await docRef.get();
    if (snap.exists) {
      const prev = snap.data();
      await docRef.set({
        transport: (prev.transport || 0) + entry.transport,
        energy:    (prev.energy || 0)    + entry.energy,
        food:      (prev.food || 0)      + entry.food,
        total:     (prev.total || 0)     + entry.total,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    } else {
      await docRef.set({
        ...entry,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
  }

  /** Load the last 7 days of logs */
  async function loadWeekLogs() {
    const days = lastNDays(7);
    const results = [];

    if (isDemo) {
      const logs = demoGetLogs();
      for (const day of days) {
        results.push({
          date: day,
          transport: logs[day]?.transport || 0,
          energy:    logs[day]?.energy    || 0,
          food:      logs[day]?.food      || 0,
          total:     logs[day]?.total     || 0
        });
      }
      return results;
    }

    for (const day of days) {
      const snap = await db.collection("users").doc(uid).collection("logs").doc(day).get();
      const d = snap.exists ? snap.data() : {};
      results.push({
        date:      day,
        transport: d.transport || 0,
        energy:    d.energy    || 0,
        food:      d.food      || 0,
        total:     d.total     || 0
      });
    }
    return results;
  }

  // ──────────────────────────────────────
  //  CHART.JS — 7-day bar chart
  // ──────────────────────────────────────
  const ctx = document.getElementById("chart-weekly").getContext("2d");

  const weeklyChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: lastNDays(7).map(d => {
        const dt = new Date(d + "T00:00:00");
        return dt.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
      }),
      datasets: [
        {
          label: "Transport",
          data: [0, 0, 0, 0, 0, 0, 0],
          backgroundColor: "rgba(56, 189, 248, 0.7)",
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: "Energy",
          data: [0, 0, 0, 0, 0, 0, 0],
          backgroundColor: "rgba(250, 204, 21, 0.7)",
          borderRadius: 6,
          borderSkipped: false
        },
        {
          label: "Food",
          data: [0, 0, 0, 0, 0, 0, 0],
          backgroundColor: "rgba(251, 146, 60, 0.7)",
          borderRadius: 6,
          borderSkipped: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: "#94a3b8", font: { size: 11, family: "Inter" }, usePointStyle: true, pointStyle: "circle" }
        },
        tooltip: {
          backgroundColor: "#1e293b",
          titleColor: "#e2e8f0",
          bodyColor: "#cbd5e1",
          borderColor: "rgba(255,255,255,0.08)",
          borderWidth: 1,
          cornerRadius: 10,
          padding: 10,
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(2)} kg CO₂`
          }
        }
      },
      scales: {
        x: {
          stacked: true,
          grid: { display: false },
          ticks: { color: "#64748b", font: { size: 10, family: "Inter" } }
        },
        y: {
          stacked: true,
          beginAtZero: true,
          grid: { color: "rgba(255,255,255,0.04)" },
          ticks: {
            color: "#64748b",
            font: { size: 10, family: "Inter" },
            callback: v => v + " kg"
          }
        }
      }
    }
  });

  /** Update chart with fresh data */
  function updateChart(weekData) {
    weeklyChart.data.datasets[0].data = weekData.map(d => d.transport);
    weeklyChart.data.datasets[1].data = weekData.map(d => d.energy);
    weeklyChart.data.datasets[2].data = weekData.map(d => d.food);
    weeklyChart.update();
  }

  // ──────────────────────────────────────
  //  METRIC CARDS
  // ──────────────────────────────────────
  function updateMetrics(weekData) {
    const today     = todayKey();
    const todayData = weekData.find(d => d.date === today);
    const weekTotal = weekData.reduce((s, d) => s + d.total, 0);

    // Today
    const todayVal = todayData ? todayData.total : 0;
    metricToday.innerHTML = `${todayVal.toFixed(2)} <span class="text-sm font-normal text-slate-500">kg CO₂</span>`;

    // This week
    metricWeek.innerHTML = `${weekTotal.toFixed(2)} <span class="text-sm font-normal text-slate-500">kg CO₂</span>`;

    // Streak — consecutive days with a log ending today
    let streak = 0;
    for (let i = weekData.length - 1; i >= 0; i--) {
      if (weekData[i].total > 0) streak++;
      else break;
    }
    metricStreak.innerHTML = `${streak} <span class="text-sm font-normal text-slate-500">days</span>`;

    // Category breakdown for the week
    const wkTransport = weekData.reduce((s, d) => s + d.transport, 0);
    const wkEnergy    = weekData.reduce((s, d) => s + d.energy, 0);
    const wkFood      = weekData.reduce((s, d) => s + d.food, 0);
    catTransport.textContent = wkTransport.toFixed(1);
    catEnergy.textContent    = wkEnergy.toFixed(1);
    catFood.textContent      = wkFood.toFixed(1);
  }

  // ──────────────────────────────────────
  //  AI INSIGHTS
  // ──────────────────────────────────────
  async function refreshInsights(weekData) {
    insightsContainer.innerHTML = `
      <div class="flex items-center justify-center py-10">
        <span class="spinner"></span>
        <span class="ml-3 text-sm text-slate-400">Thinking…</span>
      </div>`;

    try {
      const tips = await fetchGeminiInsights(weekData);
      renderInsights(tips);
    } catch (err) {
      console.error("Insights error:", err);
      insightsContainer.innerHTML = `
        <div class="text-center py-8 text-slate-500">
          <i class="fa-solid fa-triangle-exclamation text-2xl text-amber-500 mb-2"></i>
          <p class="text-sm">Could not load AI insights. Please check your Gemini API key or try again later.</p>
        </div>`;
    }
  }

  function renderInsights(text) {
    // Split on numbered lines (e.g., "1. ..." or "1) ...")
    const lines = text.split(/\n+/).filter(l => l.trim());
    let html = "";
    lines.forEach((line, i) => {
      html += `
        <div class="bg-surface-800/60 rounded-xl p-4 border border-white/5 transition-all duration-200 hover:border-brand-500/20 hover:bg-surface-800/80"
             style="animation: slideUp 0.4s ${i * 0.12}s both;">
          <p class="text-sm text-slate-300 leading-relaxed">${line.replace(/^\d+[\.\)]\s*/, "")}</p>
        </div>`;
    });
    insightsContainer.innerHTML = html;
  }

  btnRefreshInsights.addEventListener("click", async () => {
    const weekData = await loadWeekLogs();
    await refreshInsights(weekData);
  });

  // ──────────────────────────────────────
  //  FORM SUBMISSION
  // ──────────────────────────────────────
  logForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    btnLog.disabled = true;
    btnLog.innerHTML = '<span class="spinner"></span>';

    const km       = parseFloat(document.getElementById("transport-km").value) || 0;
    const mode     = document.getElementById("transport-mode").value;
    const hours    = parseFloat(document.getElementById("energy-hours").value) || 0;
    const meatMeal = parseInt(document.getElementById("food-meat").value, 10) || 0;
    const vegMeal  = parseInt(document.getElementById("food-veg").value, 10)  || 0;

    // Calculate CO₂e
    const co2Transport = km * FACTORS.transport[mode];
    const co2Energy    = hours * FACTORS.energy;
    const co2Food      = (meatMeal * FACTORS.food.meat) + (vegMeal * FACTORS.food.veg);
    const co2Total     = co2Transport + co2Energy + co2Food;

    const entry = {
      transport: co2Transport,
      energy:    co2Energy,
      food:      co2Food,
      total:     co2Total
    };

    try {
      await saveLog(todayKey(), entry);

      // Refresh dashboard
      const weekData = await loadWeekLogs();
      updateChart(weekData);
      updateMetrics(weekData);

      // Auto-refresh insights after logging
      refreshInsights(weekData);

      showToast(`Logged ${co2Total.toFixed(2)} kg CO₂ ✓`);
      logForm.reset();
    } catch (err) {
      console.error("Save error:", err);
      showToast("Error saving log. Try again.");
    } finally {
      btnLog.disabled = false;
      btnLog.innerHTML = '<i class="fa-solid fa-paper-plane text-sm"></i> Log Activity';
    }
  });

  // ──────────────────────────────────────
  //  INITIAL LOAD
  // ──────────────────────────────────────
  (async function init() {
    try {
      const weekData = await loadWeekLogs();
      updateChart(weekData);
      updateMetrics(weekData);

      // If there's data, load insights automatically
      const hasData = weekData.some(d => d.total > 0);
      if (hasData) {
        refreshInsights(weekData);
      }
    } catch (err) {
      console.error("Init error:", err);
    }
  })();

})();
