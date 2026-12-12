# WirelessUpload: Master AI Architecture & Step-by-Step Execution Prompt File

**Project:** WirelessUpload — Closed-Source `.bin` Firmware Marketplace, Auto-Wrapping Web Compiler & Local-IP OTA Updater (ESP32 & ESP8266)

---

## PART 1: How to Give This File to Your AI (Instructions for You)

You can use this single Markdown file with **any AI coding assistant** (Claude Code, Cursor, Windsurf, VS Code GitHub Copilot, ChatGPT, Claude Web, or Gemini) to finish your entire project without the AI breaking existing features or writing incomplete placeholder code.

### Workflow A: If You Are Using an IDE AI Agent (Claude Code, Cursor, Windsurf, Copilot Edits)

1. Copy this file (`WirelessUpload_AI_Master_Execution_Prompt.md`) into your project root folder (`D:\wireless-upload-complete\`).
2. Open your AI terminal or agent chat inside the project folder and paste this **Starter Command**:

```text
Read WirelessUpload_AI_Master_Execution_Prompt.md in the root directory completely. Inspect the existing repository files listed in Part 2, acknowledge that you understand the 5 core engineering upgrades required in Part 3, and then execute Phase 1 from Part 4 first. Write complete files with zero placeholders, and wait for my confirmation after Phase 1 before moving to Phase 2.
```

3. After the AI finishes **Phase 1**, test or review the changes, then simply reply:
   * `"Proceed to Phase 2"`
   * `"Proceed to Phase 3"`
   * `"Proceed to Phase 4"`
   * `"Proceed to Phase 5"`

---

### Workflow B: If You Are Using a Web Chat AI (Claude, ChatGPT, or Gemini in Browser)

If your AI does not have direct folder access, do **not** ask it to generate the entire project in one message (it will hit output token limits and cut off your code). Instead:

1. Upload **this `.md` file** (`WirelessUpload_AI_Master_Execution_Prompt.md`) along with your `clean_project1.zip` (or the specific files mentioned in each phase).
2. Paste this **Starter Prompt** first:

```text
Read the attached WirelessUpload_AI_Master_Execution_Prompt.md specification carefully. You are acting as my Senior Embedded IoT (ESP32/ESP8266) and Full-Stack React/Node.js Engineer. Do NOT generate code yet. Confirm that you understand:
1. Everything already built in the project (Part 2),
2. Why raw .bin uploads currently lose Wi-Fi and the 5 exact upgrades needed (Part 3), and
3. That you must always output 100% complete files with zero truncated comments.
Then wait for me to send Phase Prompt 1.
```

3. Once the AI confirms, copy and paste **Phase Prompt 1**, **Phase Prompt 2**, **Phase Prompt 3**, **Phase Prompt 4**, and **Phase Prompt 5** from **Part 4** one by one, saving the generated files into your project after each turn.

---

## PART 2: Complete Project State — What Has Already Been Built (`clean_project1.zip`)

*(For the AI Coding Assistant: Read this section carefully so you know the exact existing codebase structure and do not reinvent or break working functionality.)*

### 1. Core Product Vision
**WirelessUpload** is a full-stack web platform and local OTA firmware tool for **ESP32** and **ESP8266** microcontrollers with three core pillars:

1. **One-Time Base Firmware Onboarding:** A user flashes `Base_Firmware.ino` (either via Arduino IDE or 1-click Chrome/Edge USB WebSerial using `esp-web-tools`) **only once**. The board launches a `WiFiManager` captive portal (`ESP-OTA-Setup`), saves the user's home Wi-Fi credentials in persistent **NVS / EEPROM flash**, prints its local IP address (e.g., `192.168.1.50` / `http://esp-ota.local`), and runs an HTTP OTA server on port 80.
2. **Closed-Source `.bin` Project Marketplace:** The platform creator publishes proprietary hardware projects as compiled `.bin` files alongside a wiring/pinout table. Any user can enter their board's local IP on the website and click **"1-Click OTA Flash"** to install the project wirelessly over Wi-Fi. **Crucially:** The user gets the working hardware project on their board **without ever seeing the creator's `.ino` C++ source code**, AND after the `.bin` is flashed, the board **must remain connected to Wi-Fi with the OTA server active** so the user can flash another project or update via IP again later without plugging in a USB cable.
3. **Custom User Code Studio & `.bin` Uploader:** Users can also write/create their own `.ino` sketch on the website (or upload an `.ino` or `.bin` file from their computer) and flash it wirelessly to their board's IP address—again without ever losing future Wi-Fi OTA capability.

### 2. Current Repository File Structure & What Each File Already Does

| File Path | Current Implementation Status in `clean_project1.zip` |
| :--- | :--- |
| `firmware/OTACore.h` | Single-header library supporting `ESP32` and `ESP8266`. Uses `WiFiManager` (`ESP-OTA-Setup`), starts `MDNS` (`esp-ota.local`), checks `GPIO 0` held for 5s on boot to reset saved Wi-Fi, and runs a port 80 `WebServer` with CORS headers (`Access-Control-Allow-Origin: *`, `Access-Control-Allow-Private-Network: true`). Exposes `GET /info` (`GET /api/status`), `POST /update` (`POST /api/upload`), and `POST /reboot`. |
| `firmware/Base_Firmware.ino` | Initial sketch that includes `OTACore.h`, calls `OTACore::begin("Base OTA Firmware", "1.0.0")`, and blinks the onboard status LED every 1000 ms while calling `OTACore::handle()`. |
| `firmware/projects/*/*.ino` | Three sample closed-source projects (`aurora-led-controller`, `room-sentinel`, `plant-guardian`) that include `OTACore.h`. |
| `public/firmware/*` | Contains `OTACore.h`, `base-firmware-manifest.json`, `Base_Firmware_ESP32.bin` (currently a 4.0 MB merged WebSerial image starting with `0xFF`), `Base_Firmware_ESP8266.bin` (374 KB app binary starting with `0xE9`), and the three compiled project `.bin` files. |
| `build-server/server.js` | Node.js HTTP server on `127.0.0.1:8787`. Provides `GET /api/projects`, `POST /api/projects` (protected by `X-Admin-Password`; requires `ADMIN_PASSWORD` in the server environment), `POST /api/build` (which runs `wrapSketch()` to merge `Base_Firmware.ino` with user `setup()`/`loop()` and compiles via `arduino-cli`), and static `/firmware/*.bin` serving. |
| `build-server/projects.json` | JSON catalog storing published Marketplace projects, metadata, `.bin` paths, and pinout tables. |
| `src/api/otaService.js` | Frontend service handling `pingBoard(ip)` (`GET http://<ip>/info`), `compileSketch()`, `fetchProjectBinary()`, `uploadBinary()` (`XMLHttpRequest` multipart `POST` to `http://<ip>/update` with upload progress and reboot disconnect handling), and `waitForBoard()` polling. |
| `src/views/OTACodeUploader.jsx` | Main React UI with Device Connection Header, Activity Log + Progress Bar, Wiring Pinout Modal, Mixed-Content Help Modal, and 3 tabs: **Marketplace**, **Code Editor** (with `.ino` file load, editor textarea, Build & Flash OTA, Compile & Download Safe `.bin`, and Custom `.bin` dropzone), and **First-time Setup** (with `esp-web-tools` USB installer). |
| `src/views/AdminDashboard.jsx` | Creator Admin view (`#/admin`) allowing password-authenticated upload of a pre-compiled `.bin` file with title, category, board (`ESP32`/`ESP8266`), version, description, and dynamic pinout wiring rows. |
| `scripts/build-project-firmware.mjs` | Node script that compiles the bundled marketplace projects using `arduino-cli` and copies the `.bin` outputs to `firmware/` and `public/firmware/`. |

---

## PART 3: The 5 Core Technical Flaws & Missing Features You Must Solve Now

*(For the AI Coding Assistant: These are the exact reasons why the `.bin` workflow and code creation features are currently incomplete or can brick wireless access. You must fix all 5 across Phases 1–5.)*

### Flaw 1: Why Flashing a `.bin` File Breaks Wi-Fi & Forces USB Recovery
There are **three distinct ways** a `.bin` upload currently loses Wi-Fi on the board:

1. **Uploading an Unwrapped `.bin` File Overwrites `OTACore`:** On ESP32 and ESP8266, there is no separate background OS. Flashing a `.bin` via `Update.write()` completely replaces the firmware in the target application slot (`ota_0` or `ota_1`). If the creator or user exports a normal `.bin` from Arduino IDE **without** `OTACore.h` compiled inside it and uploads that `.bin` via the website, the board boots into the new `.bin` with zero Wi-Fi code and zero `/update` HTTP server—permanently losing wireless access until re-flashed via USB.
2. **Blocking `loop()` Code in Projects Freezes the OTA Server:** Even when `OTACore.h` *is* included in a project, `OTACore::handle()` currently runs only once per `loop()` pass. If a secret project or user sketch contains `delay(2000)`, long NeoPixel/OLED animation loops, or blocking sensor reads inside `loop()`, the HTTP web server on port 80 is starved and times out when the website tries to ping `/info` or upload the next `.bin` to `/update`.
3. **4.0 MB Merged Flash Image vs. `0xE9` OTA Application Binary Confusion:** In `public/firmware/`, `Base_Firmware_ESP32.bin` is a **4.0 MB merged flash image** (padded with `0xFF` at offset `0x0000` for `esp-web-tools` WebSerial USB flashing). If a user downloads `Base_Firmware_ESP32.bin` from the Setup tab and tries to upload it through the OTA `.bin` uploader, ESP32's `Update` library rejects or corrupts the boot slot because OTA updates require an **application partition binary** starting with magic byte `0xE9` (`Base_Firmware.ino.bin`).

**Required Engineering Solution for Flaw 1:**
* **In `firmware/OTACore.h`:**
  1. Embed an explicit, unoptimized ASCII signature constant (`"OTA_CORE_SAFE_V2_SIGNATURE"`) inside the binary so any `.bin` file can be inspected before flashing to prove it contains `OTACore.h`.
  2. On **ESP32** (`#if defined(ESP32)`), spawn a dedicated background **FreeRTOS task** pinned to Core 0 (`xTaskCreatePinnedToCore`) inside `OTACore::begin()` that continuously calls `server().handleClient()` and checks pending reboots every `10 ms`! Make `OTACore::handle()` a safe no-op on ESP32 when the background task is running (using a `bool backgroundTaskRunning()` flag) so calling `OTACore::handle()` in `loop()` never double-invokes the server, while guaranteeing that even if `loop()` has `delay(10000)`, the board **never disconnects from Wi-Fi or misses an OTA update**.
  3. On **ESP8266** (`#elif defined(ESP8266)`), keep `OTACore::handle()` in `loop()` and also register a custom `delay` yield hook or non-blocking handler so `server().handleClient()` is serviced.
* **In `src/api/otaService.js` AND `build-server/server.js`:**
  1. Implement `validateOtaBinary(blobOrBuffer)` that inspects the raw bytes of any `.bin` file before uploading:
     * Check that byte `0 === 0xE9` (if byte `0 === 0xFF` or file size is `>= 3.9 MB`, throw a clear error explaining that this is a full-flash USB WebSerial image, not an OTA app binary).
     * Scan the binary bytes (using `TextDecoder('latin1')` in browser / `buffer.includes()` in Node.js) for `"OTA_CORE_SAFE_V2_SIGNATURE"`, `"--- OTACore Boot ---"`, or `"/api/upload"`.
     * If the signature is missing, **block the OTA upload by default** so the user cannot brick their board's Wi-Fi! Tell them to either upload their `.ino` sketch in the **Code Editor** tab (which automatically wraps their code with `OTACore.h` and compiles a safe `.bin`) or include `#include "OTACore.h"` first.

---

### Flaw 2: Creator Admin Cannot Auto-Compile Secret `.ino` Sketches into Public `.bin` Projects
Right now, `src/views/AdminDashboard.jsx` and `POST /api/projects` in `build-server/server.js` only let the admin upload an already-compiled `.bin` file. If the creator writes a new project in `.ino` format, they have to manually inject `OTACore.h`, open Arduino IDE, export the binary, find the build folder, and upload the `.bin`.

**Required Engineering Solution for Flaw 2:**
* Upgrade `AdminDashboard.jsx` and `POST /api/projects` to support **Two Publishing Modes** for the creator:
  1. **Mode 1: Upload / Paste Secret `.ino` Source Code (Auto-Wrap & Compile to `.bin`):** The admin pastes their `.ino` code or uploads an `.ino` file, selects the target board (`ESP32` or `ESP8266`), enters the project title, version, category, description, and pinout table, and clicks **"Compile Secret .ino & Publish .bin"**. The backend (`build-server/server.js`) automatically wraps the `.ino` with `OTACore.h` (setting the project's exact title and version in `OTACore::begin(title, version)`), compiles it with `arduino-cli` for the chosen board (`ESP32` or `ESP8266`), **deletes the temporary `.ino` source code**, saves only the compiled `.bin` into `firmware/`, and adds the project to `projects.json`!
  2. **Mode 2: Upload Pre-Compiled `.bin` File:** The admin uploads a `.bin` file directly. The server verifies that the `.bin` starts with `0xE9` and contains the `OTACore` signature before publishing it to `projects.json`.
* Also add a **"Manage Published Projects"** list inside `AdminDashboard.jsx` with a **Delete Project** button (`DELETE /api/projects/:id`) and **Update `.bin` / Version** action so the creator can update or remove published projects from the website without hand-editing `projects.json`.

---

### Flaw 3: User "Create File / Upload Own Code" Workflow Is Incomplete & Hardcoded to ESP32
Right now, in `src/views/OTACodeUploader.jsx` and `build-server/server.js`:
* `POST /api/build` hardcodes `const fqbn = process.env.ARDUINO_FQBN || 'esp32:esp32:esp32doit-devkit-v1'`, so users with an **ESP8266** board cannot compile code in the Code Editor!
* Users cannot easily create a new blank file, pick from starter templates (e.g., *Blank OTA Sketch*, *Blink GPIO*, *DHT Sensor Logger*, *Web-Controlled Relay*), or upload their own `.ino` file with automatic target-board matching.
* In `wrapSketch()` inside `build-server/server.js`, if a user's `.ino` code defines helper functions or global `#include` libraries *above* `void setup()`, regex-replacing `setup()` and `loop()` and pasting the user code below `Base_Firmware.ino` works, **except** if the user's code also defines `STATUS_LED_PIN` or `Serial.begin(115200)`, which can cause duplicate symbol errors or re-initialization issues.

**Required Engineering Solution for Flaw 3:**
* Clean up `Base_Firmware.ino` and `wrapSketch()` in `build-server/server.js`:
  * Rename the status LED constant in `Base_Firmware.ino` to `OTA_BASE_STATUS_LED_PIN` (and only blink it in standalone `Base_Firmware.ino`, while wrapped user sketches run `OTACore::begin(title, version)` + `userSetup()` and `OTACore::handle()` + `userLoop()` cleanly without pin conflicts!).
  * Support passing `board` (`"ESP32"` or `"ESP8266"`) in `POST /api/build` and automatically select the matching `fqbn` (`esp32:esp32:esp32doit-devkit-v1` for ESP32, `esp8266:esp8266:generic` for ESP8266), automatically auto-detecting the connected board's type if a board is already connected via IP!
* In `src/views/OTACodeUploader.jsx` (**Code Editor** tab):
  * Add a **"Create New Sketch / Templates"** bar (`New Blank File`, `Upload .ino File`, `Starter Templates` dropdown, and `Target Board: ESP32 / ESP8266` selector).
  * When a user uploads or writes their `.ino` sketch, let them either:
    1. **"Build & Flash OTA to Board"** (compiles into an `OTACore`-wrapped `.bin` and immediately flashes it to `http://<ip>/update`), OR
    2. **"Compile & Download Safe `.bin`"** (downloads the `OTACore`-wrapped `.bin` to their computer so they can flash it anytime later via the `.bin` uploader without losing Wi-Fi!).

---

### Flaw 4: Marketplace Cards Lack Direct Safe `.bin` Download & Base `.bin` Files Need Clear Separation
Users visiting the public website want to either:
1. Click **"1-Click OTA Flash"** on any Marketplace project card to stream the closed-source `.bin` straight to their board's IP over Wi-Fi, OR
2. Download the closed-source `.bin` file (or the initial `Base_Firmware.ino` + `OTACore.h` bundle) so they can flash the initial base code once and then upload downloaded `.bin` files wirelessly via the website.

**Required Engineering Solution for Flaw 4:**
* Add a secondary **"Download .bin"** button next to **"1-Click OTA Flash"** on every Marketplace `ProjectCard` in `src/views/OTACodeUploader.jsx`.
* In the **First-time Setup** tab of `src/views/OTACodeUploader.jsx`, provide:
  1. **Option A: 1-Click Browser USB Install (`esp-web-tools`)** using `/firmware/base-firmware-manifest.json`.
  2. **Option B: Download `Base_Firmware.ino` + `OTACore.h`** (one-click download buttons for both files) with clear copy-paste instructions for Arduino IDE so users can upload the base server sketch once via USB and make their board 100% wireless forever.

---

### Flaw 5: Build Server Concurrency & Public Deployment Readiness
Currently, `build-server/server.js` uses a boolean `buildInProgress = false`. If two requests hit `/api/build` at the same time, the second request immediately fails with `HTTP 409`.

**Required Engineering Solution for Flaw 5:**
* Replace `buildInProgress` in `build-server/server.js` with a sequential async `buildQueue` promise chain (and isolated per-build temporary directories inside `build-server/.workspace/job-<uuid>`) so concurrent user builds or admin `.ino` publishes queue cleanly without colliding or returning `409` errors.

---

## PART 4: Step-by-Step Prompts to Give the AI

*(Copy and paste these prompts one at a time to your AI assistant.)*

---

### PROMPT 1: Upgrade `firmware/OTACore.h`, `firmware/Base_Firmware.ino`, and `public/firmware/OTACore.h` (Non-Blocking FreeRTOS Core 0 + Binary Signature)

```text
Execute Phase 1 from WirelessUpload_AI_Master_Execution_Prompt.md: Upgrade our microcontroller firmware layer so that NO flashed sketch or closed-source .bin can ever freeze the OTA web server or lose Wi-Fi connectivity.

Please output the complete, full code (no placeholders or truncated sections) for:
1. `firmware/OTACore.h` (and copy the exact same content to `public/firmware/OTACore.h`)
2. `firmware/Base_Firmware.ino`

Exact requirements for `OTACore.h`:
- Include an explicit constant string in flash:
  `static const char* signature() { return "OTA_CORE_SAFE_V2_SIGNATURE"; }`
  and reference it inside `handleInfo()` (e.g., include `"otaCore":"v2.0"` in the `/info` JSON response and print `"--- OTACore Boot [OTA_CORE_SAFE_V2_SIGNATURE] ---"` in `begin()`) so the compiler never strips it and our web uploader can verify any `.bin` file before flashing.
- Keep `WiFiManager` auto-connect (`ESP-OTA-Setup` AP with 180s timeout), 5-second `GPIO 0` (`RESET_WIFI_PIN`) boot hold to reset Wi-Fi settings, and `MDNS.begin("esp-ota")`.
- Keep all HTTP endpoints (`/info`, `/api/status`, `/update`, `/api/upload`, `/reboot`) on port 80 with full CORS + Private Network Access headers:
  `Access-Control-Allow-Origin: *`
  `Access-Control-Allow-Methods: GET, POST, OPTIONS`
  `Access-Control-Allow-Headers: *`
  `Access-Control-Allow-Private-Network: true`
- CRITICAL NEW FEATURE FOR ESP32 (`#if defined(ESP32)`):
  Inside `OTACore::begin()`, after `server().begin()`, spawn a background FreeRTOS task pinned to Core 0 (`xTaskCreatePinnedToCore`) with a 4096-byte stack at priority 1 that runs an infinite loop calling `OTACore::serviceClient()` and `vTaskDelay(pdMS_TO_TICKS(10))`.
  Set a static boolean `backgroundTaskActive() = true`.
  When `OTACore::handle()` is called from `loop()` on ESP32, if `backgroundTaskActive()` is true, `OTACore::handle()` should simply return (or `vTaskDelay(1)`) so `server().handleClient()` is never called concurrently from two cores, while ensuring that even if the user's `loop()` has `delay(10000)` or blocking loops, the HTTP OTA server on Core 0 responds immediately!
- On ESP8266 (`#elif defined(ESP8266)`), `OTACore::handle()` directly calls `serviceClient()`.

Exact requirements for `firmware/Base_Firmware.ino`:
- Include `"OTACore.h"`.
- Use `OTA_BASE_STATUS_LED_PIN` (GPIO 2 on ESP32, `LED_BUILTIN` on ESP8266) so it never collides with user sketch variable names.
- Call `OTACore::begin("Base OTA Firmware", "2.0.0")` in `setup()` and `OTACore::handle()` in `loop()` with a 1-second non-blocking status blink.
```

---

### PROMPT 2: Upgrade `build-server/server.js` (Multi-Board Compiler, Queued Builds, & Creator Secret `.ino` to `.bin` Publisher)

```text
Execute Phase 2 from WirelessUpload_AI_Master_Execution_Prompt.md: Upgrade `build-server/server.js` to support queued builds, both ESP32 and ESP8266 compilation, binary signature validation, and automatic secret `.ino` compilation + project management in the Creator API.

Please output the complete, full code for `build-server/server.js` with zero placeholders.

Exact requirements for `build-server/server.js`:
1. **Board / FQBN Resolution:**
   - Support a `board` parameter (`"ESP32"` or `"ESP8266"`) in both `POST /api/build` and `POST /api/projects`.
   - Map `"ESP32"` to `process.env.ARDUINO_FQBN_ESP32 || 'esp32:esp32:esp32doit-devkit-v1'` and `"ESP8266"` to `process.env.ARDUINO_FQBN_ESP8266 || 'esp8266:esp8266:generic'`.
2. **Conflict-Free `wrapSketch(userCode, projectTitle, projectVersion)`:**
   - Do NOT prepend `Base_Firmware.ino` (which has its own LED blink code that could conflict with user pins).
   - Instead, if `userCode` already includes `OTACore.h`, compile `userCode` as-is.
   - Otherwise, rename the user's `void setup()` to `void userSetup()` and `void loop()` to `void userLoop()`, prepend `#include "OTACore.h"`, and append a clean wrapper:
     ```cpp
     void setup() {
       Serial.begin(115200);
       OTACore::begin("PROJECT_TITLE", "PROJECT_VERSION");
       userSetup();
     }
     void loop() {
       OTACore::handle();
       userLoop();
     }
     ```
3. **Sequential Build Queue (No More 409 Conflicts):**
   - Replace the single `buildInProgress` boolean with a `buildQueue` promise chain so concurrent requests to `/api/build` or `/api/projects` wait in line and compile cleanly using an isolated sketch directory per build while still sharing the `.workspace/cache` build cache for speed.
4. **Server-Side Binary Validation (`validateOtaBinaryBuffer(buffer)`):**
   - Check that `buffer.length > 1024` and `buffer[0] === 0xE9`. If `buffer[0] === 0xFF` or `buffer.length >= 3900000`, throw a descriptive 400 error explaining it is a merged USB image, not an OTA app binary.
   - Check that `buffer.includes(Buffer.from('OTA_CORE_SAFE_V2_SIGNATURE')) || buffer.includes(Buffer.from('--- OTACore Boot ---')) || buffer.includes(Buffer.from('/api/upload'))`. If not found, throw a 400 error: `"Uploaded .bin does not contain OTACore.h! Compile via the platform or include OTACore.h so the board will not lose Wi-Fi."`
5. **Upgraded Creator Admin API (`POST /api/projects` & `DELETE /api/projects/:id`):**
   - In `POST /api/projects` (protected by `X-Admin-Password`), allow the admin to submit EITHER:
     a) A compiled `.bin` file in the `firmware` file field (which is validated via `validateOtaBinaryBuffer`), OR
     b) Raw Arduino source code in a `sourceCode` text field (or an `.ino` file in the `firmware` field)! When `.ino` source code is provided, automatically call `buildSketch(sourceCode, title, version, board)` to wrap it with `OTACore.h` and compile it into a `.bin`, write ONLY the resulting `.bin` to `firmware/<slug>-<id>.bin` (never saving or exposing the `.ino` source code!), and save the metadata to `build-server/projects.json`.
   - Add `DELETE /api/projects/:id` (protected by `X-Admin-Password`) so the creator can delete a published project from `projects.json` (and remove its `.bin` if it is not one of the 3 default bundled files).
