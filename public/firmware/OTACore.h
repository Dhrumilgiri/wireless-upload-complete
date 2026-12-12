#ifndef OTA_CORE_H
#define OTA_CORE_H

#include <Arduino.h>
#include <WiFiManager.h>

#if defined(ESP32)
  #include <WiFi.h>
  #include <WebServer.h>
  #include <ESPmDNS.h>
  #include <Update.h>
  #include <freertos/FreeRTOS.h>
  #include <freertos/task.h>
  using OtaWebServer = WebServer;
  #define OTA_CORE_BOARD "ESP32"
#elif defined(ESP8266)
  #include <ESP8266WiFi.h>
  #include <ESP8266WebServer.h>
  #include <ESP8266mDNS.h>
  #include <Updater.h>
  using OtaWebServer = ESP8266WebServer;
  #define OTA_CORE_BOARD "ESP8266"
#else
  #error "OTACore supports only ESP32 and ESP8266 boards."
#endif

class OTACore {
public:
  // Signature constant - embedded in flash so it cannot be optimized away.
  // Used by web uploaders to verify a .bin contains OTACore before flashing.
  static const char* signature() {
    return "OTA_CORE_SAFE_V2_SIGNATURE";
  }

  static void begin(const char* projectName, const char* version) {
    projectNameStorage() = projectName != nullptr ? projectName : "Unknown Project";
    versionStorage() = version != nullptr ? version : "1.0.0";

    Serial.begin(115200);
    Serial.println();
    Serial.println(F("--- OTACore Boot [OTA_CORE_SAFE_V2_SIGNATURE] ---"));

    pinMode(RESET_WIFI_PIN, INPUT_PULLUP);
    if (resetButtonHeld()) {
      Serial.println(F("BOOT held for 5 seconds; clearing saved Wi-Fi settings."));
      WiFiManager wifiManager;
      wifiManager.resetSettings();
    }

    WiFi.mode(WIFI_STA);
    WiFiManager wifiManager;
    wifiManager.setConfigPortalTimeout(180);
    Serial.println(F("Connecting with saved Wi-Fi settings..."));
    if (!wifiManager.autoConnect(setupApName())) {
      Serial.println(F("Wi-Fi setup portal timed out; restarting."));
      delay(1000);
      ESP.restart();
    }

    Serial.print(F("Wi-Fi connected. IP: "));
    Serial.println(WiFi.localIP());
    if (MDNS.begin(mdnsHostname())) {
      Serial.print(F("mDNS: http://"));
      Serial.print(mdnsHostname());
      Serial.println(F(".local"));
    } else {
      Serial.println(F("mDNS could not be started."));
    }

    registerRoutes();
    server().begin();
    Serial.println(F("OTACore HTTP server listening on port 80."));

    // CRITICAL: On ESP32, spawn a background FreeRTOS task pinned to Core 0
    // that continuously services the HTTP server so even blocking user loop()
    // code never starves the OTA web server.
    #if defined(ESP32)
    if (!backgroundTaskActive()) {
      xTaskCreatePinnedToCore(
        backgroundServiceTask,        // Task function
        "OTACore_BgService",          // Task name
        4096,                         // Stack size (bytes)
        nullptr,                      // Parameters
        1,                            // Priority (low, but runs on Core 0)
        backgroundTaskHandlePtr(),    // Task handle (pointer to TaskHandle_t)
        0                             // Core 0 (the protocol/core 0 handles WiFi/TCP)
      );
      backgroundTaskActive() = true;
      Serial.println(F("OTACore background task started on Core 0 (FreeRTOS)."));
    }
    #endif
  }

  // On ESP32: no-op when background task is running to avoid double-invoking server().
  // On ESP8266: directly services the HTTP client.
  static void handle() {
    #if defined(ESP32)
    if (backgroundTaskActive()) {
      // Background task on Core 0 already calls server().handleClient() every 10ms.
      // Return immediately (or yield) to avoid concurrent access from two cores.
      vTaskDelay(1);
      return;
    }
    // Fallback: if for some reason background task isn't running, service client here.
    serviceClient();
    #elif defined(ESP8266)
    serviceClient();
    #endif

    if (restartPending() && millis() - restartStartedAt() >= RESTART_DELAY_MS) {
      ESP.restart();
    }
  }

