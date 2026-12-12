/*
  Plant Guardian (ESP8266)
  Monitors soil moisture and drives a small pump relay for automatic
  watering. Includes OTACore so the board never loses Wi-Fi or OTA support.
  Wiring: soil sensor on A0, pump relay on D1 / GPIO 5 (see the pinout).
*/

#include "OTACore.h"

#if defined(ESP32)
const uint8_t STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t STATUS_LED_PIN = LED_BUILTIN;
#endif

const uint8_t PUMP_RELAY_PIN = 5; // D1 on most ESP8266 boards
const uint16_t SOIL_DRY_THRESHOLD = 620; // analog reading that means "dry"
const uint16_t SOIL_WET_THRESHOLD = 480; // analog reading that means "wet"
const uint32_t WATERING_MS = 4000;       // pump run time per watering cycle
const uint32_t RETRY_COOLDOWN_MS = 60000;

bool pumpRunning = false;
uint32_t pumpStartedAt = 0;
uint32_t lastWateringAt = 0;
uint32_t wateringCycles = 0;

void pump(bool on) {
  // Most relay modules are active-LOW; drive both levels explicitly.
  digitalWrite(PUMP_RELAY_PIN, on ? LOW : HIGH);
  if (on) {
    Serial.println(F("[Guardian] Pump ON"));
  } else {
    Serial.println(F("[Guardian] Pump OFF"));
  }
  pumpRunning = on;
}

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  pinMode(PUMP_RELAY_PIN, OUTPUT);
  pump(false);
  OTACore::begin("Plant Guardian", "1.0.2");
  Serial.println(F("[Guardian] Soil monitoring started."));
}

void loop() {
  OTACore::handle();

  static uint32_t lastReport = 0;
  if (millis() - lastReport >= 10000) {
    lastReport = millis();
    const uint16_t moisture = analogRead(A0);
    Serial.print(F("[Guardian] Soil: "));
    Serial.print(moisture);
    Serial.print(F("  Cycles: "));
    Serial.println(wateringCycles);
  }

  if (pumpRunning) {
    if (millis() - pumpStartedAt >= WATERING_MS) {
      pump(false);
      lastWateringAt = millis();
    }
  } else {
    const uint16_t moisture = analogRead(A0);
    const bool soilDry = moisture >= SOIL_DRY_THRESHOLD;
    const bool cooldownOver = millis() - lastWateringAt >= RETRY_COOLDOWN_MS;
    if (soilDry && cooldownOver) {
      wateringCycles += 1;
      pumpStartedAt = millis();
      pump(true);
    }
  }

  digitalWrite(STATUS_LED_PIN, pumpRunning ? HIGH : LOW);
  delay(20);
}