```

---

### PROMPT 3: Upgrade `src/api/otaService.js` (Client-Side `.bin` Guardrail, Multi-Board Build API, & Admin `.ino`/Delete Support)

```text
Execute Phase 3 from WirelessUpload_AI_Master_Execution_Prompt.md: Upgrade `src/api/otaService.js` to protect boards from unwrapped `.bin` files and support all new Code Studio and Creator Admin features.

Please output the complete, full code for `src/api/otaService.js` with zero placeholders.

Exact requirements for `src/api/otaService.js`:
1. **`validateOtaBinary(blob)` Function:**
   - Read `const bytes = new Uint8Array(await blob.arrayBuffer())`.
   - Verify `bytes.length > 1024`.
   - Verify `bytes[0] === 0xE9`. If `bytes[0] === 0xFF` or `bytes.length >= 3900000`, throw an Error: `'This file is a 4MB full-flash USB image (starts with 0xFF), not an OTA app binary. For wireless OTA, upload an app .bin starting with 0xE9 or compile your .ino in the Code Editor.'`
   - Decode the binary using `new TextDecoder('latin1').decode(bytes)` and check if it includes `'OTA_CORE_SAFE_V2_SIGNATURE'`, `'--- OTACore Boot ---'`, or `'/api/upload'`.
   - If none of those markers are present, throw an Error: `'Blocked to protect your board: This .bin file was compiled WITHOUT OTACore.h! Flashing it would erase Wi-Fi and require a USB cable. Upload your .ino code in the Code Editor tab so we can auto-wrap it with OTACore, or add #include "OTACore.h" before exporting.'`
