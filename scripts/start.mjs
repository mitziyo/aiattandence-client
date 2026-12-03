import { existsSync } from 'node:fs';
import { cp, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const dist = process.env.NEXT_DIST_DIR || '.next';
const standalone = join(dist, 'standalone');
// Next standalone output does not copy public or static assets automatically.
await mkdir(join(standalone, dist), { recursive: true });
await cp('public', join(standalone, 'public'), { recursive: true });
await cp(join(dist, 'static'), join(standalone, dist, 'static'), { recursive: true });
const envFiles = ['.env', '.env.local'].filter(file => existsSync(file));
const child = spawn(process.execPath, [
  ...envFiles.map(file => '--env-file=' + file),
  join(standalone, 'server.js'),
], {
  stdio: 'inherit',
  env: { ...process.env, HOSTNAME: process.env.ATTENDANCE_HOST || '0.0.0.0' },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 1));
