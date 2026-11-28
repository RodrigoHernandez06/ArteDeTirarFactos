#include <ESP32Servo.h>

// ================= PINES =================
const int IN1 = 26;
const int IN2 = 25;
const int PIN_SERVO = 13;

// Comunicación con ESP32-CAM (RX2=16, TX2=17)
const int CAM_RX = 16;
const int CAM_TX = 17;

// ================= TIEMPOS (en milisegundos) =================
const unsigned long TIEMPO_SERVO   = 5000;
const unsigned long TIEMPO_AVANCE  = 4000;
const unsigned long TIEMPO_REVERSA = 1500;

Servo miServo;

// ================= VARIABLES PARA MILLIS() =================
bool bandaActiva = false;
unsigned long inicioBanda = 0;
unsigned long duracionBanda = 0;

bool servoActivo = false;
unsigned long inicioServo = 0;
unsigned long duracionServo = 0;

void bandaAdelante() {
  digitalWrite(IN1, HIGH);
  digitalWrite(IN2, LOW);
}

void bandaReversa() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, HIGH);
}

void bandaParar() {
  digitalWrite(IN1, LOW);
  digitalWrite(IN2, LOW);
}

void procesarResultado(String resultado) {
  resultado.trim();
  resultado.toLowerCase();

  if (resultado.length() == 0) return;

  unsigned long ahora = millis();

  if (resultado == "botella") {
    Serial.println("Accion: BOTELLA -> Servo 45° y banda adelante simultaneos");
    
    miServo.write(45);
    bandaAdelante();

    inicioServo = ahora;
    duracionServo = TIEMPO_SERVO;
    servoActivo = true;

    inicioBanda = ahora;
    duracionBanda = TIEMPO_AVANCE;
    bandaActiva = true;

  } else if (resultado == "lata") {
    Serial.println("Accion: LATA -> Servo 135° y banda adelante simultaneos");
    
    miServo.write(135);
    bandaAdelante();

    inicioServo = ahora;
    duracionServo = TIEMPO_SERVO;
    servoActivo = true;

    inicioBanda = ahora;
    duracionBanda = TIEMPO_AVANCE;
    bandaActiva = true;

  } else if (resultado == "otro" || resultado == "otros") {
    Serial.println("Accion: OTRO -> Banda en reversa");
    
    miServo.write(90);
    servoActivo = false;

    bandaReversa();
    inicioBanda = ahora;
    duracionBanda = TIEMPO_REVERSA;
    bandaActiva = true;
  }
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50); // Evita esperas largas si llega una línea sin '\n'
  Serial2.begin(115200, SERIAL_8N1, CAM_RX, CAM_TX);

  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  bandaParar();

  miServo.attach(PIN_SERVO);
  miServo.write(90);

  Serial.println("ESP32 Principal listo (modo millis sin bloqueos).");
}

void loop() {
  // 1. Escucha órdenes desde Python primero
  if (Serial.available() > 0) {
    String comando = Serial.readStringUntil('\n');
    procesarResultado(comando);
  }

  // 2. Toma el tiempo DESPUÉS de procesar el comando (evita underflow)
  unsigned long ahora = millis();

  // 3. Control no bloqueante del servomotor
  if (servoActivo && (ahora - inicioServo >= duracionServo)) {
    miServo.write(90);
    servoActivo = false;
    Serial.println("Servo regresado a 90°.");
  }

  // 4. Control no bloqueante de la banda transportadora
  if (bandaActiva && (ahora - inicioBanda >= duracionBanda)) {
    bandaParar();
    bandaActiva = false;
    Serial.println("Banda detenida (ciclo finalizado).");
  }
}