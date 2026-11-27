import cv2
import time
import serial
import numpy as np
import tensorflow as tf

# ================= CONFIGURACIÓN =================
URL_CAMARA = "http://192.168.4.1"     # IP de tu ESP32-CAM
PUERTO_ESP32 = "COM11"                 # Cambia por el puerto COM real de tu ESP32 Principal
BAUDRATE = 115200

RUTA_MODELO = "modelo_reciclaje.keras"
CLASES = ["botella", "lata", "otros"] # Orden alfabético usado en el entrenamiento
UMBRAL_CONFIANZA = 0.70

# ================= INICIALIZACIÓN =================
print("Cargando modelo de Machine Learning...")
modelo = tf.keras.models.load_model(RUTA_MODELO)
print("Modelo cargado correctamente.")

print(f"Conectando con ESP32 Principal en {PUERTO_ESP32}...")
esp32 = serial.Serial(PUERTO_ESP32, BAUDRATE, timeout=1)
time.sleep(2)  # Pausa necesaria tras abrir el puerto serial
print("ESP32 conectado.")

def clasificar_frame(frame_bgr):
    # OpenCV lee en BGR, pero el modelo fue entrenado en RGB
    frame_rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
    img_resized = cv2.resize(frame_rgb, (224, 224))
    img_array = np.expand_dims(img_resized.astype(np.float32), axis=0)

    probabilidades = modelo.predict(img_array, verbose=0)[0]
    indice_max = int(np.argmax(probabilidades))
    confianza = float(probabilidades[indice_max])
    clase_detectada = CLASES[indice_max]

    # Si la confianza es menor al 70%, se fuerza a "otros"
    clase_final = "otros" if confianza < UMBRAL_CONFIANZA else clase_detectada
    return clase_final, confianza * 100

print("\n--- SISTEMA LISTO ---")
print("Presiona 'c' en la ventana para CAPTURAR y CLASIFICAR")
print("Presiona 'q' para SALIR\n")

while True:
    cap = cv2.VideoCapture(URL_CAMARA)
    ret, frame = cap.read()
    cap.release()

    if not ret:
        print(" -> Esperando señal de la ESP32-CAM...")
        cv2.waitKey(250)
        continue

    preview = cv2.resize(frame, (640, 480))
    cv2.putText(preview, "Presiona 'c' para Clasificar | 'q' para Salir", (10, 460),
                cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
    cv2.imshow("Clasificador de Residuos - ESP32-CAM", preview)

    tecla = cv2.waitKey(250) & 0xFF

    if tecla == ord('c'):
        clase, porcentaje = clasificar_frame(frame)
        print(f"Resultado ML: {clase.upper()} ({porcentaje:.2f}%) -> Enviando al ESP32...")

        # Enviar comando con salto de línea al ESP32 Principal
        esp32.write(f"{clase}\n".encode("utf-8"))

        # Mostrar respuesta del ESP32 en consola si la hay
        time.sleep(0.2)
        while esp32.in_waiting > 0:
            print("  [ESP32]:", esp32.readline().decode("utf-8", errors="ignore").strip())

    elif tecla == ord('q'):
        break

esp32.close()
cv2.destroyAllWindows()
print("Sistema finalizado.")