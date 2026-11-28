window.APP_CONFIG = {
  // Broker Mosquitto en Docker (puerto WebSockets)
  WS_URL: `ws://${window.location.hostname || "localhost"}:9001`,

  TOPICS: {
    TELEMETRIA: "reciclaje/telemetria",
    IMAGEN: "reciclaje/imagen",
    ESTADO: "reciclaje/estado",
  },

  // Metas definidas en el anteproyecto
  UMBRAL_CONFIANZA: 70,    // %
  META_LATENCIA_MS: 2000,  // ms (< 2 segundos)
  MAX_PUNTOS_GRAFICA: 20,
  MAX_FILAS_LOG: 100,

  // Pesos estimados para impacto ambiental (gramos)
  PESO_GRAMOS: {
    botella: 20,
    lata: 14,
  },

  // Colores del Neutral Space Design System
  COLORS: {
    botella: "#0055ff",
    lata: "#e63b2e",
    otros: "#444748",
    primary: "#1a1a1a",
    outline: "#c4c7c7",
  },
};