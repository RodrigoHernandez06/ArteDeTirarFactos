import cv2
import time
import json
import base64
import serial
import numpy as np
import tensorflow as tf
from datetime import datetime
import paho.mqtt.client as mqtt

# ================= CONFIGURACIÓN =================
URL_CAMARA = "http://192.168.4.1"      # IP de tu ESP32-CAM
PUERTO_ESP32 = "COM11"                 # Puerto COM real de tu ESP32 Principal
BAUDRATE = 115200

RUTA_MODELO = "modelo_reciclaje.keras"
CLASES = ["botella", "lata", "otros"]  # Orden alfabético usado en el entrenamiento
UMBRAL_CONFIANZA = 0.70

# Configuración MQTT (Broker Mosquitto en Docker)
MQTT_BROKER = "localhost"
MQTT_PORT = 1883
TOPIC_TELEMETRIA = "reciclaje/telemetria"
TOPIC_IMAGEN = "reciclaje/imagen"
TOPIC_ESTADO = "reciclaje/estado"

# ================= INICIALIZACIÓN MQTT =================
def crear_cliente_mqtt():
    # Compatible con paho-mqtt v2.x y v1.x
    try:
        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="nodo2_clasificador_py")
    except AttributeError:
        client = mqtt.Client(client_id="nodo2_clasificador_py")

    # Last Will: si el script se cierra inesperadamente, avisa al dashboard
    client.will_set(TOPIC_ESTADO, json.dumps({"python": "offline"}), retain=True)
    return client

mqtt_client = crear_cliente_mqtt()
mqtt_conectado = False

try:
    print(f"Conectando al broker MQTT en {MQTT_BROKER}:{MQTT_PORT}...")
    mqtt_client.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
    mqtt_client.loop_start()  # Corre en hilo secundario sin bloquear OpenCV
    mqtt_conectado = True
    print("MQTT conectado correctamente.")
except Exception as e:
    print(f"AVISO: No se pudo conectar a MQTT ({e}). El sistema físico seguirá operando igual.")

# ================= INICIALIZACIÓN ML Y SERIAL =================
print("Cargando modelo de Machine Learning...")
modelo = tf.keras.models.load_model(RUTA_MODELO)
print("Modelo cargado correctamente.")

print(f"Conectando con ESP32 Principal en {PUERTO_ESP32}...")
esp32 = serial.Serial(PUERTO_ESP32, BAUDRATE, timeout=1)
time.sleep(2)  # Pausa necesaria tras abrir el puerto serial
print("ESP32 conectado.")

if mqtt_conectado:
    estado_inicial = {
        "python": "online",
        "modelo": RUTA_MODELO,
        "esp32": "online",
        "camara": "esperando",
        "timestamp": datetime.now().isoformat(timespec="seconds")
    }
    mqtt_client.publish(TOPIC_ESTADO, json.dumps(estado_inicial), retain=True)

# ================= FUNCIONES AUXILIARES =================
def clasificar_frame(frame_bgr):
    # OpenCV lee en BGR, pero el modelo fue entrenado en RGB
    frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    img_resized = cv2.resize(frame_rgb, (224, 224))
    img_array = np.expand_dims(img_resized.astype(np.float32), axis=0)

    probabilidades = modelo.predict(img_array, verbose=0)[0]
    indice_max = int(np.argmax(probabilidades))
    confianza = float(probabilidades[indice_max])
    clase_bruta = CLASES[indice_max]

    # Si la confianza es menor al 70%, se fuerza a "otros"
    umbral_activado = confianza < UMBRAL_CONFIANZA
    clase_final = "otros" if umbral_activado else clase_bruta

    probs_dict = {
        CLASES[i]: round(float(probabilidades[i]) * 100, 2)
        for i in range(len(CLASES))
    }

    return {
        "clase_bruta": clase_bruta,
        "clase_final": clase_final,
        "umbral_activado": umbral_activado,
        "confianza": round(confianza * 100, 2),
        "probabilidades": probs_dict
    }

