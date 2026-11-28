(function () {
  const { WS_URL, TOPICS } = window.APP_CONFIG;

  function connectMQTT() {
    if (typeof mqtt === "undefined") {
      console.error("MQTT.js no cargado. Verifica dashboard/vendor/mqtt.min.js");
      return;
    }

    const client = mqtt.connect(WS_URL, {
      clientId: `dashboard_web_${Math.random().toString(16).slice(2, 8)}`,
      reconnectPeriod: 2000,
    });

    client.on("connect", () => {
      window.DashboardApp.setNodeStatus("broker", "online");
      client.subscribe([TOPICS.TELEMETRIA, TOPICS.IMAGEN, TOPICS.ESTADO]);
    });

    client.on("reconnect", () => {
      window.DashboardApp.setNodeStatus("broker", "esperando");
    });

    client.on("offline", () => {
      window.DashboardApp.setNodeStatus("broker", "offline");
    });

    client.on("error", (err) => {
      console.error("Error MQTT:", err);
      window.DashboardApp.setNodeStatus("broker", "offline");
    });

    client.on("message", (topic, message) => {
      const text = message.toString();

      if (topic === TOPICS.IMAGEN) {
        window.DashboardApp.handleImage(text);
        return;
      }

      try {
        const data = JSON.parse(text);
        if (topic === TOPICS.TELEMETRIA) {
          window.DashboardApp.handleTelemetry(data);
        } else if (topic === TOPICS.ESTADO) {
          window.DashboardApp.handleNodeState(data);
        }
      } catch (e) {
        console.warn("Payload JSON inválido en tópico", topic, e);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", connectMQTT);
})();