2. **Integrate `validateOtaBinary(blob)` into `uploadBinary()`:**
   - Unless `allowUnsafe === true` is explicitly passed, automatically run `await this.validateOtaBinary(blob)` at the start of `uploadBinary()` before sending the XHR request to `http://<ip>/update`, logging `'Verified OTACore signature inside binary (0xE9 header OK)...'` via `onLog`.
3. **Starter Sketch Templates (`SKETCH_TEMPLATES`):**
   - Export a `SKETCH_TEMPLATES` array containing 4 ready-to-use templates Users can pick in the Code Editor:
     1) `blank`: "New Blank Sketch" (clean `setup()` and `loop()`)
     2) `blink`: "LED Blinker (Non-Blocking)" (uses `millis()` on GPIO 2)
     3) `serial_ heartbeat`: "Wi-Fi Uptime & Sensor Logger"
     4) `button_relay`: "Smart GPIO Toggle / Relay Controller"
4. **Update `compileSketch({ code, title, version, board, onLog })`:**
   - Pass `board` (`'ESP32'` or `'ESP8266'`) in the JSON body to `POST /api/build`.
5. **Update `publishProject({ password, fields, file, sourceCode })` & Add `deleteProject({ password, id })`:**
   - Support sending `sourceCode` (for auto-compiled secret `.ino` projects) or `file` (`.bin` or `.ino`) in `FormData` to `POST /api/projects`.
   - Add `deleteProject({ password, id })` calling `DELETE ${API_BASE}/api/projects/${id}` with header `'X-Admin-Password': password`.
