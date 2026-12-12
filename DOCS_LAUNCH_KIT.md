# Launch kit draft — remove before tagging

## Draft release notes: v0.1.0

WirelessUpload provides a browser dashboard for connecting to OTACore-enabled
devices on a local network and installing OTA application firmware.

### Included

- ESP32 and ESP8266 Arduino firmware using WiFiManager provisioning, mDNS,
  device status endpoints, firmware upload, and reboot handling.
- React/Vite dashboard for device status, signal information, sample project
  catalog, sketch editing, build-and-flash, safe `.bin` download/upload, and
  OTA progress/reconnect feedback.
- Node.js API with an Arduino CLI build queue, compiled firmware publishing,
  project metadata, and password-protected publish/delete actions.
- Sample firmware projects and a browser WebSerial installer for initial USB
  provisioning.

### Known limitations

- Only the configured DOIT ESP32 DEVKIT V1 Arduino target is listed as an
  ESP32 build target; hardware verification is not documented. The code also
  includes an ESP8266 generic target. PlatformIO and ESP-IDF are not configured.
- The OTA device endpoint uses HTTP on the local network. The build endpoint
  is unauthenticated, while project publishing/deletion require
  `ADMIN_PASSWORD`. Do not expose these services to the public internet.
- The repository has no MQTT broker, Docker Compose configuration, automated
  test suite, or OTA rollback/checksum verification.
- OTA needs a compatible app binary and an OTA-capable partition layout; the
  initial base firmware must be installed over USB or WebSerial.

## Good first issues

Each command uses the requested labels. Run from a clone authenticated with
`gh`; create the labels in the repository first if they do not already exist.

```sh
gh issue create --title "Add an ESP32-C3 Arduino build target" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: add an explicit ESP32-C3 FQBN and OTA-capable partition guidance; verify Base_Firmware and a sample compile for that target; retain existing ESP32 targets. Relevant files: scripts/build-project-firmware.mjs, build-server/server.js, firmware/OTACore.h, README.md."
```

```sh
gh issue create --title "Add Docker Compose health checks for local development" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: add a Compose-based local development setup for the existing API and dashboard; include meaningful health checks and document startup/shutdown; do not add an MQTT service because this project does not use MQTT. Relevant files: package.json, build-server/server.js, vite.config.js, CONTRIBUTING.md."
```

```sh
gh issue create --title "Add a dashboard dark mode" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: provide a user-selectable dark theme, persist the choice, respect the system preference by default, and check the uploader and admin screens for readable contrast. Relevant files: src/index.css, src/App.jsx, src/views/OTACodeUploader.jsx, src/views/AdminDashboard.jsx."
```

```sh
gh issue create --title "Verify OTA firmware checksums before flashing" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: calculate and compare a documented cryptographic checksum before upload; reject mismatches with a clear error; keep the existing ESP image magic and OTACore signature checks; add tests for valid and invalid checksum cases. Relevant files: src/api/otaService.js, build-server/server.js, firmware/OTACore.h."
```

```sh
gh issue create --title "Add automated tests for build-server API routes" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: add repeatable Node.js tests for project listing, missing or invalid admin authentication, and malformed project input; tests must not require a physical board or modify the checked-in project catalog. Relevant files: build-server/server.js, package.json, build-server/projects.json."
```

```sh
gh issue create --title "Add CI for dashboard checks and firmware compilation" --label "good first issue" --label "help wanted" --label "enhancement" --body "Acceptance criteria: run npm ci, npm run lint, and npm run build in GitHub Actions; add a documented or separately gated Arduino CLI compile check for the configured ESP32 target; do not publish generated binaries from CI. Relevant files: package.json, scripts/build-project-firmware.mjs, .github/workflows/."
```
