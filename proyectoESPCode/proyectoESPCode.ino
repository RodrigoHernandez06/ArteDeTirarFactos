#include <ESP32Servo.h>

// ================= PINES =================
// Motor reductor (ajusta IN2 a 25 si cambiaste el cableado)
const int IN1 = 26;
const int IN2 = 27;

// Servomotor
const int PIN_SERVO = 13;

// Comunicación con ESP32-CAM según tu tabla de pines (RX2=16, TX2=17)
const int CAM_RX = 16;
const int CAM_TX = 17;

// ================= TIEMPOS (en milisegundos) =================
// Ajusta estos valores según el largo y velocidad de tu banda
const int TIEMPO_SERVO   = 500;   // Tiempo para que el servo alcance 0° o 180°
const int TIEMPO_AVANCE  = 2000;  // Tiempo para que el desecho llegue al final de la banda
const int TIEMPO_REVERSA = 1000;  // Tiempo de retroceso para "otros"

Servo miServo;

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

  if (resultado == "botella") {
    Serial.println("Accion: BOTELLA -> Servo 0° y banda adelante");
    miServo.write(45);
    delay(TIEMPO_SERVO);

    bandaAdelante();
    delay(TIEMPO_AVANCE);

    bandaParar();
    miServo.write(90); // Regresa a posicion neutra
    Serial.println("Ciclo BOTELLA finalizado. Servo en 90°.");

  } else if (resultado == "lata") {
    Serial.println("Accion: LATA -> Servo 180° y banda adelante");
    miServo.write(135);
    delay(TIEMPO_SERVO);

    bandaAdelante();
    delay(TIEMPO_AVANCE);

    bandaParar();
    miServo.write(90); // Regresa a posicion neutra
    Serial.println("Ciclo LATA finalizado. Servo en 90°.");

  } else if (resultado == "otro" || resultado == "otros") {
    Serial.println("Accion: OTRO -> Banda en reversa");
    miServo.write(90);
    bandaReversa();
    delay(TIEMPO_REVERSA);

    bandaParar();
    Serial.println("Ciclo OTRO finalizado.");
  }
}

void setup() {
  Serial.begin(115200);                                // Comunicación USB con Python (PC)
  Serial2.begin(115200, SERIAL_8N1, CAM_RX, CAM_TX);   // Comunicación UART2 con ESP32-CAM

  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  bandaParar();

  miServo.attach(PIN_SERVO);
  miServo.write(90); // Posición inicial centrada

  Serial.println("ESP32 Principal listo. Esperando clasificacion desde Python...");
}

void loop() {
  // Escucha órdenes desde Python por USB
  if (Serial.available() > 0) {
    String comando = Serial.readStringUntil('\n');
    procesarResultado(comando);
  }
}