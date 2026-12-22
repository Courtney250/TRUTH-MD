// TRUTH MD launcher
// Users only set SESSION_ID. Pair at https://pair1.truthx.eu.cc to get one.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PAIR_URL = 'https://pair1.truthx.eu.cc';
const START_URL = process.env.TRUTH_MD_START_URL || 'https://relay.courtshost.com/api/repo';

function guidance(message) {
  console.error(message);
  process.exit(1);
}

function readSessionId() {
  let sessionId = String(process.env.SESSION_ID || '').trim();
  if (!sessionId) {
    try {
      const dotenv = fs.readFileSync(path.join(process.cwd(), '.env'), 'utf8');
      sessionId = (dotenv.match(/^SESSION_ID=(.+)$/m)?.[1] || '').trim().replace(/^["']|["']$/g, '');
    } catch { /* no .env file */ }
  }
  return sessionId;
}

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (!Number.isInteger(nodeMajor) || nodeMajor < 22) {
  guidance('TRUTH MD needs Node.js 22 or newer. Switch your server to a Node 22 image, then restart.');
}

// 1. Session ID first: nothing is fetched before the user has paired.
const sessionId = readSessionId();
const match = sessionId.match(/^TRUTHX:~([a-z]{16})\.([A-Za-z0-9_-]{32})$/);
if (!match) {
  guidance(`Pair your WhatsApp at ${PAIR_URL}, set the session ID you receive as SESSION_ID, then restart.`);
}
const [, suffix, token] = match;

// 2. Fetch the application using only this session's authorization.
console.log('🚀 Launching TRUTH MD Bot...');
let archive;
try {
  const response = await fetch(START_URL, {
    headers: { Authorization: `Bearer ${token}`, 'X-Session-Suffix': suffix },
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 401 || response.status === 403) {
    guidance(`Your session ID was not accepted. Pair again at ${PAIR_URL}, update SESSION_ID, then restart.`);
  }
  if (!response.ok) throw new Error(`status ${response.status}`);
  archive = Buffer.from(await response.arrayBuffer());
} catch (error) {
  if (error?.code === 'GUIDANCE') throw error;
  guidance('TRUTH MD could not start right now. Please try again shortly.');
}

// 3. Unpack safely into ./app and hand over.
const appDir = path.join(process.cwd(), 'app');
try {
  const { default: AdmZip } = await import('adm-zip');
  const zip = new AdmZip(archive);
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue;
    const parts = entry.entryName.replaceAll('\\', '/').split('/').filter(Boolean);
    if (parts[0] === 'app') parts.shift();
    if (!parts.length || parts.includes('..')) continue;
    const dest = path.join(appDir, ...parts);
    if (!dest.startsWith(appDir + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, entry.getData());
  }
  // The app reads SESSION_ID from its own .env.
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) fs.copyFileSync(envPath, path.join(appDir, '.env'));
  else fs.writeFileSync(path.join(appDir, '.env'), `SESSION_ID=${sessionId}\n`);
} catch {
  guidance('TRUTH MD could not start right now. Please try again shortly.');
}

const child = spawn(process.execPath, [path.join(appDir, 'index.js')], {
  cwd: appDir,
  env: { ...process.env, SESSION_ID: sessionId },
  stdio: 'inherit',
});
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
