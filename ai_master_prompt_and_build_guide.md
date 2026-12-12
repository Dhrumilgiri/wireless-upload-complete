# AI Master Prompt & Step-by-Step Build Blueprint
**Project Name:** Web-Based OTA Firmware Marketplace & Local IP Updater (ESP32 / ESP8266)

---

## PART 1: How to Use This File with an AI (Instructions for You)

If you try to ask an AI to build the entire firmware library, backend, and frontend all in a single message, it will cut corners or write incomplete code. To get **production-ready, working code**, follow this exact 2-step workflow:

### Step 1: Upload or Paste This File to the AI
Open your AI coding tool (Cursor, Windsurf, Claude, ChatGPT, or Gemini) and attach this `.md` file (or paste the entire contents of **PART 2** below) with the following starter message:

> **Copy-Paste Starter Prompt:**
> *"Read the attached project specification file (`ai_master_prompt_and_build_guide.md`) carefully. You are acting as my Senior Embedded IoT & Full-Stack Web Engineer. Do NOT generate all the code at once. Acknowledge that you understand the project state, the 'Lost OTA' problem, and the 'HTTPS-to-Local-IP' architecture, and then wait for me to trigger **Prompt 1**."*

### Step 2: Run the Phase Prompts One by One
Once the AI replies that it understands the architecture, copy and paste **Prompt 1**, test/save the code it gives you, and then move on to **Prompt 2**, **Prompt 3**, and **Prompt 4** located in **PART 3** of this document.

---

## PART 2: Project Context & Architecture Specification (For the AI to Read)

### 1. Project Vision & Goal
We are building a **Web-Based OTA (Over-The-Air) Firmware Marketplace & Updater** for ESP32 and ESP8266 microcontrollers. 
The platform serves two primary purposes:
1. **Closed-Source `.bin` Project Store:** The creator (admin) publishes cool hardware projects as compiled `.bin` files so users can flash and use them over Wi-Fi **without ever seeing the C++ / `.ino` source code**. Each project card displays required pinouts/wiring diagrams and a "1-Click OTA Flash" button.
2. **Custom User `.bin` Uploader:** Users can also select their own locally compiled `.bin` files from their computer and push them wirelessly to their microcontroller's local IP address (e.g., `192.168.1.50`) via the browser.

### 2. Current State (What Has Already Been Done)
* **Basic Prototype Tested:** We have tested a basic `.ino` sketch on an ESP board that connects to hardcoded Wi-Fi credentials, prints its local IP (`192.168.x.x`), and accepts a `.bin` firmware update over HTTP on a local network.
* **Web Concept Proven:** We verified that sending a `.bin` payload to the board's IP address updates the firmware wirelessly without a USB cable.

### 3. The 3 Core Technical Blockers We Must Solve Now
As you generate code for this project, you **MUST** solve and implement solutions for these three specific issues:

1. **Blocker 1: Losing Wi-Fi & OTA After Flashing a New `.bin` ("Bricking OTA")**
   * *The Cause:* Flashing a `.bin` overwrites the entire application partition, erasing the base Wi-Fi and OTA webserver code.
   * *Required Solution:* We must create a single reusable header library (`OTACore.h`). Every pre-built `.bin` project we compile for our store (and any user `.bin`) will include `#include "OTACore.h"`, call `OTACore::begin("Project Name", "1.0")` in `setup()`, and call `OTACore::handle()` in `loop()`. This guarantees every flashed `.bin` retains Wi-Fi connectivity and the `/update` endpoint for endless future wireless updates.

2. **Blocker 2: Hardcoded Wi-Fi Credentials in `.bin` Files**
   * *The Cause:* Since users download pre-compiled `.bin` files from our website, they cannot edit the code to type their home Wi-Fi `SSID` and `Password`.
   * *Required Solution:* `OTACore.h` must use `WiFiManager` (or NVS/EEPROM storage) so Wi-Fi credentials are saved in the ESP's persistent non-volatile flash memory. When a new `.bin` is flashed, it automatically reads the saved Wi-Fi credentials from NVS/EEPROM and reconnects to the user's router without asking again. If no Wi-Fi is found, it spawns an Access Point (`OTA-Setup-AP`).

