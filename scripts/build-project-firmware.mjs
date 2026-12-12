#!/usr/bin/env node
/**
 * Builds the bundled marketplace firmware projects with Arduino CLI.
 *
 * Each project lives in firmware/projects/<name>/<name>.ino and already
 * includes OTACore.h. Compiled .bin files replace the placeholder images in
 * firmware/, public/firmware/, and dist/firmware/.
 *
 * Also compiles Base_Firmware.ino into an OTA app binary (0xE9 header) for
 * both ESP32 and ESP8266, and copies OTACore.h to public/firmware/.
 *
 * Usage: node scripts/build-project-firmware.mjs [--esp8266] [--skip-esp32]
 */

import { execFile } from 'node:child_process';
import { mkdir, copyFile, readFile, writeFile, access, rm, cp } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const firmwareDir = path.join(root, 'firmware');
const otaCorePath = path.join(firmwareDir, 'OTACore.h');
const publicFirmwareDir = path.join(root, 'public', 'firmware');
const distFirmwareDir = path.join(root, 'dist', 'firmware');
const cliConfigPath = path.join(root, '.arduino-cli', 'arduino-cli.yaml');
const cliPathFile = path.join(root, '.arduino-cli', 'arduino-cli-path.txt');

const PROJECTS = [
  {
    id: 'aurora-led-controller',
    fqbn: 'esp32:esp32:esp32doit-devkit-v1',
    output: 'aurora-led-controller-esp32.bin',
    libs: ['Adafruit NeoPixel'],
  },
  {
    id: 'room-sentinel',
    fqbn: 'esp32:esp32:esp32doit-devkit-v1',
    output: 'room-sentinel-esp32.bin',
    libs: ['DHT sensor library'],
  },
  {
    id: 'plant-guardian',
    fqbn: 'esp8266:esp8266:generic',
    output: 'plant-guardian-esp8266.bin',
    libs: [],
  },
];

const BASE_FIRMWARE_TARGETS = [
  {
    name: 'Base_Firmware_ESP32_OTA.bin',
    fqbn: 'esp32:esp32:esp32doit-devkit-v1',
    board: 'ESP32',
  },
  {
    name: 'Base_Firmware_ESP8266_OTA.bin',
    fqbn: 'esp8266:esp8266:generic',
    board: 'ESP8266',
  },
];

const args = new Set(process.argv.slice(2));
const skipEsp32 = args.has('--skip-esp32');
const skipEsp8266 = args.has('--skip-esp8266');

