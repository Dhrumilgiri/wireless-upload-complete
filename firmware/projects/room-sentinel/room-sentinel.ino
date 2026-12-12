/*
  Room Sentinel
  A compact environmental monitor for temperature, humidity, and motion
  events. Includes OTACore so the board never loses Wi-Fi or OTA capability.
  Wiring: DHT22 data on GPIO 4, PIR signal on GPIO 27 (see the pinout).
*/

#include "OTACore.h"
#include <DHT.h>

#if defined(ESP32)
const uint8_t STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t STATUS_LED_PIN = LED_BUILTIN;
#endif

const uint8_t DHT_DATA_PIN = 4;
const uint8_t PIR_SIGNAL_PIN = 27;
const uint8_t DHT_TYPE = DHT22;

DHT dht(DHT_DATA_PIN, DHT_TYPE);

float lastTemperature = NAN;
float lastHumidity = NAN;
bool motionActive = false;
uint32_t motionEvents = 0;

void reportReading() {
  Serial.print(F("[Sentinel] Temp: "));
  Serial.print(lastTemperature, 1);
  Serial.print(F(" C  Humidity: "));
  Serial.print(lastHumidity, 1);
  Serial.print(F(" %  Motion: "));
  Serial.println(motionActive ? F("detected") : F("clear"));
}

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  pinMode(PIR_SIGNAL_PIN, INPUT);
  dht.begin();
  OTACore::begin("Room Sentinel", "1.2.0");
  Serial.println(F("[Sentinel] Monitoring started."));
}

void loop() {
  OTACore::handle();

  static uint32_t lastSensorRead = 0;
  if (millis() - lastSensorRead >= 5000) {
    lastSensorRead = millis();
    const float temperature = dht.readTemperature();
    const float humidity = dht.readHumidity();
    if (!isnan(temperature) && !isnan(humidity)) {
      lastTemperature = temperature;
      lastHumidity = humidity;
      reportReading();
    } else {
      Serial.println(F("[Sentinel] Sensor read failed; keeping last values."));
    }
  }

  const bool motion = digitalRead(PIR_SIGNAL_PIN) == HIGH;
  if (motion && !motionActive) {
    motionEvents += 1;
    Serial.print(F("[Sentinel] Motion event #"));
    Serial.println(motionEvents);
  }
  motionActive = motion;

  // Blink pattern: one short blink for clear, double blink for motion.
  static uint32_t lastBlink = 0;
  static bool ledState = false;
  const uint32_t interval = motionActive ? 150 : 1000;
  if (millis() - lastBlink >= interval) {
    lastBlink = millis();
    ledState = !ledState;
    digitalWrite(STATUS_LED_PIN, ledState ? HIGH : LOW);
  }
}