```

---

### PROMPT 4: Upgrade `src/views/OTACodeUploader.jsx` (Create/Upload Code Studio, Board Selector, Download `.bin` on Cards, & `.ino` Base Setup)

```text
Execute Phase 4 from WirelessUpload_AI_Master_Execution_Prompt.md: Upgrade `src/views/OTACodeUploader.jsx` to deliver the complete Marketplace, Code Studio (Create File / Templates / Upload `.ino` / Board Selector), Validated `.bin` Dropzone, and First-Time Setup experience.

Please output the complete, full code for `src/views/OTACodeUploader.jsx` with zero placeholders.

Exact requirements for `src/views/OTACodeUploader.jsx`:
1. **Marketplace Tab (`ProjectCard` & `Marketplace`):**
   - On each `ProjectCard`, include BOTH:
     a) The primary **"1-Click OTA Flash"** button (flashes the closed-source `.bin` directly to the connected board IP over Wi-Fi), AND
     b) A secondary **"Download .bin"** button (`<a href={project.binUrl} download={`${project.id}.bin`}>`) so users can also download the OTA-protected `.bin` file if they want to flash it manually in the `.bin` uploader tab.
   - If a board is connected and its `board.board` (`ESP32` vs `ESP8266`) does not match `project.board`, show a clear warning toast and prevent flashing a mismatched chip binary.