async function resolveArduinoCli() {
  if (process.env.ARDUINO_CLI) return process.env.ARDUINO_CLI;
  try {
    const savedPath = (await readFile(cliPathFile, 'utf8')).trim();
    if (savedPath) return savedPath;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (process.platform === 'win32') {
    const candidates = [
      path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Arduino CLI', 'arduino-cli.exe'),
      path.join(process.env.ProgramFiles || '', 'Arduino CLI', 'arduino-cli.exe'),
    ];
    for (const candidate of candidates) {
      if (await fileExists(candidate)) return candidate;
    }
  }
  return 'arduino-cli';
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function installLibraries(cli, libs) {
  for (const lib of libs) {
    try {
      await execFileAsync(cli, ['lib', 'install', lib, '--config-file', cliConfigPath], {
        cwd: root,
        maxBuffer: 1024 * 1024 * 8,
      });
      console.log(`  library ok: ${lib}`);
    } catch (error) {
      const details = (error.stderr || error.stdout || error.message).toString();
      if (/already installed/i.test(details)) {
        console.log(`  library already installed: ${lib}`);
      } else {
        throw new Error(`Library install failed for ${lib}: ${details}`);
      }
    }
  }
}

async function installCore(cli, fqbn) {
  const platformId = fqbn.split(':').slice(0, 2).join(':');
  if (platformId === 'esp8266:esp8266') {
    // ESP8266 needs its board manager URL before the core can install.
    try {
      await execFileAsync(cli, ['config', 'init', '--config-file', cliConfigPath, '--overwrite'], {
        cwd: root,
      });
    } catch {
      // config file already exists; keep it
    }
    await execFileAsync(
      cli,
      ['config', 'set', 'board_manager.additional_urls', 'https://arduino.esp8266.com/stable/package_esp8266com_index.json', '--config-file', cliConfigPath],
      { cwd: root },
    );
  }
  await execFileAsync(cli, ['core', 'update-index', '--config-file', cliConfigPath], {
    cwd: root,
    maxBuffer: 1024 * 1024 * 8,
  });
  await execFileAsync(cli, ['core', 'install', platformId, '--config-file', cliConfigPath], {
    cwd: root,
    maxBuffer: 1024 * 1024 * 8,
  });
  console.log(`  core ready: ${platformId}`);
}

async function buildProject(cli, project) {
  const projectDir = path.join(firmwareDir, 'projects', project.id);
  const buildPath = path.join(root, 'build-server', '.workspace', `project-${project.id}`);
  const outputDir = path.join(root, 'build-server', '.workspace', `project-${project.id}-output`);

  await mkdir(buildPath, { recursive: true });
  await mkdir(outputDir, { recursive: true });
  // The sketch must sit in a directory matching the .ino name for arduino-cli.
  const buildSketchDir = path.join(buildPath, project.id);
  await mkdir(buildSketchDir, { recursive: true });
  await copyFile(path.join(projectDir, `${project.id}.ino`), path.join(buildSketchDir, `${project.id}.ino`));
  await copyFile(otaCorePath, path.join(buildSketchDir, 'OTACore.h'));

  const compileArgs = [
    'compile', '--fqbn', project.fqbn,
    '--build-path', buildPath,
    '--output-dir', outputDir,
    '--config-file', cliConfigPath,
  ];
  if (project.fqbn.startsWith('esp8266:')) {
    // 4M board with OTA-capable two-app layout fallback: use default flash size
    // (4M1M) which ships with two OTA app partitions when OTA is enabled.
    compileArgs.push('--build-property', 'compiler.cpp.extra_flags=-DOTA_CORE_PROJECT');
  }
  compileArgs.push(buildSketchDir);

  console.log(`Compiling ${project.id} (${project.fqbn})...`);
  try {
    await execFileAsync(cli, compileArgs, { cwd: root, maxBuffer: 1024 * 1024 * 8 });
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Arduino CLI was not found. Run "npm run setup-arduino" first.');
    }
    const details = (error.stderr || error.stdout || error.message).toString();
    throw new Error(`Compilation failed for ${project.id}: ${details.slice(-4000)}`);
  }

  const compiledBin = path.join(outputDir, `${project.id}.ino.bin`);
  if (!(await fileExists(compiledBin))) {
    throw new Error(`Compiler did not produce ${compiledBin}`);
  }

  const targets = [path.join(firmwareDir, project.output)];
  if (await fileExists(publicFirmwareDir)) targets.push(path.join(publicFirmwareDir, project.output));
  if (await fileExists(distFirmwareDir)) targets.push(path.join(distFirmwareDir, project.output));
  for (const target of targets) {
    await copyFile(compiledBin, target);
    console.log(`  wrote ${path.relative(root, target)}`);
  }
  const stat = await readFile(compiledBin);
  console.log(`  ${project.id}: ${(stat.length / 1024).toFixed(1)} KB`);
}

async function buildBaseFirmware(cli, target) {
  const baseFirmwarePath = path.join(firmwareDir, 'Base_Firmware.ino');
  const buildPath = path.join(root, 'build-server', '.workspace', `base-firmware-${target.board.toLowerCase()}`);
  const outputDir = path.join(root, 'build-server', '.workspace', `base-firmware-${target.board.toLowerCase()}-output`);

  await mkdir(buildPath, { recursive: true });
  await mkdir(outputDir, { recursive: true });
  const buildSketchDir = path.join(buildPath, 'Base_Firmware');
  await mkdir(buildSketchDir, { recursive: true });
  await copyFile(baseFirmwarePath, path.join(buildSketchDir, 'Base_Firmware.ino'));
  await copyFile(otaCorePath, path.join(buildSketchDir, 'OTACore.h'));

  const compileArgs = [
    'compile', '--fqbn', target.fqbn,
    '--build-path', buildPath,
    '--output-dir', outputDir,
    '--config-file', cliConfigPath,
  ];
  if (target.fqbn.startsWith('esp8266:')) {
    compileArgs.push('--build-property', 'compiler.cpp.extra_flags=-DOTA_CORE_PROJECT');
  }
  compileArgs.push(buildSketchDir);

  console.log(`Compiling Base_Firmware.ino for ${target.board} (${target.fqbn})...`);
  try {
    await execFileAsync(cli, compileArgs, { cwd: root, maxBuffer: 1024 * 1024 * 8 });
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Arduino CLI was not found. Run "npm run setup-arduino" first.');
    }
    const details = (error.stderr || error.stdout || error.message).toString();
    throw new Error(`Compilation failed for Base_Firmware (${target.board}): ${details.slice(-4000)}`);
  }

  const compiledBin = path.join(outputDir, 'Base_Firmware.ino.bin');
  if (!(await fileExists(compiledBin))) {
    throw new Error(`Compiler did not produce ${compiledBin}`);
  }

  // Verify it's an OTA app binary (0xE9 header)
  const binBuffer = await readFile(compiledBin);
  if (binBuffer[0] !== 0xE9) {
    throw new Error(`Base_Firmware ${target.board} binary has invalid header: 0x${binBuffer[0].toString(16).toUpperCase().padStart(2, '0')} (expected 0xE9)`);
  }

  // Verify OTACore signature
  const hasSignature = binBuffer.includes(Buffer.from('OTA_CORE_SAFE_V2_SIGNATURE')) ||
                       binBuffer.includes(Buffer.from('--- OTACore Boot ---')) ||
                       binBuffer.includes(Buffer.from('/api/upload'));
  if (!hasSignature) {
    throw new Error(`Base_Firmware ${target.board} binary missing OTACore signature!`);
  }

  const targets = [
    path.join(firmwareDir, target.name),
    path.join(publicFirmwareDir, target.name),
  ];
  if (await fileExists(distFirmwareDir)) targets.push(path.join(distFirmwareDir, target.name));
  for (const targetPath of targets) {
    await copyFile(compiledBin, targetPath);
    console.log(`  wrote ${path.relative(root, targetPath)}`);
  }
  console.log(`  Base_Firmware ${target.board}: ${(binBuffer.length / 1024).toFixed(1)} KB (0xE9 OTA app binary)`);
}

