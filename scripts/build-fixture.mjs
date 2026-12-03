import { spawn } from 'node:child_process';
// Keep acceptance runs deterministic even when .env.local selects a real backend.
const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, ATTENDANCE_ADAPTER: 'fixture', NEXT_PUBLIC_ATTENDANCE_TRANSPORT: 'rest' },
});
child.on('exit', (code) => process.exit(code ?? 1));