2. **Code Editor Tab (`CodeEditorTab`) — Full User Code Creation & `.bin` Workflow:**
   - Add a **Toolbar above the Editor** with:
     a) **"New / Template" selector** (`SKETCH_TEMPLATES` from `otaService.js`) so users can create a fresh sketch or load a starter template in 1 click.
     b) **"Upload .ino / .cpp File" button** that loads a local sketch file from their computer into the editor and sets the Sketch Title automatically.
     c) **"Target Board" selector (`ESP32` vs `ESP8266`)** (auto-synced to `board.board` whenever a board is connected via IP).
     d) **"Download .ino" button** so users can save their raw sketch locally.
   - Keep the two primary compiler actions:
     a) **"Build & Flash OTA to Board"** (sends the user's code + selected `board` to `/api/build`, wraps it with `OTACore.h`, compiles it into an OTA-safe `.bin`, and streams it over Wi-Fi to `http://<ip>/update` with auto-reconnect polling).
     b) **"Compile & Download Safe .bin"** (compiles the user's code with `OTACore.h` wrapped inside and downloads the `.bin` file to their computer—so when they upload that `.bin` later, it NEVER loses Wi-Fi!).
   - In the **Custom .bin OTA Upload** dropzone below the editor:
     - When a user selects or drops a `.bin` file, immediately run `otaService.validateOtaBinary(file)`!
     - Show a live green badge (`"Verified OTA-Safe Binary (0xE9 + OTACore detected — Wi-Fi will stay connected)"`) if valid, or a red error banner if the `.bin` is missing `OTACore.h` or is a 4MB merged image, blocking accidental board bricking.
3. **First-Time Setup Tab (`SetupGuide`):**
   - Clearly present both ways a user can turn a brand-new board into a wireless OTA server:
     a) **1-Click Browser USB Install (`esp-web-tools`)** for Chrome/Edge.
     b) **Arduino IDE Base Sketch Package**: Direct download buttons for `Base_Firmware.ino` (served or generated as a downloadable `.ino` Blob) and `OTACore.h` (`/firmware/OTACore.h`) so anyone can upload the base `.ino` once over USB and do all future uploads wirelessly via `.bin` or the Code Editor.