  // Public accessor to check if background task is active (ESP32 only)
  static bool backgroundTaskRunning() {
    #if defined(ESP32)
    return backgroundTaskActive();
    #else
    return false;
    #endif
  }

private:
  static constexpr uint8_t RESET_WIFI_PIN = 0;
  static constexpr uint32_t RESET_HOLD_MS = 5000;
  static constexpr uint32_t RESTART_DELAY_MS = 350;

  static const char* setupApName() {
    return "ESP-OTA-Setup";
  }

  static const char* mdnsHostname() {
    return "esp-ota";
  }

  static OtaWebServer& server() {
    static OtaWebServer instance(80);
    return instance;
  }

  static String& projectNameStorage() {
    static String value;
    return value;
  }

  static String& versionStorage() {
    static String value;
    return value;
  }

  static bool& restartPending() {
    static bool value = false;
    return value;
  }

  static uint32_t& restartStartedAt() {
    static uint32_t value = 0;
    return value;
  }

  static bool& updateFailed() {
    static bool value = false;
    return value;
  }

  static String& updateError() {
    static String value;
    return value;
  }

  static size_t& updateBytes() {
    static size_t value = 0;
    return value;
  }

  // ESP32: background task state
  #if defined(ESP32)
  static bool& backgroundTaskActive() {
    static bool value = false;
    return value;
  }
  static TaskHandle_t& backgroundTaskHandle() {
    static TaskHandle_t handle = nullptr;
    return handle;
  }
  // Helper to get address of task handle for xTaskCreatePinnedToCore
  static TaskHandle_t* backgroundTaskHandlePtr() {
    return &backgroundTaskHandle();
  }
  #endif

  static bool beginUpdate() {
  #if defined(ESP32)
    return Update.begin(UPDATE_SIZE_UNKNOWN, U_FLASH);
  #else
    const size_t maxSketchSpace = (ESP.getFreeSketchSpace() - 0x1000) & 0xFFFFF000;
    return Update.begin(maxSketchSpace, U_FLASH);
  #endif
  }

  static String updateErrorString() {
  #if defined(ESP32)
    return Update.errorString();
  #else
    return Update.getErrorString();
  #endif
  }

  static void abortUpdate() {
  #if defined(ESP32)
    Update.abort();
  #else
    Update.end();
  #endif
  }

  static bool resetButtonHeld() {
    if (digitalRead(RESET_WIFI_PIN) != LOW) {
      return false;
    }

    const uint32_t startedAt = millis();
    while (digitalRead(RESET_WIFI_PIN) == LOW) {
      if (millis() - startedAt >= RESET_HOLD_MS) {
        return true;
      }
      delay(25);
    }
    return false;
  }

  static String jsonEscape(const String& input) {
    String escaped;
    escaped.reserve(input.length() + 8);
    for (size_t index = 0; index < input.length(); ++index) {
      const char character = input[index];
      if (character == '"' || character == '\\') {
        escaped += '\\';
      }
      if (character == '\n') {
        escaped += F("\\n");
      } else if (character == '\r') {
        escaped += F("\\r");
      } else {
        escaped += character;
      }
    }
    return escaped;
  }

  static void sendCors() {
    server().sendHeader("Access-Control-Allow-Origin", "*");
    server().sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    server().sendHeader("Access-Control-Allow-Headers", "*");
    server().sendHeader("Access-Control-Allow-Private-Network", "true");
  }

  static void handleOptions() {
    sendCors();
    server().send(204, "text/plain", "");
  }

  static void handleInfo() {
    sendCors();
    String response = F("{\"status\":\"online\",\"board\":\"");
    response += OTA_CORE_BOARD;
    response += F("\",\"project\":\"");
    response += jsonEscape(projectNameStorage());
    response += F("\",\"version\":\"");
    response += jsonEscape(versionStorage());
    response += F("\",\"otaCore\":\"v2.0\",");
    response += F("\"ip\":\"");
    response += WiFi.localIP().toString();
    response += F("\",\"rssi\":");
    response += String(WiFi.RSSI());
    response += '}';
    server().send(200, "application/json", response);
  }

