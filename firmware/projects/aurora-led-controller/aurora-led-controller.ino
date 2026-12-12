/*
  Aurora LED Controller
  A responsive Wi-Fi LED strip controller with smooth scene transitions.
  Includes OTACore so the board never loses Wi-Fi or OTA capability.
  Wiring: WS2812/NEOPIXEL data on GPIO 4 (see the marketplace pinout).
*/

#include "OTACore.h"
#include <Adafruit_NeoPixel.h>

#if defined(ESP32)
const uint8_t STATUS_LED_PIN = 2;
#elif defined(ESP8266)
const uint8_t STATUS_LED_PIN = LED_BUILTIN;
#endif

const uint8_t LED_DATA_PIN = 4;
const uint16_t LED_COUNT = 30;

Adafruit_NeoPixel strip(LED_COUNT, LED_DATA_PIN, NEO_GRB + NEO_KHZ800);

// ---- Scenes ---------------------------------------------------------------
struct Scene {
  const char* name;
  uint8_t r, g, b;
  uint8_t effect; // 0 = solid, 1 = breathing, 2 = rainbow
};

const Scene SCENES[] = {
  { "aurora",   0,  180, 120, 2 },
  { "warm",     255, 140,  40, 1 },
  { "ocean",      0,   80, 255, 1 },
  { "party",      0,    0,   0, 2 },
  { "off",        0,    0,   0, 0 },
};
const uint8_t SCENE_COUNT = sizeof(SCENES) / sizeof(SCENES[0]);

uint8_t activeScene = 0;
uint16_t effectStep = 0;

void applyScene() {
  const Scene& scene = SCENES[activeScene];
  Serial.print(F("[Aurora] Scene: "));
  Serial.println(scene.name);
}

void setup() {
  Serial.begin(115200);
  pinMode(STATUS_LED_PIN, OUTPUT);
  strip.begin();
  strip.setBrightness(120);
  strip.show();
  OTACore::begin("Aurora LED Controller", "1.0.0");
  applyScene();
}

void loop() {
  OTACore::handle();

  const Scene& scene = SCENES[activeScene];
  effectStep += 1;

  switch (scene.effect) {
    case 0: // solid
      for (uint16_t i = 0; i < LED_COUNT; i += 1) {
        strip.setPixelColor(i, strip.Color(scene.r, scene.g, scene.b));
      }
      break;
    case 1: { // breathing
      const uint8_t breath = (uint8_t)((sin(effectStep * 0.02f) + 1.0f) * 63.5f);
      for (uint16_t i = 0; i < LED_COUNT; i += 1) {
        strip.setPixelColor(i, strip.Color(scene.r * breath / 255, scene.g * breath / 255, scene.b * breath / 255));
      }
      break;
    }
    case 2: { // rainbow
      for (uint16_t i = 0; i < LED_COUNT; i += 1) {
        strip.setPixelColor(i, strip.ColorHSV((i * 6 + effectStep * 2) * 256 / LED_COUNT, 255, 160));
      }
      break;
    }
  }
  strip.show();

  // Rotate scenes slowly so the effect is visible without any control app.
  static uint32_t lastSceneChange = 0;
  if (millis() - lastSceneChange >= 30000) {
    lastSceneChange = millis();
    activeScene = (activeScene + 1) % SCENE_COUNT;
    applyScene();
  }

  digitalWrite(STATUS_LED_PIN, (effectStep / 500) % 2);
  delay(10);
}