3. **Blocker 3: Public Website communicating with a Private Local IP (`192.168.x.x`)**
   * *The Cause:* A cloud backend cannot reach a user's private `192.168.x.x` LAN IP. The browser must act as the bridge!
   * *Required Solution:* 
     * All HTTP endpoints on the ESP board (`/info`, `/update`, `/reboot`) **MUST** include CORS headers:
       * `Access-Control-Allow-Origin: *`
       * `Access-Control-Allow-Methods: GET, POST, OPTIONS`
       * `Access-Control-Allow-Headers: *`
     * The frontend website runs JavaScript (`XMLHttpRequest` / `fetch`) in the **user's browser**. When a user clicks "Flash Project" on a store item, the user's browser fetches the `.bin` file as a `Blob` and `POST`s it via `FormData` directly to `http://<board-ip>/update` while tracking upload progress (`0%` to `100%`).

---

## PART 3: Step-by-Step Prompts to Give the AI

Copy and paste these prompts one at a time into your AI chat after it has read this file.

---

### PROMPT 1: Build the Unbreakable `OTACore.h` Library & Base `.ino` Firmware
*(Copy and paste this to the AI first)*

```text
Execute Phase 1: Write the complete, production-ready Arduino C++ code for our microcontroller firmware architecture (supporting both ESP32 and ESP8266 using `#ifdef ESP32` / `#ifdef ESP8266` macros).

Please generate 3 complete files:
1. `OTACore.h`: A single-header reusable library that includes:
   - WiFiManager integration (automatically connects using saved NVS/EEPROM credentials, or starts a captive portal AP named "ESP-OTA-Setup" if unconfigured).
   - mDNS responder (`http://esp-ota.local`).
   - An HTTP WebServer running on port 80 with full CORS headers (`Access-Control-Allow-Origin: *`, including handling HTTP `OPTIONS` preflight requests).
   - `GET /info`: Returns a JSON object with `{"status": "online", "board": "ESP32/ESP8266", "project": currentProjectName, "version": currentVersion, "ip": localIP, "rssi": WiFi.RSSI()}`.
   - `POST /update`: Accepts a multipart/form-data `.bin` firmware stream using the `Update` library, writes it to flash, sends a JSON success response with CORS headers, and reboots the board.
   - A hardware "Safe Mode / Reset Wi-Fi" check if the BOOT button (GPIO 0) is held for 5 seconds.

2. `Base_Firmware.ino`: The initial sketch users flash once via USB (or WebSerial). It uses `OTACore.h` and runs a built-in diagnostic status blink on the onboard LED.

3. `Example_Secret_Project.ino`: An example project (e.g., an Ultrasonic Radar or Smart LED Controller) showing how I (the platform creator) will wrap my secret code alongside `OTACore.h` and export it as a `.bin` file so it never loses OTA capability after being flashed.
```

---

### PROMPT 2: Build the Frontend Web Application (Marketplace + Local IP OTA Flasher)
*(Copy and paste this to the AI after Prompt 1 is done)*

```text
Execute Phase 2: Build the complete, modern Frontend Web Application for our OTA Firmware Marketplace & Local IP Updater. 

Requirements for the UI & Logic:
1. **Device Connection Header / Sidebar:**
   - Input field for the user's ESP Local IP Address (e.g., `192.168.1.50`), persisted in `localStorage`.
   - "Connect / Ping Board" button that sends a `GET` request to `http://<ip>/info`.
   - Live status badge showing Connected/Disconnected, Board Type (`ESP32` or `ESP8266`), Currently Installed Project Name, Version, and Wi-Fi Signal (RSSI).
   - A collapsible "Troubleshooting Mixed Content (HTTPS -> HTTP)" helper modal explaining how to allow insecure local connections in Chrome/Edge if hosted on HTTPS.

