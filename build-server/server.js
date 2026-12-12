import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { access, mkdir, readFile, rename, stat, unlink, writeFile, rm } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Busboy from 'busboy';

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspace = path.join(root, 'build-server', '.workspace');
const baseFirmwarePath = path.join(root, 'firmware', 'Base_Firmware.ino');
const otaCorePath = path.join(root, 'firmware', 'OTACore.h');
const firmwareDir = path.join(root, 'firmware');
const projectsPath = path.join(root, 'build-server', 'projects.json');
const cliConfigPath = path.join(root, '.arduino-cli', 'arduino-cli.yaml');
const cliPathFile = path.join(root, '.arduino-cli', 'arduino-cli-path.txt');
const port = Number(process.env.BUILD_SERVER_PORT || 8787);
const host = process.env.BUILD_SERVER_HOST || '127.0.0.1';
const fqbnEsp32 = process.env.ARDUINO_FQBN_ESP32 || 'esp32:esp32:esp32doit-devkit-v1';
const fqbnEsp8266 = process.env.ARDUINO_FQBN_ESP8266 || 'esp8266:esp8266:generic';
const adminPassword = process.env.ADMIN_PASSWORD || '';
const maxFirmwareBytes = 50 * 1024 * 1024;

// Sequential build queue - replaces the old boolean buildInProgress
let buildQueue = Promise.resolve();

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Content-Type': 'application/json',
  });
  response.end(JSON.stringify(payload));
}

function sendText(response, status, body, contentType = 'text/plain') {
  response.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Content-Type': contentType,
  });
  response.end(body);
}

function resolveFqbn(board) {
  if (board === 'ESP32') return fqbnEsp32;
  if (board === 'ESP8266') return fqbnEsp8266;
  throw new Error(`Unknown board: ${board}. Must be ESP32 or ESP8266.`);
}

