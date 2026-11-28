window.DashboardApp = (function () {
  const { META_LATENCIA_MS, PESO_GRAMOS, MAX_FILAS_LOG } = window.APP_CONFIG;

  const state = {
    total: 0,
    counts: { botella: 0, lata: 0, otros: 0 },
    umbralActivaciones: 0,
    latencias: [],
    confByClass: { botella: [], lata: [], otros: [] },
    logs: [],
  };

  const $ = (id) => document.getElementById(id);

  function setNodeStatus(nodeId, status) {
    const el = $(`status-${nodeId}`);
    if (!el) return;
    el.classList.remove("online", "offline");
    if (status === "online") el.classList.add("online");
    else if (status === "offline") el.classList.add("offline");
  }

  function avg(arr) {
    if (!arr.length) return null;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  }

  function formatHour(iso) {
    if (!iso) return new Date().toLocaleTimeString("es-SV", { hour12: false });
    const parts = iso.split("T");
    return parts[1] || iso;
  }

  function handleTelemetry(data) {
    const claseFinal = (data.clase_final || "otros").toLowerCase();
    const claseBruta = (data.clase_bruta || claseFinal).toLowerCase();
    const confianza = Number(data.confianza ?? 0);
    const latencia = Number(data.latencia_ms ?? 0);
    const umbralActivado = Boolean(data.umbral_activado);
    const probs = data.probabilidades || { botella: 0, lata: 0, otros: 0 };
    const servo = Number(data.servo_angulo ?? 90);
    const banda = data.estado_banda || "detenida";
    const hora = formatHour(data.timestamp);

    // 1. Actualizar estado acumulado
    state.total += 1;
    if (state.counts[claseFinal] !== undefined) {
      state.counts[claseFinal] += 1;
    }
    if (umbralActivado) state.umbralActivaciones += 1;
    state.latencias.push(latencia);
    if (state.confByClass[claseBruta]) {
      state.confByClass[claseBruta].push(confianza);
    }

    // 2. Actualizar KPIs
    const pct = (n) => (state.total ? ((n / state.total) * 100).toFixed(1) : "0.0");
    const reciclables = state.counts.botella + state.counts.lata;
    const pesoBotellas = state.counts.botella * PESO_GRAMOS.botella;
    const pesoLatas = state.counts.lata * PESO_GRAMOS.lata;
    const avgLat = avg(state.latencias);

    $("kpi-total").textContent = state.total;
    $("kpi-reciclaje").textContent = `Tasa reciclaje: ${pct(reciclables)}%`;

    $("kpi-botella").textContent = state.counts.botella;
    $("kpi-botella-pct").textContent = `${pct(state.counts.botella)}% · ~${pesoBotellas} g`;

    $("kpi-lata").textContent = state.counts.lata;
    $("kpi-lata-pct").textContent = `${pct(state.counts.lata)}% · ~${pesoLatas} g`;

    $("kpi-otros").textContent = state.counts.otros;
    $("kpi-umbral-count").textContent = `Por umbral <70%: ${state.umbralActivaciones}`;

    $("kpi-latencia").textContent = `${Math.round(avgLat)} ms`;
    $("kpi-latencia-meta").textContent =
      avgLat < META_LATENCIA_MS ? "Dentro de meta (< 2000 ms)" : "Excede meta (>= 2000 ms)";

    $("kpi-peso").textContent = `${pesoBotellas + pesoLatas} g`;

    // 3. Veredicto y alerta de umbral
    $("last-timestamp").textContent = hora;
    const badge = $("verdict-badge");
    badge.textContent = claseFinal;
    badge.className = `verdict-badge ${claseFinal}`;
    $("verdict-conf").textContent = `${confianza.toFixed(1)}%`;
    $("last-latency").textContent = `${latencia} ms`;
    $("last-latency").className = latencia < META_LATENCIA_MS ? "lat-ok" : "lat-warn";

    const alertBox = $("threshold-alert");
    if (umbralActivado) {
      $("threshold-alert-text").textContent =
        `Predicción bruta "${claseBruta}" (${confianza.toFixed(1)}%) redirigida a "otros".`;
      alertBox.hidden = false;
    } else {
      alertBox.hidden = true;
    }

    // 4. Barras Softmax y confianza promedio
    ["botella", "lata", "otros"].forEach((cls) => {
      const val = Number(probs[cls] ?? 0);
      $(`prob-${cls}-val`).textContent = `${val.toFixed(1)}%`;
      $(`prob-${cls}-bar`).style.width = `${Math.min(100, Math.max(0, val))}%`;

      const avgC = avg(state.confByClass[cls]);
      $(`avg-conf-${cls}`).textContent = avgC !== null ? `${avgC.toFixed(1)}%` : "—";
    });

    // 5. Estado de actuadores
    $("actuator-servo").textContent = `${servo}°`;
    ["0", "90", "180"].forEach((deg) => {
      $(`servo-${deg}`).classList.toggle("active", String(servo) === deg);
    });

    $("actuator-banda").textContent = banda.charAt(0).toUpperCase() + banda.slice(1);
    $("actuator-action").textContent =
      claseFinal === "otros"
        ? "Reversa hacia descarte"
        : `Desvío a ${servo}° y avance`;

    // 6. Gráficas
    window.DashboardCharts.updateDistribution(state.counts);
    window.DashboardCharts.pushLatency(`#${state.total}`, latencia);

    // 7. Historial
    const record = {
      id: state.total,
      hora,
      claseBruta,
      confianza: confianza.toFixed(2),
      claseFinal,
      actuador: `Servo ${servo}° · Banda ${banda}`,
      latencia,
    };
    state.logs.unshift(record);
    if (state.logs.length > MAX_FILAS_LOG) state.logs.pop();
    renderLogTable();
  }

  function handleImage(base64Str) {
    const img = $("live-image");
    const placeholder = $("camera-placeholder");
    img.src = `data:image/jpeg;base64,${base64Str.trim()}`;
    img.hidden = false;
    placeholder.hidden = true;
  }

  function handleNodeState(statusObj) {
    if (statusObj.python) setNodeStatus("python", statusObj.python);
    if (statusObj.camara) setNodeStatus("camara", statusObj.camara);
    if (statusObj.esp32) setNodeStatus("esp32", statusObj.esp32);
  }

  function renderLogTable() {
    const tbody = $("log-tbody");
    $("log-count").textContent = `${state.logs.length} registros`;

    if (!state.logs.length) {
      tbody.innerHTML = `<tr class="empty-row"><td colspan="7">Aún no se han recibido detecciones desde <code>reciclaje/telemetria</code>.</td></tr>`;
      return;
    }

    tbody.innerHTML = state.logs
      .map(
        (r) => `
      <tr>
        <td>${r.id}</td>
        <td>${r.hora}</td>
        <td>${r.claseBruta}</td>
        <td>${r.confianza}%</td>
        <td><span class="pill-class pill-${r.claseFinal}">${r.claseFinal}</span></td>
        <td>${r.actuador}</td>
        <td class="${r.latencia < META_LATENCIA_MS ? "lat-ok" : "lat-warn"}">${r.latencia} ms</td>
      </tr>`
      )
      .join("");
  }

  function exportCSV() {
    if (!state.logs.length) {
      alert("No hay registros para exportar todavía.");
      return;
    }
    const headers = ["ID", "Hora", "Clase_Bruta", "Confianza_%", "Decision_Final", "Actuador", "Latencia_ms"];
    const rows = state.logs.map((r) => [
      r.id, r.hora, r.claseBruta, r.confianza, r.claseFinal, `"${r.actuador}"`, r.latencia,
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `historial_reciclaje_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function resetSession() {
    state.total = 0;
    state.counts = { botella: 0, lata: 0, otros: 0 };
    state.umbralActivaciones = 0;
    state.latencias = [];
    state.confByClass = { botella: [], lata: [], otros: [] };
    state.logs = [];

    $("kpi-total").textContent = "0";
    $("kpi-reciclaje").textContent = "Tasa reciclaje: 0.0%";
    $("kpi-botella").textContent = "0";
    $("kpi-botella-pct").textContent = "0.0% · ~0 g";
    $("kpi-lata").textContent = "0";
    $("kpi-lata-pct").textContent = "0.0% · ~0 g";
    $("kpi-otros").textContent = "0";
    $("kpi-umbral-count").textContent = "Por umbral <70%: 0";
    $("kpi-latencia").textContent = "0 ms";
    $("kpi-latencia-meta").textContent = "Meta: < 2000 ms";
    $("kpi-peso").textContent = "0 g";

    $("last-timestamp").textContent = "Sin capturas";
    $("verdict-badge").textContent = "—";
    $("verdict-badge").className = "verdict-badge";
    $("verdict-conf").textContent = "0.0%";
    $("last-latency").textContent = "— ms";
    $("threshold-alert").hidden = true;

    ["botella", "lata", "otros"].forEach((cls) => {
      $(`prob-${cls}-val`).textContent = "0.0%";
      $(`prob-${cls}-bar`).style.width = "0%";
      $(`avg-conf-${cls}`).textContent = "—";
    });

    $("live-image").hidden = true;
    $("camera-placeholder").hidden = false;

    window.DashboardCharts.reset();
    renderLogTable();
  }

  function initUI() {
    // Pestañas
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".tab-btn").forEach((b) => {
          b.classList.toggle("active", b === btn);
          b.setAttribute("aria-selected", String(b === btn));
        });
        document.querySelectorAll(".tab-panel").forEach((panel) => {
          panel.classList.toggle("active", panel.id === `tab-${target}`);
        });
      });
    });

    $("btn-reset").addEventListener("click", resetSession);
    $("btn-export-csv").addEventListener("click", exportCSV);
    window.DashboardCharts.init();
  }

  document.addEventListener("DOMContentLoaded", initUI);

  return { setNodeStatus, handleTelemetry, handleImage, handleNodeState };
})();