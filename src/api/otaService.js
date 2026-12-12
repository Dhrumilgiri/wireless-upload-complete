const STORAGE_KEY = 'wireless-upload-device-ip';
export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8787';

export const MARKETPLACE_PROJECTS = [
  {
    id: 'secret-led-controller',
    title: 'Aurora LED Controller',
    board: 'ESP32',
    category: 'Lighting',
    version: '1.0.0',
    description: 'A responsive Wi-Fi LED controller with smooth scene transitions and built-in OTACore listener.',
    binUrl: `${API_BASE}/firmware/aurora-led-controller-esp32.bin`,
    fallbackUrl: '/firmware/aurora-led-controller-esp32.bin',
    pinout: [
      ['LED data', 'GPIO 4'],
      ['Status LED', 'GPIO 2'],
      ['LED power', '5V / VIN'],
      ['LED ground', 'GND'],
    ],
  },
  {
    id: 'room-sentinel',
    title: 'Room Sentinel',
    board: 'ESP32',
    category: 'Sensors',
    version: '1.2.0',
    description: 'A compact environmental monitor for temperature, humidity, and motion events with continuous OTA support.',
    binUrl: `${API_BASE}/firmware/room-sentinel-esp32.bin`,
    fallbackUrl: '/firmware/room-sentinel-esp32.bin',
    pinout: [
      ['DHT data', 'GPIO 4'],
      ['PIR signal', 'GPIO 27'],
      ['Sensor power', '3V3'],
      ['Sensor ground', 'GND'],
    ],
  },
  {
    id: 'plant-guardian',
    title: 'Plant Guardian',
    board: 'ESP8266',
    category: 'Automation',
    version: '1.0.2',
    description: 'Monitors soil moisture and drives a small pump relay for automatic watering with OTACore.',
    binUrl: `${API_BASE}/firmware/plant-guardian-esp8266.bin`,
    fallbackUrl: '/firmware/plant-guardian-esp8266.bin',
    pinout: [
      ['Soil sensor', 'A0'],
      ['Pump relay', 'D1 / GPIO 5'],
      ['Sensor power', '3V3'],
      ['Common ground', 'GND'],
    ],
  },
];

export const DEFAULT_SKETCH_CODE = `// Write your Arduino C++ sketch here!
// The build server automatically wraps your setup() and loop()
// with OTACore so your board NEVER loses Wi-Fi or OTA capability.

const int PIN_LED = 2;

void setup() {
  pinMode(PIN_LED, OUTPUT);
}

void loop() {
  static unsigned long lastToggle = 0;
  if (millis() - lastToggle >= 500) {
    lastToggle = millis();
    digitalWrite(PIN_LED, !digitalRead(PIN_LED));
  }
}
`;

export const SKETCH_TEMPLATES = [
  {
    id: 'blank',
    label: 'New Blank Sketch',
    description: 'Clean setup() and loop() - start from scratch',
    code: `void setup() {
  // Initialize your hardware here
}

void loop() {
  // Your main code runs repeatedly here
}
`,
  },
  {
    id: 'blink',
    label: 'LED Blinker (Non-Blocking)',
    description: 'Blinks onboard LED using millis() - no delay()',
    code: `const int LED_PIN = 2;
unsigned long lastBlink = 0;
const unsigned long BLINK_INTERVAL = 1000;
bool ledState = false;

void setup() {
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
}

void loop() {
  unsigned long now = millis();
  if (now - lastBlink >= BLINK_INTERVAL) {
    lastBlink = now;
    ledState = !ledState;
    digitalWrite(LED_PIN, ledState ? HIGH : LOW);
  }
  // Add other non-blocking code here
}
`,
  },
  {
    id: 'serial_heartbeat',
    label: 'Wi-Fi Uptime & Sensor Logger',
    description: 'Logs uptime and sensor data to Serial every 10 seconds',
    code: `// Example: DHT22 temperature/humidity sensor on GPIO 4
// #include <DHT.h>
// #define DHT_PIN 4
// #define DHT_TYPE DHT22
// DHT dht(DHT_PIN, DHT_TYPE);

unsigned long lastLog = 0;
const unsigned long LOG_INTERVAL = 10000;

void setup() {
  Serial.begin(115200);
  // dht.begin();
  Serial.println(F("Wi-Fi Uptime Logger started"));
}

void loop() {
  unsigned long now = millis();
  if (now - lastLog >= LOG_INTERVAL) {
    lastLog = now;
    unsigned long uptimeSeconds = now / 1000;
    unsigned long hours = uptimeSeconds / 3600;
    unsigned long minutes = (uptimeSeconds % 3600) / 60;
    unsigned long seconds = uptimeSeconds % 60;

    // float temp = dht.readTemperature();
    // float hum = dht.readHumidity();
    // if (!isnan(temp) && !isnan(hum)) {
    //   Serial.printf("Uptime: %02lu:%02lu:%02lu | Temp: %.1f°C | Humidity: %.1f%%\\n",
    //                 hours, minutes, seconds, temp, hum);
    // } else {
    Serial.printf("Uptime: %02lu:%02lu:%02lu | Wi-Fi: Connected\\n", hours, minutes, seconds);
    // }
  }
}
`,
  },
  {
    id: 'button_relay',
    label: 'Smart GPIO Toggle / Relay Controller',
    description: 'Button-controlled relay with debounce and state tracking',
    code: `const int BUTTON_PIN = 0;   // GPIO 0 (BOOT button on most boards)
const int RELAY_PIN = 5;   // GPIO 5 (D1 on ESP8266)

bool relayState = false;
bool lastButtonState = HIGH;
unsigned long lastDebounceTime = 0;
const unsigned long DEBOUNCE_DELAY = 50;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(RELAY_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  Serial.begin(115200);
  Serial.println(F("Smart Relay Controller ready"));
}

void loop() {
  bool reading = digitalRead(BUTTON_PIN);
  if (reading != lastButtonState) {
    lastDebounceTime = millis();
  }
  if ((millis() - lastDebounceTime) > DEBOUNCE_DELAY) {
    if (reading == LOW && lastButtonState == HIGH) {
      // Button pressed (active low)
      relayState = !relayState;
      digitalWrite(RELAY_PIN, relayState ? HIGH : LOW);
      Serial.printf("Relay %s\\n", relayState ? "ON" : "OFF");
    }
    lastButtonState = reading;
  }
  // Add other non-blocking code here (e.g., web server handled by OTACore)
}
`,
  },
];

