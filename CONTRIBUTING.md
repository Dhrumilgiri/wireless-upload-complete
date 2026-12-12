# Contributing

Thanks for helping improve WirelessUpload. For substantial changes, open an
issue first so the scope and hardware assumptions can be discussed.

## Local development

1. Install Node.js and npm, then run `npm install`.
2. On Windows, run `npm run setup-arduino` to install Arduino CLI, the ESP32
   core and WiFiManager. On other platforms, install Arduino CLI and the
   required board core/library manually; the setup script is Windows-specific.
3. Set `ADMIN_PASSWORD` in the environment of the terminal that will run the
   API. For example, in PowerShell:

   ```powershell
   $env:ADMIN_PASSWORD = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
   npm run build-server
   ```

4. In another terminal, run `npm run dev`. The dashboard uses the API at
   `http://127.0.0.1:8787` by default. Set `VITE_API_BASE_URL` before starting
   Vite only when the API is at another origin.

The API binds to localhost by default. Do not expose it or the device's HTTP
OTA endpoint to the public internet. The repository has no MQTT or Docker
service.

## Branches, pull requests, and commits

- Create focused branches such as `feat/ota-checksum` or `fix/admin-auth`.
- Keep pull requests scoped, explain user-visible changes, and link related
  issues.
- Use Conventional Commit-style subjects, for example `feat: verify OTA image
  checksums`, `fix: remove default admin credential`, or `docs: clarify board
  support`.
- Include the test/build results and identify any board and partition scheme
  used. If hardware testing was not possible, say so explicitly.

## Testing safely

- Run `npm run lint` and `npm run build` for dashboard or API changes.
- There is no automated test script in `package.json` yet.
- Firmware sources target Arduino. `node scripts/build-project-firmware.mjs
  --skip-esp8266` builds the configured ESP32 examples and base image when
  Arduino CLI and the required libraries are available. The script writes
  binaries into `firmware/` and `public/firmware/`; review those generated
  files before including them in a pull request.
- Test OTA changes on a spare board first. Keep USB recovery available, use an
  OTA-capable partition layout, and verify Wi-Fi reconnects after reboot. Do
  not test experimental images on deployed devices or interrupt power during
  flashing.
- Never commit Wi-Fi credentials, admin passwords, private keys, or device
  details. Use environment variables for local configuration and check the
  final diff for generated artifacts and secrets.
