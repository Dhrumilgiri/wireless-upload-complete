$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$configDir = Join-Path $projectRoot '.arduino-cli'
$configFile = Join-Path $configDir 'arduino-cli.yaml'
$cliPathFile = Join-Path $configDir 'arduino-cli-path.txt'

New-Item -ItemType Directory -Force -Path $configDir | Out-Null

$arduinoCli = Get-Command arduino-cli -ErrorAction SilentlyContinue
if (-not $arduinoCli) {
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if (-not $winget) {
    throw 'Arduino CLI is missing and winget is unavailable. Install it from https://arduino.github.io/arduino-cli/latest/installation/'
  }

  Write-Host 'Installing Arduino CLI with winget...'
  winget install --id ArduinoSA.CLI --exact --accept-source-agreements --accept-package-agreements
  $arduinoCli = Get-Command arduino-cli -ErrorAction SilentlyContinue
  if (-not $arduinoCli) {
    $wingetCli = Get-ChildItem `
      -Path (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages') `
      -Filter 'arduino-cli.exe' -Recurse -ErrorAction SilentlyContinue |
      Select-Object -First 1
    if ($wingetCli) {
      $arduinoCli = [pscustomobject]@{ Source = $wingetCli.FullName }
    } else {
      throw 'Arduino CLI was installed, but this terminal cannot find it. Open a new terminal and run this script again.'
    }
  }
}

$arduinoCli.Source | Set-Content -Path $cliPathFile -Encoding UTF8

if (-not (Test-Path $configFile)) {
  & $arduinoCli.Source config init --config-file $configFile
}

& $arduinoCli.Source config set directories.data (Join-Path $configDir 'data') --config-file $configFile
& $arduinoCli.Source config set directories.downloads (Join-Path $configDir 'downloads') --config-file $configFile
& $arduinoCli.Source config set library.enable_unsafe_install true --config-file $configFile
& $arduinoCli.Source core update-index --config-file $configFile
& $arduinoCli.Source core install esp32:esp32 --config-file $configFile
& $arduinoCli.Source lib install "WiFiManager" --config-file $configFile

Write-Host ''
Write-Host 'Arduino CLI, ESP32 Core, and WiFiManager library setup is complete.'
Write-Host "Project configuration: $configFile"
Write-Host 'Start the build server with: npm run build-server'