export function getSavedIp() {
  return localStorage.getItem(STORAGE_KEY) || '';
}

export function saveIp(ip) {
  localStorage.setItem(STORAGE_KEY, ip);
}

function deviceUrl(ip, path) {
  return `http://${ip}${path}`;
}

function createTimeout(ms = 5000) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), ms);
  return { controller, clear: () => window.clearTimeout(timeoutId) };
}

function base64ToBlob(base64) {
  const binaryString = window.atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'application/octet-stream' });
}

export const otaService = {
  async validateOtaBinary(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length < 1024) {
      throw new Error('Binary too small to be a valid OTA firmware (minimum 1 KB)');
    }
    if (bytes[0] !== 0xE9) {
      if (bytes[0] === 0xFF || bytes.length >= 3900000) {
        throw new Error('This file is a 4MB full-flash USB image (starts with 0xFF), not an OTA app binary. For wireless OTA, upload an app .bin starting with 0xE9 or compile your .ino in the Code Editor.');
      }
      throw new Error(`Invalid OTA binary: expected magic byte 0xE9 at offset 0, got 0x${bytes[0].toString(16).toUpperCase().padStart(2, '0')}`);
    }
    const text = new TextDecoder('latin1').decode(bytes);
    const hasSignature = text.includes('OTA_CORE_SAFE_V2_SIGNATURE') ||
                         text.includes('--- OTACore Boot ---') ||
                         text.includes('/api/upload');
    if (!hasSignature) {
      throw new Error('Blocked to protect your board: This .bin file was compiled WITHOUT OTACore.h! Flashing it would erase Wi-Fi and require a USB cable. Upload your .ino code in the Code Editor tab so we can auto-wrap it with OTACore, or add #include "OTACore.h" before exporting.');
    }
    return true;
  },

  async getProjects() {
    const response = await fetch(`${API_BASE}/api/projects`);
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !Array.isArray(body.projects)) {
      throw new Error(body.error || `Project API returned HTTP ${response.status}`);
    }
    return body.projects;
  },

  async publishProject({ password, fields, file, sourceCode }) {
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => formData.append(key, value));
    if (sourceCode) {
      formData.append('sourceCode', sourceCode);
    }
    if (file) {
      formData.append('firmware', file, file.name);
    }
    const response = await fetch(`${API_BASE}/api/projects`, {
      method: 'POST',
      headers: { 'X-Admin-Password': password },
      body: formData,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Project API returned HTTP ${response.status}`);
    return body.project;
  },

  async deleteProject({ password, id }) {
    const response = await fetch(`${API_BASE}/api/projects/${id}`, {
      method: 'DELETE',
      headers: { 'X-Admin-Password': password },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `Delete failed (HTTP ${response.status})`);
    return body;
  },

  async compileSketch({ code, title, version, board, onLog }) {
    onLog('Sending sketch to local build server (wrapping with OTACore.h)...');
    const response = await fetch(`${API_BASE}/api/build`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, title, version, board }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.binary) {
      throw new Error(body.error || `Build failed (HTTP ${response.status})`);
    }
    const blob = base64ToBlob(body.binary);
    onLog(`Compiled successfully (${(blob.size / 1024).toFixed(1)} KB) with OTACore protection.`, 'success');
    return { blob, filename: body.filename || 'WirelessUploadBuild.bin' };
  },

  async pingBoard(ipAddress) {
    const { controller, clear } = createTimeout(5000);
    try {
      const response = await fetch(deviceUrl(ipAddress, '/info'), {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.status !== 'online') {
        throw new Error(`Board returned HTTP ${response.status}`);
      }
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('Connection timed out');
      throw new Error(error.message || 'Board is unreachable');
    } finally {
      clear();
    }
  },

  async fetchProjectBinary(project, onLog) {
    onLog(`Downloading ${project.title} binary...`);
    let response;
    try {
      response = await fetch(project.binUrl);
    } catch {
      if (project.fallbackUrl) {
        response = await fetch(project.fallbackUrl);
      } else {
        throw new Error('Could not reach build server to download binary');
      }
    }
    if (!response.ok && project.fallbackUrl) {
      response = await fetch(project.fallbackUrl);
    }
    if (!response.ok) {
      throw new Error(`Firmware download failed (HTTP ${response.status})`);
    }
    const blob = await response.blob();
    if (blob.size === 0) throw new Error('Firmware download was empty');
    onLog(`Downloaded ${(blob.size / 1024).toFixed(1)} KB.`);
    return { blob, filename: `${project.id}.bin` };
  },

  uploadBinary({ ip, blob, filename, onProgress, onLog, allowUnsafe = false }) {
    return new Promise(async (resolve, reject) => {
      // Validate binary before upload unless explicitly allowed
      if (!allowUnsafe) {
        try {
          await this.validateOtaBinary(blob);
          onLog('Verified OTACore signature inside binary (0xE9 header OK)...', 'success');
        } catch (error) {
          onLog(error.message, 'error');
          reject(error);
          return;
        }
      }

      const request = new XMLHttpRequest();
      const formData = new FormData();
      let uploadProgress = 0;
      let uploadComplete = false;
      formData.append('update', blob, filename);

      request.open('POST', deviceUrl(ip, '/update'));
      request.responseType = 'json';
      request.timeout = 120000;

      request.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          uploadProgress = Math.round((event.loaded / event.total) * 100);
          onProgress(uploadProgress);
          if (uploadProgress >= 100) {
            uploadComplete = true;
          }
        }
      });
      request.upload.addEventListener('loadend', () => {
        uploadComplete = true;
      });
      request.addEventListener('load', () => {
        const response = request.response || {};
        if (request.status >= 200 && request.status < 300) {
          if (response.status === 'success' || response.status === 'rebooting') {
            onLog('Board accepted the firmware and is auto-resetting...', 'success');
            resolve(response);
            return;
          }
        }
        reject(new Error(response.message || `OTA upload failed (HTTP ${request.status})`));
      });
      request.addEventListener('error', () => {
        if (uploadComplete || uploadProgress >= 95) {
          onLog('Connection closed — board is auto-resetting after accepting firmware. This is normal.', 'success');
          resolve({ status: 'success', reconnectRequired: true });
        } else {
          reject(new Error('Network error while uploading firmware'));
        }
      });
      request.addEventListener('timeout', () => {
        if (uploadComplete || uploadProgress >= 95) {
          onLog('Request timed out after upload completed — board likely auto-reset. Checking...', 'success');
          resolve({ status: 'success', reconnectRequired: true });
        } else {
          reject(new Error('OTA upload timed out'));
        }
      });
      request.addEventListener('abort', () => reject(new Error('OTA upload was cancelled')));
      onLog(`Uploading ${filename} to ${ip}...`);
      request.send(formData);
    });
  },

  async waitForBoard(ip, onLog) {
    onLog('Board is auto-resetting... waiting for it to reconnect to Wi-Fi...');
    await new Promise((resolve) => window.setTimeout(resolve, 3000));
    for (let attempt = 1; attempt <= 20; attempt += 1) {
      try {
        const data = await this.pingBoard(ip);
        onLog(`Board is back online (${data.project} · v${data.version}). Auto-reset successful!`, 'success');
        return data;
      } catch {
        onLog(`Waiting for board... attempt ${attempt}/20`);
      }
      await new Promise((resolve) => window.setTimeout(resolve, 2000));
    }
    throw new Error('Firmware flashed, but the board did not reconnect within 45 seconds. Try pressing the reset button on the board manually.');
  },
};

export function normalizeIp(value) {
  return value.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function isValidDeviceAddress(value) {
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)) {
    return value.split('.').every((octet) => Number(octet) <= 255);
  }
  return /^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value);
}