```

---

### PROMPT 5: Upgrade `src/views/AdminDashboard.jsx` & `scripts/build-project-firmware.mjs` (1-Click Secret `.ino` to `.bin` Publisher & Firmware Rebuild)

```text
Execute Phase 5 from WirelessUpload_AI_Master_Execution_Prompt.md: Upgrade `src/views/AdminDashboard.jsx` so I (the creator) can publish closed-source projects either by uploading/pasting my secret `.ino` code (auto-wrapped and compiled into a `.bin` on the server) OR by uploading a validated `.bin` file, and update `scripts/build-project-firmware.mjs` to rebuild all binaries with the new `OTACore.h` v2.0.

Please output the complete, full code for:
1. `src/views/AdminDashboard.jsx`
2. `scripts/build-project-firmware.mjs`

Exact requirements for `src/views/AdminDashboard.jsx`:
- Add a **Publishing Mode Toggle** inside the form:
  - **Mode 1: "Auto-Compile Secret .ino Sketch (Recommended)"** — Gives me a file picker to load my `.ino` file PLUS a code editor textarea where I can paste/edit my secret `.ino` code. When I click **"Compile & Publish Closed-Source .bin"**, it sends `sourceCode` to `POST /api/projects`. The server wraps it with `OTACore.h`, compiles it into a `.bin`, discards the `.ino` source so nobody can ever see my code, and publishes the `.bin` project to the Marketplace!
  - **Mode 2: "Upload Pre-Compiled .bin File"** — Lets me attach a `.bin` file, runs `otaService.validateOtaBinary(file)` in the browser to confirm I didn't forget `OTACore.h`, and uploads it to `POST /api/projects`.
- Below the publish form, add a **"Published Marketplace Projects"** management table that fetches `otaService.getProjects()`, displays each project's Title, Board, Version, and `.bin` URL, and provides a **"Delete"** button (`otaService.deleteProject()`) so I can remove or replace projects directly from the Admin UI.

Exact requirements for `scripts/build-project-firmware.mjs`:
- Ensure it copies the updated `firmware/OTACore.h` into `public/firmware/OTACore.h`, compiles ` aurora-led-controller`, `room-sentinel`, and `plant-guardian`, and also compiles `firmware/Base_Firmware.ino` into `public/firmware/Base_Firmware_ESP32_OTA.bin` (`0xE9` app binary) so all pre-built binaries in the repo carry the v2.0 `OTACore` signature and ESP32 FreeRTOS Core 0 task.
```