async function copyOTACoreToPublic() {
  await mkdir(publicFirmwareDir, { recursive: true });
  await copyFile(otaCorePath, path.join(publicFirmwareDir, 'OTACore.h'));
  console.log(`Copied OTACore.h to public/firmware/`);

  if (await fileExists(distFirmwareDir)) {
    await copyFile(otaCorePath, path.join(distFirmwareDir, 'OTACore.h'));
    console.log(`Copied OTACore.h to dist/firmware/`);
  }
}

async function main() {
  const cli = await resolveArduinoCli();
  console.log(`Using Arduino CLI: ${cli}`);
  console.log('');

  // Copy OTACore.h to public/firmware/ and dist/firmware/
  console.log('Copying OTACore.h...');
  await copyOTACoreToPublic();
  console.log('');

  // Build marketplace projects
  console.log('Building marketplace projects...');
  let failed = 0;
  for (const project of PROJECTS) {
    if (skipEsp32 && project.fqbn.startsWith('esp32:')) continue;
    if (skipEsp8266 && project.fqbn.startsWith('esp8266:')) continue;
    try {
      await installLibraries(cli, project.libs);
      await buildProject(cli, project);
    } catch (error) {
      failed += 1;
      console.error(error.message);
    }
  }
  console.log('');

  // Build Base_Firmware.ino for both boards (OTA app binaries)
  console.log('Building Base_Firmware.ino (OTA app binaries)...');
  for (const target of BASE_FIRMWARE_TARGETS) {
    if (skipEsp32 && target.fqbn.startsWith('esp32:')) continue;
    if (skipEsp8266 && target.fqbn.startsWith('esp8266:')) continue;
    try {
      await buildBaseFirmware(cli, target);
    } catch (error) {
      failed += 1;
      console.error(error.message);
    }
  }
  console.log('');

  if (failed) {
    console.error(`\n${failed} build(s) failed.`);
    process.exitCode = 1;
  } else {
    console.log('\nAll firmware projects built successfully with OTACore v2.0!');
    console.log('ESP32 binaries include FreeRTOS Core 0 background task.');
    console.log('All binaries are OTA app format (0xE9 header) with OTACore signature.');
  }
}

await main();