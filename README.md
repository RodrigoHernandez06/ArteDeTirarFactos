<div align="center">

# Sistema Automatizado de Clasificación de Residuos Sólidos

**Visión Artificial con MobileNetV2 + Arquitectura IoT Distribuida sobre MQTT y Docker**

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-Keras-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![OpenCV](https://img.shields.io/badge/OpenCV-Computer%20Vision-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white)
![ESP32](https://img.shields.io/badge/ESP32--CAM%20%7C%20ESP32-E7352C?style=for-the-badge&logo=espressif&logoColor=white)
![MQTT](https://img.shields.io/badge/MQTT-Eclipse%20Mosquitto-3C5280?style=for-the-badge&logo=eclipsemosquitto&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)

![Accuracy](https://img.shields.io/badge/Exactitud%20Global-95.51%25-0055ff?style=flat-square)
![Macro F1](https://img.shields.io/badge/Macro%20F1--Score-92.57%25-1a1a1a?style=flat-square)
![Latency](https://img.shields.io/badge/Latencia%20Media-~420%20ms-2ea44f?style=flat-square)
![Threshold](https://img.shields.io/badge/Umbral%20Seguridad-70%25-e63b2e?style=flat-square)

---

*Proyecto desarrollado para la asignatura **Programación de Artefactos***  
*Facultad de Ingeniería y Arquitectura — Universidad Centroamericana José Simeón Cañas (UCA), El Salvador*
*Desarrollado por: Jeremías Artiga, Rodrigo Hernández y Luis Guzmán*

[Arquitectura](#-arquitectura-del-sistema) • [Tecnologías](#-tecnologías-utilizadas) • [Resultados](#-resultados-del-modelo-ml) • [Instalación](#-configuración-del-entorno) • [Uso](#-ejecución-del-sistema)

</div>

---

## Descripción General

Prototipo mecatrónico e IoT de bajo costo diseñado para clasificar residuos sólidos en tiempo real sobre una banda transportadora en tres categorías operativas: **`botella`** (envases PET), **`lata`** (aluminio) y **`otros`** (residuos no valorizables y fondo de banda vacío).

El sistema combina captura óptica en vista cenital, inferencia local de redes neuronales convolucionales en precisión completa (`float32`), una **regla de seguridad por umbral de confianza del 70 %** para evitar contaminación cruzada, actuación física mediante banda y servomotor, y un **dashboard web 100 % offline** servido con Docker y actualizado en vivo por MQTT sobre WebSockets.

---

##  Arquitectura del Sistema

El prototipo opera mediante una topología desacoplada de **tres nodos**:

```mermaid
flowchart LR
    subgraph N1["Nodo 1: Captura Óptica"]
        CAM["ESP32-CAM (OV2640 66°)<br/>WiFi AP: 192.168.4.1<br/>Alimentación 5V + Difusor"]
    end

    subgraph N2["Nodo 2: Procesamiento ML + IoT (PC Local)"]
        PY["clasificador.py (Python 3.12)<br/>MobileNetV2 (.keras)<br/>Umbral de seguridad ≥ 70%"]
        BROKER["Docker: Eclipse Mosquitto 2<br/>TCP :1883 | WebSockets :9001"]
        WEB["Docker: Nginx Alpine (:8080)<br/>Dashboard Web Offline"]
    end

    subgraph N3["Nodo 3: Actuación Física"]
        ESP["ESP32 DevKit (Serial 115200)<br/>Puente H (Motor DC)<br/>Servomotor SG90"]
    end

    CAM -- "HTTP / OpenCV" --> PY
    PY -- "Serial USB (botella / lata / otros)" --> ESP
    PY -- "MQTT TCP :1883<br/>(telemetría, imagen Base64, estado)" --> BROKER
    BROKER -- "MQTT WebSockets :9001" --> WEB
