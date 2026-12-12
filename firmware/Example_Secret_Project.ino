/*
  Example_Secret_Project
  Replace the application section with creator-owned code, then compile this
  sketch as a complete OTA-capable firmware image.
*/

#include "OTACore.h"

#if defined(ESP32)
const uint8_t STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t STATUS_LED_PIN = LED_BUILTIN;
#endif

const uint8_t SENSOR_PIN = 4;

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  pinMode(SENSOR_PIN, INPUT);
  OTACore::begin("Example Secret Project", "1.0.0");
}

void loop() {
  OTACore::handle();

  // Secret application logic belongs here; this is only a harmless example.
  const bool sensorActive = digitalRead(SENSOR_PIN) == HIGH;
  digitalWrite(STATUS_LED_PIN, sensorActive ? HIGH : LOW);
  delay(10);
}
