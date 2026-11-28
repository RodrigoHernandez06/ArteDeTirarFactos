window.DashboardCharts = (function () {
  const { COLORS, META_LATENCIA_MS, MAX_PUNTOS_GRAFICA } = window.APP_CONFIG;

  let distChart = null;
  let latencyChart = null;

  function init() {
    const distCtx = document.getElementById("chart-distribution");
    const latCtx = document.getElementById("chart-latency");

    distChart = new Chart(distCtx, {
      type: "doughnut",
      data: {
        labels: ["Botella", "Lata", "Otros"],
        datasets: [
          {
            data: [0, 0, 0],
            backgroundColor: [COLORS.botella, COLORS.lata, COLORS.otros],
            borderColor: "#ffffff",
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "66%",
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              font: { family: "Space Grotesk", size: 12 },
              color: "#1b1c1c",
              boxWidth: 12,
              padding: 16,
            },
          },
        },
      },
    });

    latencyChart = new Chart(latCtx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "Latencia real (ms)",
            data: [],
            borderColor: COLORS.primary,
            backgroundColor: "rgba(26, 26, 26, 0.08)",
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: COLORS.primary,
            tension: 0.25,
            fill: true,
          },
          {
            label: "Meta máxima (2000 ms)",
            data: [],
            borderColor: COLORS.lata,
            borderWidth: 1.5,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { family: "Space Grotesk", size: 11 }, color: "#444748" },
          },
          y: {
            beginAtZero: true,
            suggestedMax: 2200,
            grid: { color: "#eae8e7" },
            ticks: { font: { family: "Space Grotesk", size: 11 }, color: "#444748" },
          },
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: {
              font: { family: "Space Grotesk", size: 12 },
              color: "#1b1c1c",
              boxWidth: 12,
            },
          },
        },
      },
    });
  }

  function updateDistribution(counts) {
    if (!distChart) return;
    distChart.data.datasets[0].data = [counts.botella, counts.lata, counts.otros];
    distChart.update();
  }

  function pushLatency(label, ms) {
    if (!latencyChart) return;
    latencyChart.data.labels.push(label);
    latencyChart.data.datasets[0].data.push(ms);
    latencyChart.data.datasets[1].data.push(META_LATENCIA_MS);

    if (latencyChart.data.labels.length > MAX_PUNTOS_GRAFICA) {
      latencyChart.data.labels.shift();
      latencyChart.data.datasets[0].data.shift();
      latencyChart.data.datasets[1].data.shift();
    }
    latencyChart.update();
  }

  function reset() {
    updateDistribution({ botella: 0, lata: 0, otros: 0 });
    if (latencyChart) {
      latencyChart.data.labels = [];
      latencyChart.data.datasets[0].data = [];
      latencyChart.data.datasets[1].data = [];
      latencyChart.update();
    }
  }

  return { init, updateDistribution, pushLatency, reset };
})();