#!/usr/bin/env node
/**
 * Generate ESP32 Base Firmware OTA Binary
 *
 * This script compiles the Base_Firmware.ino via the local build server
 * to produce an OTA app binary (0xE9 header) suitable for WebSerial flashing.
 *
 * Prerequisites:
 * 1. Build server running: npm run build-server
 * 2. Arduino CLI installed and configured: npm run setup-arduino
 *
 * Usage: node scripts/generate-base-ota-binary.js
 */

import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BUILD_SERVER_URL = 'http://127.0.0.1:8787';
const BASE_FIRMWARE_PATH = path.join(__dirname, '..', 'firmware', 'Base_Firmware.ino');
const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'firmware');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'Base_Firmware_ESP32_OTA.bin');

async function readFile(filePath) {
  return fs.promises.readFile(filePath, 'utf8');
}

async function writeFile(filePath, data) {
  return fs.promises.writeFile(filePath, data);
}

function postJson(url, body) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const data = JSON.stringify(body);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
      },
    };

    const req = http.request(options, (res) => {
      let responseData = '';
      res.on('data', (chunk) => { responseData += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(responseData);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.error || `HTTP ${res.statusCode}`));
          }
        } catch (e) {
          reject(new Error(`Invalid JSON response: ${responseData}`));
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function base64ToBuffer(base64) {
  return Buffer.from(base64, 'base64');
}

async function checkBuildServer() {
  try {
    const response = await fetch(`${BUILD_SERVER_URL}/api/projects`);
    return response.ok;
  } catch {
    return false;
  }
}

async function main() {
  console.log('🔧 Generating ESP32 Base Firmware OTA Binary\n');

  // Check build server
  console.log('📡 Checking build server...');
  const serverOk = await checkBuildServer();
  if (!serverOk) {
    console.error('❌ Build server not responding at', BUILD_SERVER_URL);
    console.error('   Please start it first: npm run build-server');
    process.exit(1);
  }
  console.log('✅ Build server is running\n');

  // Read base firmware source
  console.log('📖 Reading Base_Firmware.ino...');
  const sketchCode = await readFile(BASE_FIRMWARE_PATH);
  console.log(`✅ Loaded ${sketchCode.length} characters\n`);

  // Compile via build server
  console.log('🔨 Compiling via build server (this may take 30-60 seconds)...');
  console.log('   Board: ESP32 (esp32:esp32:esp32doit-devkit-v1)');

  const startTime = Date.now();
  const result = await postJson(`${BUILD_SERVER_URL}/api/build`, {
    code: sketchCode,
    title: 'Base OTA Firmware',
    version: '2.0.0',
    board: 'ESP32',
  });
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`✅ Compiled in ${elapsed}s\n`);

  // Save binary
  console.log('💾 Saving OTA binary...');
  const binaryBuffer = base64ToBuffer(result.binary);
  await writeFile(OUTPUT_FILE, binaryBuffer);
  console.log(`✅ Saved ${(binaryBuffer.length / 1024).toFixed(1)} KB to ${OUTPUT_FILE}\n`);

  // Verify header
  const header = binaryBuffer.slice(0, 4).toString('hex').toUpperCase();
  console.log('🔍 Binary header check:');
  console.log(`   First 4 bytes: ${header}`);
  if (header.startsWith('E9')) {
    console.log('   ✅ Valid OTA app binary (0xE9 header)');
  } else if (header.startsWith('FF')) {
    console.log('   ⚠️  Full flash image (0xFF header) - not suitable for WebSerial');
  } else {
    console.log('   ❓ Unknown format');
  }

  // Check for OTACore signature
  const text = binaryBuffer.toString('latin1');
  const hasOTACore = text.includes('OTA_CORE_SAFE_V2_SIGNATURE') ||
                     text.includes('--- OTACore Boot ---') ||
                     text.includes('/api/upload');
  console.log(`   OTACore signature: ${hasOTACore ? '✅ Found' : '❌ Missing'}`);

  console.log('\n🎉 Done! The OTA binary is ready for WebSerial flashing.');
  console.log('\n📋 Next steps:');
  console.log('   1. The manifest (public/firmware/base-firmware-manifest.json) already points to this file');
  console.log('   2. Restart the dev server: npm run dev');
  console.log('   3. Go to Setup tab → "Install Base OTA OS via USB" should now work');
}

main().catch((err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});