  static void handleUpdateComplete() {
    sendCors();
    if (updateFailed()) {
      abortUpdate();
      server().send(500, "application/json",
                    String(F("{\"status\":\"error\",\"message\":\"")) +
                    jsonEscape(updateError()) + F("\"}"));
      return;
    }

    if (Update.hasError()) {
      const String error = String(F("Firmware update failed: ")) + updateErrorString();
      server().send(500, "application/json",
                    String(F("{\"status\":\"error\",\"message\":\"")) +
                    jsonEscape(error) + F("\"}"));
      return;
    }

    if (server().uri() == "/api/upload") {
      server().send(200, "text/plain", "OK");
    } else {
      server().send(200, "application/json",
                    F("{\"status\":\"success\",\"message\":\"Firmware accepted; rebooting.\"}"));
    }
    restartPending() = true;
    restartStartedAt() = millis();
  }

  static void handleUpdateUpload() {
    HTTPUpload& upload = server().upload();
    switch (upload.status) {
      case UPLOAD_FILE_START:
        updateFailed() = false;
        updateError() = "";
        updateBytes() = 0;
        restartPending() = false;
        Serial.print(F("OTA upload started: "));
        Serial.println(upload.filename);
        if (!beginUpdate()) {
          Update.printError(Serial);
          updateFailed() = true;
          updateError() = String(F("Unable to start update: ")) + updateErrorString();
        }
        break;

      case UPLOAD_FILE_WRITE:
        if (updateFailed()) {
          break;
        }
        if (Update.write(upload.buf, upload.currentSize) != upload.currentSize) {
          Update.printError(Serial);
          updateFailed() = true;
          updateError() = String(F("Unable to write firmware: ")) + updateErrorString();
          break;
        }
        updateBytes() += upload.currentSize;
        break;

      case UPLOAD_FILE_END:
        if (!updateFailed() && !Update.end(true)) {
          Update.printError(Serial);
          updateFailed() = true;
          updateError() = String(F("Unable to finalize firmware: ")) + updateErrorString();
        } else if (!updateFailed()) {
          Serial.print(F("OTA upload complete: "));
          Serial.print(updateBytes());
          Serial.println(F(" bytes."));
        }
        break;

      case UPLOAD_FILE_ABORTED:
        abortUpdate();
        updateFailed() = true;
        updateError() = F("Firmware upload was aborted by the client.");
        Serial.println(updateError());
        break;

      default:
        break;
    }
  }

  static void handleNotFound() {
    sendCors();
    if (server().method() == HTTP_OPTIONS) {
      server().send(204, "text/plain", "");
    } else {
      server().send(404, "application/json", F("{\"status\":\"error\",\"message\":\"Not found\"}"));
    }
  }

  // Core HTTP client servicing routine - called from background task (ESP32) or handle() (ESP8266)
  static void serviceClient() {
    server().handleClient();
  }

  // ESP32: FreeRTOS background task running on Core 0
  #if defined(ESP32)
  static void backgroundServiceTask(void* parameter) {
    (void)parameter;
    for (;;) {
      serviceClient();
      // Small delay to yield to other tasks, but keep server responsive (<10ms)
      vTaskDelay(pdMS_TO_TICKS(10));
    }
  }
  #endif

  static void registerRoutes() {
    server().on("/info", HTTP_GET, handleInfo);
    server().on("/info", HTTP_OPTIONS, handleOptions);
    server().on("/update", HTTP_POST, handleUpdateComplete, handleUpdateUpload);
    server().on("/update", HTTP_OPTIONS, handleOptions);
    server().on("/api/status", HTTP_GET, handleInfo);
    server().on("/api/status", HTTP_OPTIONS, handleOptions);
    server().on("/api/upload", HTTP_POST, handleUpdateComplete, handleUpdateUpload);
    server().on("/api/upload", HTTP_OPTIONS, handleOptions);
    server().on("/reboot", HTTP_POST, []() {
      sendCors();
      server().send(200, "application/json", F("{\"status\":\"rebooting\"}"));
      restartPending() = true;
      restartStartedAt() = millis();
    });
    server().on("/reboot", HTTP_OPTIONS, handleOptions);
    server().onNotFound(handleNotFound);
  }
};

#endif