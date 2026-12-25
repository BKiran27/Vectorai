import { spawn } from 'node:child_process';

const server = spawn(process.execPath, ['--experimental-strip-types', 'server/src/index.ts'], {
  stdio: 'inherit',
  env: { ...process.env },
});

const viteBin = process.platform === 'win32' ? 'node_modules/.bin/vite.cmd' : 'node_modules/.bin/vite';
const web = spawn(viteBin, [], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

function cleanup() {
  try { server.kill('SIGTERM'); } catch {}
  try { web.kill('SIGTERM'); } catch {}
  process.exit(0);
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
