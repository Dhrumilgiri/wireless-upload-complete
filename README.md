# WirelessUpload

WirelessUpload is a Vite web app that sends compiled ESP32 firmware to the
`Base_Firmware.ino` OTA server over Wi-Fi.

## One-time board setup

1. Open `firmware/Base_Firmware.ino` in Arduino IDE.
2. Select an ESP32 board and a partition scheme with two OTA-capable app
   partitions. Do not use **Huge APP (3MB No OTA/1MB SPIFFS)**. **Minimal
   SPIFFS (1.9MB APP with OTA)** is one suitable option.
3. Upload the sketch once over USB.
4. Open Serial Monitor at 115200 baud and note the board IP. If the configured
   Wi-Fi cannot be joined, connect to `WirelessUpload-ESP32` and use
   `192.168.4.1`.

## Uploading firmware

The ESP32 OTA endpoint accepts a compiled application binary. The project also
supports automatic builds: the local build server combines the maintained OTA
base with the sketch before compiling, so every uploaded firmware retains the
OTA service.

### Automatic build mode

On Windows, install Arduino CLI and the ESP32 board package with:

```bash
npm run setup-arduino
```

The setup script installs the `arduino-cli` executable with `winget` if it is
missing. It stores the CLI configuration and ESP32 board package under the
project's `.arduino-cli\` directory. The executable itself is installed by
Windows and should not be copied into the project or committed to source
control.

If `winget` is unavailable, install Arduino CLI from the official page:
https://arduino.github.io/arduino-cli/latest/installation/

After setup, keep the build server running in one terminal:

```bash
npm run build-server
```

If the browser still shows `spawn arduino-cli ENOENT`, stop the existing build
server, run `npm run setup-arduino` again, and start `npm run build-server` in a
new terminal. The setup saves the exact Windows executable path in
`.arduino-cli\arduino-cli-path.txt`.

In another terminal, run the web app:

```bash
npm run dev
```

Then use **Code Editor** and click **Build & Flash OTA**.

### Creator project publishing

The build server also provides the creator project API:

- `GET /api/projects` lists published project metadata.
- `POST /api/projects` accepts a protected multipart upload.
- `GET /firmware/*.bin` serves published binaries with CORS enabled.

Set the admin password before starting the server:

```powershell
$env:ADMIN_PASSWORD = "use-a-long-random-password"
$env:BUILD_SERVER_HOST = "0.0.0.0" # Use this only when the API must be reachable remotely.
npm run build-server
```

Open the frontend and choose **Creator admin**. The dashboard sends the
password in an `X-Admin-Password` header; it is never stored in project
metadata. Published metadata is stored in `build-server/projects.json` and
uploaded binaries are stored in `firmware/`.

If the frontend and API are not on the same origin, set
`VITE_API_BASE_URL` to the API's public origin before building the frontend.

The first build can take longer while Arduino prepares the ESP32 core. Later
builds reuse the project-local build cache in `build-server\.workspace\cache`.
The uploader shows the current compile and OTA upload stages with progress.

### Manual binary mode

Alternatively, you can upload a prebuilt binary in **Binary (.bin)** mode. That
binary must already include the OTA base; a normal Arduino export containing
only the user sketch will replace the OTA service and require USB recovery.

1. Start the web app with `npm run dev`.
2. Enter the board IP in the uploader.
3. Click the refresh button and confirm the board is online.
4. Open **Binary (.bin)** mode, select the wrapped `.bin`, and click
   **Flash Binary OTA**.

The firmware validates and finalizes the image before rebooting. Do not remove
power while the upload is in progress.

## Development

```bash
npm install
npm run dev
npm run build
npm run lint
```
