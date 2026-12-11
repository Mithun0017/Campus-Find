#!/usr/bin/env node
/**
 * Runs the API and the Vite dev server together with prefixed output.
 *   npm run dev
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const COLORS = { api: '\u001b[36m', web: '\u001b[35m', reset: '\u001b[0m' };

const targets = [
  { name: 'api', color: COLORS.api, cwd: path.join(root, 'server'), command: process.execPath, args: ['--watch', 'src/index.js'] },
  { name: 'web', color: COLORS.web, cwd: path.join(root, 'client'), command: process.execPath, args: ['node_modules/vite/bin/vite.js'] },
];

const children = [];

function launch({ name, color, cwd, command, args }) {
  const child = spawn(command, args, { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(child);

  const pipe = (stream) => {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        console.log(`${color}[${name}]${COLORS.reset} ${line}`);
      }
    });
  };

  pipe(child.stdout);
  pipe(child.stderr);

  child.on('exit', (code) => {
    console.log(`${color}[${name}]${COLORS.reset} exited with code ${code}`);
    shutdown();
  });
  return child;
}

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(0), 250);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

console.log('\n  Campus Find — starting API (:4000) and web dev server (:5173)\n  Open http://localhost:5173\n');
targets.forEach(launch);
