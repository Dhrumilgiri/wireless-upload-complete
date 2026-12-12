# WirelessUpload

![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)
![Latest release](https://img.shields.io/github/v/release/Dhrumilgiri/wireless-upload-complete?label=release)
![ESP32](https://img.shields.io/badge/board-ESP32-E7352C?logo=espressif)
![Node.js](https://img.shields.io/badge/API-Node.js-339933?logo=nodedotjs)
![React](https://img.shields.io/badge/dashboard-React-61DAFB?logo=react)

**Flash OTA-capable ESP32 firmware over your local Wi-Fi after a one-time USB setup.**

## Why

Reaching deployed ESP32 devices with a USB cable makes every firmware change a
physical visit. WirelessUpload installs an OTA service once, then sends
validated application `.bin` updates from a browser over the local network.

## Architecture

```mermaid
flowchart LR
  UI["React Dashboard<br/>browser"] -->|"HTTP: build, projects"| API["Node.js API<br/>port 8787"]
  API -->|"Arduino CLI"| CLI["ESP32 firmware compiler"]
  UI -->|"HTTP: /info, /update<br/>local Wi-Fi"| DEVICE["ESP32 + OTACore<br/>port 80"]
  MQTT["MQTT broker<br/>not implemented / not used"]
```

- `src/`: React/Vite dashboard, device status, binary validation and OTA upload.
- `build-server/`: Node.js API, project catalog and firmware build queue.
- `firmware/`: OTACore, base sketch and sample projects.
- `scripts/`: Arduino CLI setup and firmware build scripts.
- `public/firmware/`: OTA installer manifest and downloadable firmware assets.

The browser talks directly to OTACore for status and flashing. There is no MQTT
broker or Docker Compose stack in this repository; OTA uses HTTP on the local
network.

## Demo

> **Media placeholders:** add the recorded demo at `docs/media/ota-flash-demo.gif`
> and dashboard screenshots at `docs/media/dashboard-overview.png`.

## Supported ESP32 board

| Board target | Framework | Status |
| --- | --- | --- |
| DOIT ESP32 DEVKIT V1 (`esp32:esp32:esp32doit-devkit-v1`) | Arduino (Arduino CLI / Arduino IDE) | Experimental |

The repository configures this Arduino build target, but does not include
hardware-test records. No PlatformIO or ESP-IDF project is present. ESP8266
targets also exist in the source/build scripts but are intentionally outside
this ESP32-only table.

## Quickstart (3 steps)

1. **Configure and install.** In PowerShell, from the repository root:

   ```powershell
   npm install
   npm run setup-arduino
   $env:ADMIN_PASSWORD = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   ```

   Keep this PowerShell window for the API in step 2; the setup script installs
   Arduino CLI, the ESP32 core and WiFiManager.

2. **Start the API and dashboard.** In the same window, start the API; in a
   second terminal, start Vite:

   ```powershell
   npm run build-server
   ```

   ```powershell
   npm run dev
   ```

3. **Flash once by USB, then OTA.** In the dashboard's **First-time Setup** tab,
   use **Install via USB** in Chrome or Edge on localhost to install the
   included ESP32 image (this erases the board). Configure Wi-Fi through the
   `ESP-OTA-Setup` portal. Connect to the board's IP or `esp-ota.local`, then
   use **Build & Flash OTA to Board** or select an OTACore-enabled `.bin` and
   choose **Flash Binary OTA**. If using Arduino IDE instead, install its ESP32
   board package and WiFiManager library, then select an OTA-capable partition
   scheme (not “Huge APP / No OTA”) for `firmware/Base_Firmware.ino`.

The build server binds to `127.0.0.1:8787` by default. Do not expose the
unauthenticated build endpoint or the board's HTTP OTA service to the public
internet.

## Roadmap & contributing

See the [roadmap/issues](https://github.com/Dhrumilgiri/wireless-upload-complete/issues),
[CONTRIBUTING.md](CONTRIBUTING.md), and [LICENSE](LICENSE).
