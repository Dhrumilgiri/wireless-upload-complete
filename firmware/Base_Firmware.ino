/*
  Base_Firmware
  Flash once over USB. Every later firmware must include OTACore.h and call
  OTACore::begin() and OTACore::handle() to retain wireless update support.

  Version 2.0.0 - Now includes OTACore v2.0 with FreeRTOS Core 0 background task
  on ESP32 for non-blocking OTA server operation.
*/

#include "OTACore.h"

#if defined(ESP32)
const uint8_t OTA_BASE_STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t OTA_BASE_STATUS_LED_PIN = LED_BUILTIN;
#endif

void setup() {
  Serial.begin(115200);
  pinMode(OTA_BASE_STATUS_LED_PIN, OUTPUT);
  digitalWrite(OTA_BASE_STATUS_LED_PIN, LOW);
  OTACore::begin("Base OTA Firmware", "2.0.0");
}

void loop() {
  OTACore::handle();

  static uint32_t lastBlink = 0;
  static bool ledState = false;
  if (millis() - lastBlink >= 1000) {
    lastBlink = millis();
    ledState = !ledState;
    digitalWrite(OTA_BASE_STATUS_LED_PIN, ledState ? HIGH : LOW);
  }
}