2. **Tab 1: Closed-Source `.bin` Project Marketplace (The Store):**
   - Display a grid of pre-built hardware projects from a clean JSON data structure.
   - Each project card must show: Project Title, Target Board badge (`ESP32` / `ESP8266`), Category, Description, a "View Wiring / Pinout Diagram" modal button (showing a clear pin connection table so users know how to wire sensors without seeing the `.ino` code), and a **"1-Click OTA Flash"** button.
   - **Client-Side Bridge Flashing Logic:** When the user clicks "1-Click OTA Flash", the browser fetches the `.bin` file from the project's `binUrl` as a `Blob`, packages it into `FormData`, and sends it via `XMLHttpRequest` `POST` to `http://<ip>/update` with a real-time animated progress bar (0% to 100%), status logs, and automatic reconnection polling after the board reboots.

3. **Tab 2: Custom `.bin` Uploader ("Bring Your Own Binary"):**
   - Drag-and-drop file zone accepting `.bin` files from the user's computer.
   - Prominent warning banner reminding the user to include `#include "OTACore.h"` in their sketch before compiling, plus a download button to get `OTACore.h`.
   - Real-time upload progress bar pushing the selected local `.bin` file directly to `http://<ip>/update`.

4. **Tab 3: First-Time Setup Guide:**
   - Step-by-step visual onboarding guide showing new users how to flash the initial `Base_Firmware.ino` (or use WebSerial), connect to the `ESP-OTA-Setup` Wi-Fi hotspot, find their board's IP address, and start flashing projects wirelessly.

Write clean, modular, fully functional code with no placeholders.
```

---

### PROMPT 3: Build the Creator Admin Panel & Backend API for Hosting `.bin` Files
*(Copy and paste this to the AI when you want to add a backend to upload and store your `.bin` projects)*

```text
Execute Phase 3: Build the Backend Server (Node.js + Express or Next.js API routes) and Creator Admin Dashboard so I can upload and manage my closed-source `.bin` projects without editing code manually.

Requirements:
1. **Backend Storage & API:**
   - `GET /api/projects`: Returns the list of all available `.bin` projects (title, description, target board, version, pinout table JSON, and public `.bin` download URL).
   - `POST /api/projects` (Admin Protected): Allows me to upload a compiled `.bin` file, enter the project title, description, target board (`ESP32` / `ESP8266`), and dynamic Pinout Wiring Table (e.g., `Sensor Pin -> ESP GPIO Pin`), and saves the `.bin` file to server storage.
   - Static file serving for `/firmware/*.bin` with CORS headers enabled so the frontend browser can fetch the binary as a `Blob`.

2. **Admin Upload UI:**
   - A password-protected Admin page on the website where I can fill out a form, add rows for the Pinout Wiring Table, attach my compiled `.bin` file, and publish it immediately to the public marketplace.
```

---

### PROMPT 4: Add WebSerial Browser USB Flashing (Zero Arduino IDE Required for Users!)
*(Copy and paste this to the AI as your final polish step)*

```text
Execute Phase 4: Upgrade the "First-Time Setup" tab on our website to support direct USB WebSerial flashing using `esp-web-tools` (or `esptool-js`).

Requirements:
- Instead of forcing new users to download Arduino IDE, install libraries, and compile `Base_Firmware.ino` for the first time, host pre-compiled `Base_Firmware_ESP32.bin` and `Base_Firmware_ESP8266.bin` files on our website.
- Embed the WebSerial "Install Base OTA OS via USB" button directly in the First-Time Setup tab.
- When a user plugs a brand-new ESP32/ESP8266 into their computer via USB for the very first time, they can flash our Base OTA Firmware straight from Chrome/Edge in 1 click, configure their Wi-Fi via the captive portal, and immediately use wireless OTA for everything else!
```