function wrapSketch(userCode, projectTitle = 'Custom Web Sketch', projectVersion = '1.0.0') {
  // If user already included OTACore.h directly, compile as-is
  if (/#include\s+["<]OTACore\.h[">]/.test(userCode)) {
    return userCode;
  }

  // Rename user's setup() to userSetup() and loop() to userLoop()
  const userSetup = userCode.replace(/^\s*void\s+setup\s*\(\s*\)\s*\{/m, 'void userSetup() {');
  const userLoop = userSetup.replace(/^\s*void\s+loop\s*\(\s*\)\s*\{/m, 'void userLoop() {');

  if (userLoop === userCode || !/\bvoid\s+userSetup\s*\(/.test(userLoop) || !/\bvoid\s+userLoop\s*\(/.test(userLoop)) {
    throw new Error('Your sketch must define both void setup() and void loop()');
  }

  // Prepend OTACore.h and append clean wrapper
  return `#include "OTACore.h"

${userLoop}

void setup() {
  Serial.begin(115200);
  OTACore::begin(${JSON.stringify(projectTitle)}, ${JSON.stringify(projectVersion)});
  userSetup();
}

void loop() {
  OTACore::handle();
  userLoop();
}
`;
}

async function readRequest(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 512 * 1024) {
      throw new Error('Sketch is too large (maximum 512 KB)');
    }
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function loadProjects() {
  try {
    const raw = await readFile(projectsPath, 'utf8');
    const projects = JSON.parse(raw);
    if (!Array.isArray(projects)) throw new Error('Project metadata must be an array');
    return projects;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function saveProjects(projects) {
  const temporaryPath = `${projectsPath}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(projects, null, 2)}\n`, 'utf8');
  await rename(temporaryPath, projectsPath);
}

function queueProjectWrite(operation) {
  const next = projectWriteQueue.then(operation, operation);
  projectWriteQueue = next.catch(() => {});
  return next;
}

let projectWriteQueue = Promise.resolve();

function adminPasswordMatches(request) {
  const supplied = request.headers['x-admin-password'];
  if (!adminPassword || typeof supplied !== 'string') return false;
  const configuredHash = createHash('sha256').update(adminPassword).digest();
  const suppliedHash = createHash('sha256').update(supplied).digest();
  return configuredHash.equals(suppliedHash);
}

function requireAdminPassword(request, response) {
  if (!adminPassword) {
    sendJson(response, 503, { error: 'Admin actions are disabled. Set ADMIN_PASSWORD before starting the build server.' });
    return false;
  }
  if (!adminPasswordMatches(request)) {
    sendJson(response, 401, { error: 'Invalid admin password' });
    return false;
  }
  return true;
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'project';
}

function parsePinout(value) {
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('Pinout must be valid JSON');
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 100) {
    throw new Error('Pinout must contain between 1 and 100 rows');
  }
  return parsed.map((row) => {
    if (!Array.isArray(row) || row.length !== 2 ||
        typeof row[0] !== 'string' || typeof row[1] !== 'string' ||
        !row[0].trim() || !row[1].trim()) {
      throw new Error('Each pinout row must contain a component pin and a board pin');
    }
    return [row[0].trim().slice(0, 120), row[1].trim().slice(0, 120)];
  });
}

function parseProjectFields(fields) {
  const title = fields.title?.trim();
  const description = fields.description?.trim();
  const board = fields.board?.trim();
  const category = (fields.category || 'IoT Project').trim().slice(0, 48);
  const version = fields.version?.trim();
  if (!title || title.length > 100) throw new Error('Title is required and must be at most 100 characters');
  if (!description || description.length > 2000) throw new Error('Description is required and must be at most 2000 characters');
  if (!['ESP32', 'ESP8266'].includes(board)) throw new Error('Board must be ESP32 or ESP8266');
  if (!version || version.length > 40) throw new Error('Version is required and must be at most 40 characters');
  return { title, description, board, category, version, pinout: parsePinout(fields.pinout || '[]') };
}

// Default bundled project filenames that should not be deleted
const BUNDLED_PROJECT_FILENAMES = new Set([
  'aurora-led-controller-esp32.bin',
  'room-sentinel-esp32.bin',
  'plant-guardian-esp8266.bin',
]);

function readMultipart(request) {
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({
        headers: request.headers,
        limits: { fileSize: maxFirmwareBytes, files: 1, fields: 12 },
      });
    } catch (error) {
      reject(error);
      return;
    }

    const fields = {};
    let uploadPath;
    let uploadName;
    let fileWritePromise = Promise.resolve();
    let settled = false;
    const fail = (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    };

    parser.on('field', (name, value) => {
      fields[name] = value;
    });
    parser.on('file', (name, file, info) => {
      if (name !== 'firmware' || uploadPath) {
        file.resume();
        fail(new Error('Exactly one firmware file field named "firmware" is required'));
        return;
      }
      uploadName = info.filename;
      uploadPath = path.join(workspace, `project-upload-${randomUUID()}.bin`);
      const output = createWriteStream(uploadPath, { flags: 'wx' });
      fileWritePromise = new Promise((fileResolve, fileReject) => {
        file.on('limit', () => fileReject(new Error(`Firmware exceeds ${maxFirmwareBytes / 1024 / 1024} MB`)));
        file.on('error', fileReject);
        output.on('error', fileReject);
        output.on('close', fileResolve);
      });
      file.pipe(output);
    });
    parser.on('error', fail);
    parser.on('finish', async () => {
      if (settled) return;
      try {
        await fileWritePromise;
        if (!uploadPath || !uploadName) throw new Error('A firmware .bin file is required');
        if (!uploadName.toLowerCase().endsWith('.bin')) throw new Error('Only .bin firmware files are accepted');
        settled = true;
        resolve({ fields, uploadPath });
      } catch (error) {
        fail(error);
      }
    });
    request.on('error', fail);
    request.pipe(parser);
  });
}

function publicProject(project, request) {
  const protocol = request.headers['x-forwarded-proto'] || 'http';
  const reqHost = request.headers.host || `127.0.0.1:${port}`;
  return {
    ...project,
    category: project.category || 'Hardware',
    binUrl: `${protocol}://${reqHost}${project.path}`,
  };
}

async function listProjects(request) {
  const projects = await loadProjects();
  return projects.map((project) => publicProject(project, request));
}

// Server-side binary validation
function validateOtaBinaryBuffer(buffer) {
  if (!buffer || buffer.length < 1024) {
    throw new Error('Binary too small to be a valid OTA firmware (minimum 1 KB)');
  }
  if (buffer[0] !== 0xE9) {
    if (buffer[0] === 0xFF || buffer.length >= 3900000) {
      throw new Error('This file is a 4MB full-flash USB image (starts with 0xFF), not an OTA app binary. For wireless OTA, upload an app .bin starting with 0xE9 or compile your .ino in the Code Editor.');
    }
    throw new Error(`Invalid OTA binary: expected magic byte 0xE9 at offset 0, got 0x${buffer[0].toString(16).toUpperCase().padStart(2, '0')}`);
  }
  const signature1 = Buffer.from('OTA_CORE_SAFE_V2_SIGNATURE');
  const signature2 = Buffer.from('--- OTACore Boot ---');
  const signature3 = Buffer.from('/api/upload');
  const hasSignature = buffer.includes(signature1) || buffer.includes(signature2) || buffer.includes(signature3);
  if (!hasSignature) {
    throw new Error('Uploaded .bin does not contain OTACore.h! Compile via the platform or include OTACore.h so the board will not lose Wi-Fi.');
  }
}

async function createProject(request) {
  const { fields, uploadPath } = await readMultipart(request);
  try {
    const projectFields = parseProjectFields(fields);
    return await queueProjectWrite(async () => {
      const projects = await loadProjects();
      const id = randomUUID();
      const filename = `${slugify(projectFields.title)}-${id.slice(0, 8)}.bin`;
      const destination = path.join(firmwareDir, filename);
      await rename(uploadPath, destination);
      const project = {
        id,
        ...projectFields,
        filename,
        path: `/firmware/${filename}`,
        createdAt: new Date().toISOString(),
      };
      await saveProjects([...projects, project]);
      return project;
    });
  } catch (error) {
    if (uploadPath) await unlink(uploadPath).catch(() => {});
    throw error;
  }
}

async function createProjectFromSource(request) {
  const { fields } = await readMultipart(request);
  // Also support JSON body with sourceCode field
  let sourceCode = fields.sourceCode || '';
  if (!sourceCode && fields.firmware) {
    // If firmware field contains .ino file, read it
    // Actually Busboy already handled file upload, so we check for text field
  }
  try {
    const projectFields = parseProjectFields(fields);
    const board = projectFields.board;
    const title = projectFields.title;
    const version = projectFields.version;

    if (!sourceCode || !sourceCode.trim()) {
      throw new Error('Source code (sourceCode field) is required for auto-compile mode');
    }

    // Compile the sketch using the build queue
    const buildResult = await enqueueBuild(sourceCode, title, version, board);

    // Write the compiled binary to firmware/
    const id = randomUUID();
    const filename = `${slugify(title)}-${id.slice(0, 8)}.bin`;
    const destination = path.join(firmwareDir, filename);
    const binaryBuffer = Buffer.from(buildResult.binary, 'base64');
    await writeFile(destination, binaryBuffer);

    // Validate the compiled binary
    validateOtaBinaryBuffer(binaryBuffer);

    // Save project metadata
    return await queueProjectWrite(async () => {
      const projects = await loadProjects();
      const project = {
        id,
        ...projectFields,
        filename,
        path: `/firmware/${filename}`,
        createdAt: new Date().toISOString(),
      };
      await saveProjects([...projects, project]);
      return project;
    });
  } catch (error) {
    throw error;
  }
}

async function deleteProject(request, projectId) {
  return await queueProjectWrite(async () => {
    const projects = await loadProjects();
    const index = projects.findIndex((p) => p.id === projectId);
    if (index === -1) {
      throw new Error('Project not found');
    }
    const project = projects[index];
    // Don't delete bundled project files
    if (!BUNDLED_PROJECT_FILENAMES.has(project.filename)) {
      const filePath = path.join(firmwareDir, project.filename);
      await unlink(filePath).catch(() => {});
    }
    const updated = projects.filter((p) => p.id !== projectId);
    await saveProjects(updated);
    return { success: true };
  });
}

async function serveFirmware(request, response, pathname) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (!pathname.startsWith('/firmware/')) return false;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendText(response, 400, 'Invalid firmware path');
    return true;
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(decodedPath.slice('/firmware/'.length))) return false;
  const candidate = path.resolve(firmwareDir, `.${decodedPath.slice('/firmware'.length)}`);
  if (candidate !== firmwareDir && !candidate.startsWith(`${firmwareDir}${path.sep}`)) {
    sendText(response, 400, 'Invalid firmware path');
    return true;
  }
  try {
    const fileStat = await stat(candidate);
    if (!fileStat.isFile()) {
      sendText(response, 404, 'Firmware not found');
      return true;
    }
    const contentType = candidate.toLowerCase().endsWith('.bin')
      ? 'application/octet-stream'
      : 'text/plain; charset=utf-8';
    response.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': contentType,
      'Content-Length': fileStat.size,
      'Cache-Control': 'public, max-age=300',
    });
    if (request.method === 'HEAD') response.end();
    else response.end(await readFile(candidate));
  } catch (error) {
    if (error.code === 'ENOENT') sendText(response, 404, 'Firmware not found');
    else throw error;
  }
  return true;
}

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
    await readFile(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

// Build queue entry
function enqueueBuild(code, title = 'Custom Web Sketch', version = '1.0.0', board = 'ESP32') {
  return new Promise((resolve, reject) => {
    const job = async () => {
      const fqbn = resolveFqbn(board);
      const jobId = randomUUID();
      const jobDir = path.join(workspace, `job-${jobId}`);
      const sketchDir = path.join(jobDir, 'WirelessUploadBuild');
      const sketchName = 'WirelessUploadBuild.ino';
      const buildPath = path.join(workspace, 'cache');
      const outputDir = path.join(jobDir, 'output');

      await mkdir(sketchDir, { recursive: true });
      await mkdir(buildPath, { recursive: true });
      await mkdir(outputDir, { recursive: true });
      await writeFile(path.join(sketchDir, 'OTACore.h'), await readFile(otaCorePath));
      const wrappedCode = wrapSketch(code, title, version);
      await writeFile(path.join(sketchDir, sketchName), wrappedCode, 'utf8');

      const compileArgs = [
        'compile', '--fqbn', fqbn, '--build-path', buildPath,
        '--output-dir', outputDir,
      ];
      if (process.env.ARDUINO_CONFIG_FILE || await fileExists(cliConfigPath)) {
        compileArgs.push('--config-file', process.env.ARDUINO_CONFIG_FILE || cliConfigPath);
      }
      compileArgs.push(sketchDir);

      const cli = await resolveArduinoCli();
      try {
        await execFileAsync(cli, compileArgs, {
          cwd: root,
          maxBuffer: 1024 * 1024 * 8,
        });
      } catch (error) {
        if (error.code === 'ENOENT') {
          throw new Error('Arduino CLI was not found. Run "npm run setup-arduino", then restart npm run build-server.');
        }
        const details = error.stderr || error.stdout || error.message;
        throw new Error(`Compilation failed: ${details}`);
      }

      const binary = await readFile(path.join(outputDir, `${sketchName}.bin`));

      // Cleanup job directory (keep cache)
      await rm(jobDir, { recursive: true, force: true }).catch(() => {});

      return {
        binary: binary.toString('base64'),
        filename: 'WirelessUploadBuild.bin',
        bytes: binary.length,
      };
    };

    // Add to queue
    buildQueue = buildQueue.then(job).then(resolve).catch(reject);
  });
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  const pathname = requestUrl.pathname;

  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    });
    response.end();
    return;
  }

  try {
    if (await serveFirmware(request, response, pathname)) return;

    if (request.method === 'GET' && pathname === '/api/projects') {
      sendJson(response, 200, { projects: await listProjects(request) });
      return;
    }

    if (request.method === 'POST' && pathname === '/api/projects') {
      if (!requireAdminPassword(request, response)) return;
      // readMultipart handles both .bin upload and sourceCode field (auto-compile mode)
      try {
        const { fields, uploadPath } = await readMultipart(request);
        if (fields.sourceCode && fields.sourceCode.trim()) {
          // Auto-compile mode: compile from sourceCode
          if (uploadPath) await unlink(uploadPath).catch(() => {});
          const projectFields = parseProjectFields(fields);
          const board = projectFields.board;
          const title = projectFields.title;
          const version = projectFields.version;
          const sourceCode = fields.sourceCode;

          const buildResult = await enqueueBuild(sourceCode, title, version, board);
          const id = randomUUID();
          const filename = `${slugify(title)}-${id.slice(0, 8)}.bin`;
          const destination = path.join(firmwareDir, filename);
          const binaryBuffer = Buffer.from(buildResult.binary, 'base64');
          await writeFile(destination, binaryBuffer);
          validateOtaBinaryBuffer(binaryBuffer);

          const project = await queueProjectWrite(async () => {
            const projects = await loadProjects();
            const project = {
              id,
              ...projectFields,
              filename,
              path: `/firmware/${filename}`,
              createdAt: new Date().toISOString(),
            };
            await saveProjects([...projects, project]);
            return project;
          });
          sendJson(response, 201, { project: publicProject(project, request) });
          return;
        } else {
          // Regular .bin upload mode
          const project = await createProject(request);
          sendJson(response, 201, { project: publicProject(project, request) });
          return;
        }
      } catch (error) {
        const status = /required|must be|only \.bin|pinout|firmware exceeds|define both|source|magic byte|OTACore|full-flash|too small|Invalid OTA/i.test(error.message || '')
          ? 400 : 500;
        sendJson(response, status, { error: error.message || 'Request failed' });
        return;
      }
    }

    if (request.method === 'DELETE' && pathname.startsWith('/api/projects/')) {
      if (!requireAdminPassword(request, response)) return;
      const projectId = pathname.slice('/api/projects/'.length);
      if (!projectId) {
        sendJson(response, 400, { error: 'Project ID required' });
        return;
      }
      await deleteProject(request, projectId);
      sendJson(response, 200, { success: true });
      return;
    }

    if (request.method === 'POST' && pathname === '/api/build') {
      const body = await readRequest(request);
      if (typeof body.code !== 'string' || !body.code.trim()) {
        sendJson(response, 400, { error: 'A non-empty Arduino sketch is required' });
        return;
      }
      const board = body.board || 'ESP32';
      if (!['ESP32', 'ESP8266'].includes(board)) {
        sendJson(response, 400, { error: 'Board must be ESP32 or ESP8266' });
        return;
      }
      const result = await enqueueBuild(body.code, body.title, body.version, board);
      sendJson(response, 200, result);
      return;
    }

    sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    const status = /required|must be|only \.bin|pinout|firmware exceeds|define both|source|magic byte|OTACore|full-flash|too small|Invalid OTA/i.test(error.message || '')
      ? 400 : 500;
    sendJson(response, status, { error: error.message || 'Request failed' });
  }
});

await mkdir(workspace, { recursive: true });
await mkdir(firmwareDir, { recursive: true });
await access(projectsPath).catch(() => writeFile(projectsPath, '[]\n', 'utf8'));
server.listen(port, host, () => {
  console.log(`WirelessUpload build server listening on http://${host}:${port}`);
  console.log(`Arduino FQBN ESP32: ${fqbnEsp32}`);
  console.log(`Arduino FQBN ESP8266: ${fqbnEsp8266}`);
  console.log(adminPassword ? 'Admin actions enabled.' : 'Admin actions disabled; set ADMIN_PASSWORD to enable publishing and deletion.');
});