def frame_a_base64(frame_bgr, calidad=75):
    # Redimensionar a 320x240 para envío rápido (~10-15 KB) al dashboard
    mini = cv2.resize(frame_bgr, (320, 240))
    ok, buffer = cv2.imencode(".jpg", mini, [int(cv2.IMWRITE_JPEG_QUALITY), calidad])
    if not ok:
        return None
    return base64.b64encode(buffer).decode("utf-8")

def publicar_dashboard(resultado, latencia_ms, frame_bgr):
    if not mqtt_conectado:
        return

    clase_final = resultado["clase_final"]
    servo_angulo = 0 if clase_final == "botella" else (180 if clase_final == "lata" else 90)
    estado_banda = "reversa" if clase_final == "otros" else "adelante"

    payload = {
        "timestamp": datetime.now().isoformat(timespec="seconds"),
        "clase_bruta": resultado["clase_bruta"],
        "clase_final": clase_final,
        "umbral_activado": resultado["umbral_activado"],
        "confianza": resultado["confianza"],
        "probabilidades": resultado["probabilidades"],
        "latencia_ms": latencia_ms,
        "servo_angulo": servo_angulo,
        "estado_banda": estado_banda
    }

    mqtt_client.publish(TOPIC_TELEMETRIA, json.dumps(payload))

    img_b64 = frame_a_base64(frame_bgr)
    if img_b64:
        mqtt_client.publish(TOPIC_IMAGEN, img_b64)

# ================= BUCLE PRINCIPAL =================
print("\n--- SISTEMA LISTO ---")
print("Presiona 'c' en la ventana para CAPTURAR y CLASIFICAR")
print("Presiona 'q' para SALIR\n")

camara_en_linea = False

while True:
    cap = cv2.VideoCapture(URL_CAMARA)
    ret, frame = cap.read()
    cap.release()

    if not ret:
        print(" -> Esperando señal de la ESP32-CAM...")
        if camara_en_linea and mqtt_conectado:
            camara_en_linea = False
            mqtt_client.publish(TOPIC_ESTADO, json.dumps({
                "python": "online", "esp32": "online", "camara": "offline"
            }), retain=True)
        cv2.waitKey(250)
        continue

    if not camara_en_linea and mqtt_conectado:
        camara_en_linea = True
        mqtt_client.publish(TOPIC_ESTADO, json.dumps({
            "python": "online", "esp32": "online", "camara": "online"
        }), retain=True)

    preview = cv2.resize(frame, (640, 480))
    cv2.putText(preview, "Presiona 'c' para Clasificar | 'q' para Salir", (10, 460),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
    cv2.imshow("Clasificador de Residuos - ESP32-CAM", preview)

    tecla = cv2.waitKey(250) & 0xFF

    if tecla == ord('c'):
        inicio = time.perf_counter()

        resultado = clasificar_frame(frame)
        clase = resultado["clase_final"]
        porcentaje = resultado["confianza"]

        # Enviar comando con salto de línea al ESP32 Principal
        esp32.write(f"{clase}\n".encode("utf-8"))

        latencia_ms = round((time.perf_counter() - inicio) * 1000, 1)

        print(f"Resultado ML: {clase.upper()} ({porcentaje:.2f}%) | Latencia: {latencia_ms} ms -> Enviado a ESP32 y MQTT")

        # Publicar telemetría e imagen al dashboard
        publicar_dashboard(resultado, latencia_ms, frame)

        # Mostrar respuesta del ESP32 en consola si la hay
        time.sleep(0.2)
        while esp32.in_waiting > 0:
            print("  [ESP32]:", esp32.readline().decode("utf-8", errors="ignore").strip())

    elif tecla == ord('q'):
        break

# ================= CIERRE LIMPIO =================
if mqtt_conectado:
    mqtt_client.publish(TOPIC_ESTADO, json.dumps({
        "python": "offline", "esp32": "offline", "camara": "offline"
    }), retain=True)
    mqtt_client.loop_stop()
    mqtt_client.disconnect()

esp32.close()
cv2.destroyAllWindows()
print("Sistema finalizado.")