<div align="center">

# ♻️ Sistema Automatizado de Clasificación de Residuos Sólidos

**Visión Artificial con MobileNetV2 + Arquitectura IoT Distribuida sobre MQTT y Docker**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-Keras-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-Computer%20Vision-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white)
![ESP32](https://img.shields.io/badge/ESP32--CAM%20%7C%20ESP32-E7352C?style=for-the-badge&logo=espressif&logoColor=white)
![MQTT](https://img.shields.io/badge/MQTT-Eclipse%20Mosquitto-3C5280?style=for-the-badge&logo=eclipsemosquitto&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-Alpine-009639?style=for-the-badge&logo=nginx&logoColor=white)

![Accuracy](https://img.shields.io/badge/Exactitud%20Global-95.51%25-0055ff?style=flat-square)
![Macro F1](https://img.shields.io/badge/Macro%20F1--Score-92.57%25-1a1a1a?style=flat-square)
![Latency](https://img.shields.io/badge/Latencia%20Media-~420%20ms-2ea44f?style=flat-square)
![Threshold](https://img.shields.io/badge/Umbral%20Seguridad-70%25-e63b2e?style=flat-square)
![Budget](https://img.shields.io/badge/Presupuesto%20Est.-%2463.00%20USD-555555?style=flat-square)

---

*Proyecto desarrollado para la asignatura **Programación de Artefactos***  
*Facultad de Ingeniería y Arquitectura — Universidad Centroamericana José Simeón Cañas (UCA), Antiguo Cuscatlán, El Salvador*

[Descripción](#-descripción-general) • [Arquitectura](#-arquitectura-del-sistema) • [Tecnologías](#-tecnologías-utilizadas) • [Modelo ML](#-dataset-y-modelo-de-machine-learning) • [Dashboard](#-dashboard-web-offline) • [Estructura](#-estructura-del-repositorio) • [Instalación](#-configuración-del-entorno) • [Uso](#-modos-de-ejecución) • [Presupuesto](#-recursos-y-presupuesto-estimado)

</div>

---

## 📋 Descripción General

Prototipo mecatrónico e IoT de bajo costo diseñado para clasificar residuos sólidos **uno a la vez** sobre una banda transportadora en tres categorías operativas:

* **`botella`**: Envases plásticos PET de tamaño comparable a una lata (con o sin etiqueta, con o sin tapón, íntegros o aplastados).
* **`lata`**: Envases metálicos de aluminio (íntegros, abollados o aplastados).
* **`otros`**: Residuos no valorizables (papel, cartón, vasos desechables, empaques flexibles) y **fondo de banda vacío** para prevenir falsos disparos.

El sistema combina captura óptica cenital con iluminación difuminada, inferencia local en precisión completa (`float32`), una **regla de seguridad por umbral de confianza del 70 %** para evitar contaminación cruzada, actuación física mediante banda transportadora y servomotor SG90, y un **dashboard web 100 % offline** orquestado con Docker y actualizado en tiempo real vía MQTT sobre WebSockets.

---

## 🏗️ Arquitectura del Sistema

El prototipo adopta una topología distribuida y desacoplada de **tres nodos**:

```mermaid
flowchart LR
    subgraph N1["Nodo 1: Captura Óptica"]
        CAM["ESP32-CAM (OV2640 66°)<br/>WiFi AP: 192.168.4.1<br/>Alimentación 5V + Difusor<br/>Pulsador GPIO 13 (Dataset)"]
    end

    subgraph N2["Nodo 2: Procesamiento ML + IoT (PC Local)"]
        PY["clasificador.py (Python 3.12)<br/>MobileNetV2 (.keras float32)<br/>Umbral de seguridad ≥ 70%"]
        BROKER["Docker: Eclipse Mosquitto 2<br/>TCP :1883 | WebSockets :9001"]
        WEB["Docker: Nginx Alpine (:8080)<br/>Dashboard Web Offline"]
    end

    subgraph N3["Nodo 3: Actuación Física"]
        ESP["ESP32 DevKit (Serial COM11 / 115200)<br/>Driver Puente H (Motor DC)<br/>Servomotor SG90 (PWM 50 Hz)"]
    end

    CAM -- "HTTP / OpenCV (Vivo)<br/>MQTT JPEG (Dataset)" --> PY
    PY -- "Serial USB (botella / lata / otros)" --> ESP
    PY -- "MQTT TCP :1883<br/>(telemetría JSON, imagen Base64, estado)" --> BROKER
    BROKER -- "MQTT WebSockets :9001" --> WEB
```

### Regla de Decisión y Actuación Física

Dada la salida Softmax $\mathbf{p} = [p_{\text{botella}}, p_{\text{lata}}, p_{\text{otros}}]$, si la confianza máxima es inferior al umbral $\tau = 70\%$, el sistema fuerza el veredicto a `otros` para proteger la pureza de los materiales reciclables:

| Veredicto Final | Condición | Servomotor SG90 | Banda Transportadora |
| :--- | :--- | :---: | :---: |
| **`botella`** | $\max(p) \ge 70\%$ y clase `botella` | `0°` (retorna a `90°`) | Adelante |
| **`lata`** | $\max(p) \ge 70\%$ y clase `lata` | `180°` (retorna a `90°`) | Adelante |
| **`otros`** | Clase `otros` **o** $\max(p) < 70\%$ | `90°` (Neutro) | Reversa |

---

## 🛠️ Tecnologías Utilizadas

| Capa | Tecnologías y Librerías | Rol en el Proyecto |
| :--- | :--- | :--- |
| **Hardware y Embebidos** | `ESP32-CAM (OV2640)`, `ESP32 DevKit`, `Servomotor SG90`, `Motor DC + Puente H`, `Arduino IDE`, `PubSubClient` | Captura óptica cenital (QVGA `320×240`) y control físico de banda transportadora y compuerta de desvío. |
| **Machine Learning** | `Python 3.12`, `TensorFlow / Keras`, `MobileNetV2`, `NumPy`, `Scikit-learn`, `Matplotlib`, `Seaborn`, `Jupyter Notebook` | Transfer Learning + Fine-Tuning en precisión `float32`, Data Augmentation y generación de métricas/matriz de confusión. |
| **Visión y Comunicación** | `OpenCV (cv2)`, `PySerial`, `Paho-MQTT` | Captura HTTP en tiempo real, inferencia local, comunicación serial con Nodo 3 y publicación de telemetría MQTT. |
| **Infraestructura IoT** | `Docker`, `Docker Compose`, `Eclipse Mosquitto 2`, `Nginx (Alpine)` | Despliegue local del bróker MQTT (TCP 1883 + WebSockets 9001) y servidor web estático sin dependencia de internet. |
| **Frontend / Dashboard** | `HTML5`, `CSS3`, `JavaScript`, `MQTT.js`, `Chart.js` | Monitoreo en vivo (KPIs, visor Base64, barras Softmax, latencia, actuadores, impacto ambiental y exportación CSV). |

---

## 🧠 Dataset y Modelo de Machine Learning

### 1. Construcción del Dataset Híbrido
El conjunto de datos combina imágenes públicas depuradas (**TrashNet** y **TACO**, filtrando marcas de agua y manteniendo un único objeto por imagen) con fotografías propias tomadas con la **ESP32-CAM** sobre la banda física bajo un protocolo progresivo de deformación:

* **Latas de aluminio:** Tres etapas secuenciales (íntegras, abolladas a la mitad y aplastadas totalmente a lo largo y tipo disco) desde múltiples ángulos y posiciones.
* **Botellas PET:** Cuatro etapas (completas con etiqueta y tapón, destapadas, desnudas sin etiqueta ni tapón para capturar brillos/transparencias del polímero, y aplastadas/retorcidas).
* **Otros residuos y control:** Objetos no valorizables (papel, cartón, vasos desechables, empaques flexibles) en estados íntegro y arrugado, más capturas de la banda vacía con leves variaciones de sombra.

### 2. Arquitectura y Entrenamiento (`modelo.ipynb`)
* **Entrada y partición:** Imágenes RGB de `224 × 224` píxeles, división `80 %` entrenamiento / `20 %` validación (`batch_size = 16`, `seed = 42`).
* **Data Augmentation:** `RandomFlip` (horizontal y vertical), `RandomRotation (15 %)`, `RandomBrightness (±20 %)` y `RandomZoom (15 %)`.
* **Fase 1 — Transfer Learning (15 épocas):** Base `MobileNetV2` (pesos ImageNet congelados) + `GlobalAveragePooling2D` + `Dropout(0.3)` + `Dense(3, softmax)`, optimizador Adam (`lr = 1e-3`).
* **Fase 2 — Fine-Tuning (10 épocas):** Descongelamiento de las últimas 20 capas convolucionales con Adam (`lr = 1e-5`) y guardado automático del mejor modelo mediante `ModelCheckpoint` (`modelo_reciclaje.keras`).

### 3. Resultados en Validación ($n = 178$ imágenes)

| Clase | Precisión | Recall | F1-Score | Soporte |
| :--- | :---: | :---: | :---: | :---: |
| **Botella (PET)** | 96.92 % | 94.03 % | 95.45 % | 67 |
| **Lata (Aluminio)** | 94.23 % | 98.99 % | 96.55 % | 99 |
| **Otros** | 100.00 % | 75.00 % | 85.71 % | 12 |
| **Promedio Macro** | **97.05 %** | **89.34 %** | **92.57 %** | **178** |

**Matriz de Confusión:**

| Real \ Predicción | Botella | Lata | Otros |
| :--- | :---: | :---: | :---: |
| **Botella** | **63** | 4 | 0 |
| **Lata** | 1 | **98** | 0 |
| **Otros** | 1 | 2 | **9** |

* **Exactitud Global (Accuracy):** `95.51 %` (170 / 178 aciertos — Meta: $\ge 90\%$)
* **Inferencia en CPU:** `< 50 ms` | **Latencia total punta a punta:** `~420 ms` (Meta: $< 2000\text{ ms}$)

---

## 📊 Dashboard Web Offline

Interfaz construida bajo el **Neutral Space Design System** (`Space Grotesk` + `Inter`, acentos en azul `#0055ff` para botellas y rojo `#e63b2e` para latas y alertas), servida en `http://localhost:8080` con librerías locales (`vendor/`) para operar sin acceso a internet:

* **Pestaña 1 — Operación en Vivo:**
  * Semáforo de salud de 4 nodos (`Broker`, `ML Python`, `ESP32-CAM`, `ESP32 Actuador`).
  * Tarjetas KPI: total procesados, tasa de reciclaje efectivo, desglose por categoría, latencia promedio y peso estimado recuperado (`20 g` por botella PET y `14 g` por lata de aluminio).
  * Visor de última captura en Base64, veredicto final y alerta visual cuando se activa la regla de seguridad `< 70 %`.
  * Barras de probabilidad Softmax con línea de referencia en `70 %` y confianza promedio por clase.
  * Indicadores de estado físico del servomotor SG90 (`0° / 90° / 180°`) y de la banda transportadora.
  * Gráficas interactivas con Chart.js (dona de distribución y línea de latencia frente al límite de `2000 ms`).
  * Historial en vivo de detecciones con botones de **Reiniciar sesión** y **Exportar CSV**.
* **Pestaña 2 — Validación del Modelo ML:**
  * Métricas fijas de validación, matriz de confusión interactiva y ficha técnica del prototipo.

---

## 📁 Estructura del Repositorio

```text
proyecto_reciclaje/
├── clasificador.py                 # Nodo 2: OpenCV + MobileNetV2 + Serial + MQTT
├── simulador_mqtt.py               # Script de pruebas para el dashboard sin hardware
├── modelo_reciclaje.keras          # Modelo MobileNetV2 entrenado (float32)
├── modelo.ipynb                    # Notebook de entrenamiento y matriz de confusión
├── requirements.txt                # Dependencias de Python
├── docker-compose.yml              # Orquestación de Mosquitto y Nginx
├── .gitignore                      # Ignora .venv/, logs de Mosquitto y dataset/
├── esp32_principal/
│   └── esp32_principal.ino         # Firmware Nodo 3 (banda + servomotor SG90)
├── mosquitto/
│   ├── config/
│   │   └── mosquitto.conf          # Listeners 1883 (TCP) y 9001 (WebSockets)
│   ├── data/                       # (Ignorado en Git)
│   └── log/                        # (Ignorado en Git)
└── dashboard/
    ├── index.html                  # Interfaz en 2 pestañas (Vivo / Validación ML)
    ├── css/
    │   └── styles.css              # Neutral Space Design System
    ├── js/
    │   ├── config.js               # Host WS, tópicos MQTT, umbral 70% y metas
    │   ├── mqtt-client.js          # Cliente WebSockets (ws://localhost:9001)
    │   ├── charts.js               # Gráficas de distribución y latencia
    │   └── app.js                  # KPIs, Softmax, actuadores y exportar CSV
    └── vendor/                     # Librerías locales para operación 100% offline
        ├── mqtt.min.js
        └── chart.umd.min.js
```

---

## ⚙️ Configuración del Entorno

### 1. Prerrequisitos
* **Python 3.12** *(Importante: TensorFlow es compatible con Python 3.10–3.13; no usar Python 3.15).*
* **Docker Desktop** instalado y en ejecución.
* **Arduino IDE** con soporte para placas ESP32 y librería `PubSubClient` (de Nick O'Leary) para los firmwares de hardware.
* **VS Code** con las extensiones oficiales de *Python* y *Jupyter* (usando terminal en perfil **PowerShell** en Windows).

### 2. Clonar el repositorio y crear el entorno virtual (Windows / PowerShell)

```powershell
git clone <URL_DEL_REPOSITORIO>
cd proyecto_reciclaje

# Si no tienes Python 3.12 instalado:
# winget install Python.Python.3.12

# Crear y activar el entorno virtual con Python 3.12
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

> **Nota:** Si PowerShell bloquea la activación del entorno virtual por políticas de ejecución, corre una sola vez:  
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`  
> En VS Code, presiona `Ctrl + Shift + P` → **Python: Select Interpreter** y elige `.venv (3.12)`.

### 3. Instalar dependencias de Python

```powershell
# Si el repo incluye requirements.txt:
pip install -r requirements.txt

# O manualmente para ejecución en vivo (Nodo 2):
pip install tensorflow opencv-python pyserial paho-mqtt numpy

# (Opcional) Dependencias adicionales para entrenar/evaluar en modelo.ipynb:
pip install scikit-learn matplotlib seaborn ipykernel
```

### 4. Descargar librerías offline del Dashboard
Como la PC se conecta a la red WiFi local de la ESP32-CAM (`192.168.4.1`) sin salida a internet durante la demostración, descarga las librerías locales una sola vez mientras tengas conexión:

```powershell
mkdir dashboard\vendor -Force
Invoke-WebRequest "[https://unpkg.com/mqtt/dist/mqtt.min.js](https://unpkg.com/mqtt/dist/mqtt.min.js)" -OutFile "dashboard\vendor\mqtt.min.js"
Invoke-WebRequest "[https://cdn.jsdelivr.net/npm/chart.js/dist/chart.umd.min.js](https://cdn.jsdelivr.net/npm/chart.js/dist/chart.umd.min.js)" -OutFile "dashboard\vendor\chart.umd.min.js"
```

### 5. Levantar Mosquitto y Dashboard en Docker
Con **Docker Desktop** abierto, ejecuta en la raíz del proyecto:

```powershell
docker compose up -d
docker compose ps
```

Verifica que `reciclaje_mosquitto` y `reciclaje_dashboard` aparezcan en estado `Up`. Abre **`http://localhost:8080`** en tu navegador y confirma que el indicador **Broker** cambie a estado en línea.

### 6. Configuración del Hardware (Nodos 1 y 3)
* **Nodo 1 — ESP32-CAM:**
  * En Arduino IDE selecciona la placa **AI Thinker ESP32-CAM** y *Partition Scheme*: `Huge APP (3MB No OTA)`.
  * Alimenta la placa estrictamente por el pin de **5V** (evita 3.3V para prevenir reinicios por *brownout* ante picos de WiFi) y mantén libre el pin `IO12` al arranque.
  * Para captura de dataset por MQTT, conecta el pulsador entre `GPIO 13` y `GND` (`INPUT_PULLUP`).
  * Verifica el encuadre en vivo desde `/foto` y coloca el difusor translúcido sobre la fuente de luz para atenuar reflejos en latas.
* **Nodo 3 — ESP32 Principal:**
  * Conecta el motor DC a través del driver puente H y el servomotor SG90 con alimentación externa de **5V** compartiendo **GND común**.
  * Actualiza `PUERTO_ESP32` en `clasificador.py` (por ejemplo, `"COM11"`) con el puerto asignado a tu placa.
  * **Cierra el Monitor Serie de Arduino IDE** antes de ejecutar Python para no bloquear el puerto COM.

### 7. Recomendación de `.gitignore`
Asegúrate de no subir el entorno virtual, los archivos temporales del bróker ni datasets pesados:

```gitignore
.venv/
venv/
__pycache__/
*.pyc
.ipynb_checkpoints/
mosquitto/data/
mosquitto/log/
dataset/
```

---

## 🚀 Modos de Ejecución

### Modo 1: Operación en Vivo (Hardware Completo)
1. Conecta tu PC a la red WiFi de la ESP32-CAM (`http://192.168.4.1`).
2. Verifica que Docker esté corriendo (`docker compose up -d`) y abre `http://localhost:8080`.
3. Activa el entorno virtual y ejecuta el clasificador:

```powershell
.\.venv\Scripts\Activate.ps1
python clasificador.py
```

* Presiona **`c`** en la ventana de vista previa para capturar, clasificar, accionar la banda/servomotor y publicar telemetría al dashboard.
* Presiona **`q`** para realizar un cierre limpio.

### Modo 2: Prueba del Dashboard sin Hardware (Simulador MQTT)
Para validar el bróker Mosquitto, los KPIs, las barras Softmax, las gráficas y la exportación CSV sin conectar la cámara ni el ESP32:

```powershell
.\.venv\Scripts\Activate.ps1
python simulador_mqtt.py
```

### Modo 3: Reentrenamiento del Modelo (`modelo.ipynb`)
1. Coloca tus imágenes en `dataset/` organizadas en tres subcarpetas: `botella/`, `lata/` y `otros/`.
2. Abre `modelo.ipynb` en VS Code, selecciona el kernel `.venv (3.12)` y ejecuta las 6 celdas en orden (`Shift + Enter`).
3. El mejor modelo se guardará automáticamente como `modelo_reciclaje.keras`.

---

## 📡 Contrato de Tópicos MQTT

| Tópico | Formato | Descripción |
| :--- | :--- | :--- |
| `reciclaje/telemetria` | `JSON` | Probabilidades Softmax, clase bruta/final, bandera de umbral `< 70 %`, latencia (ms), ángulo del servo y estado de banda. |
| `reciclaje/imagen` | `Base64` | Fotograma JPEG capturado por la ESP32-CAM para el visor en vivo del dashboard. |
| `reciclaje/estado` | `JSON` *(Retained)* | Estado `online` / `offline` de los nodos (`python`, `camara`, `esp32`). |
| `reciclaje/camara/foto` | `JPEG Binario` | Fotografía enviada al presionar el pulsador (`GPIO 13`) durante la recolección del dataset. |

**Ejemplo de payload en `reciclaje/telemetria`:**

```json
{
  "timestamp": "2026-11-28T12:15:30",
  "clase_bruta": "lata",
  "clase_final": "lata",
  "umbral_activado": false,
  "confianza": 94.2,
  "probabilidades": { "botella": 3.1, "lata": 94.2, "otros": 2.7 },
  "latencia_ms": 420,
  "servo_angulo": 180,
  "estado_banda": "adelante"
}
```

---

## 💰 Recursos y Presupuesto Estimado

| Componente | Cant. | Unitario (USD) | Total (USD) |
| :--- | :---: | :---: | :---: |
| Módulo ESP32-CAM (OV2640) | 1 | $12.00 | $12.00 |
| ESP32 DevKit (Nodo 3) | 1 | $10.00 | $10.00 |
| Servomotor SG90 | 1 | $3.50 | $3.50 |
| Motor DC y driver puente H | 1 | $8.50 | $8.50 |
| Estructura banda y rodillos | 1 | $18.00 | $18.00 |
| Fuente 5V, protoboard y cables | 1 | $9.00 | $9.00 |
| Pulsador y difusor de luz | 1 | $2.00 | $2.00 |
| PC local (Nodo 2 / Docker) | 1 | $0.00 | $0.00 |
| **Total Estimado** | | | **$63.00** |

---

## 👥 Autores

* **Jeremías Artiga**
* **Luis Guzmán**
* **Rodrigo Hernández**

*Facultad de Ingeniería y Arquitectura — Universidad Centroamericana José Simeón Cañas (UCA), Antiguo Cuscatlán, El Salvador.*
