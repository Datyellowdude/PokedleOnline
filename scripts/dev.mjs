import { spawn } from 'node:child_process';

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';
const extraArgs = process.argv.slice(2);

const serverProc = spawn(
  process.execPath,
  ['--watch', '--experimental-strip-types', 'server/index.ts'],
  { stdio: 'inherit' }
);

const clientArgs =
  extraArgs.length > 0
    ? ['run', 'dev:client', '--', ...extraArgs]
    : ['run', 'dev:client'];

const clientProc = spawn(npmCmd, clientArgs, {
  stdio: 'inherit',
  shell: isWindows,
});

function shutdown(code = 0) {
  if (!serverProc.killed) serverProc.kill();
  if (!clientProc.killed) clientProc.kill();
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

serverProc.on('exit', (code) => {
  if (code !== null && code !== 0) shutdown(code);
});

clientProc.on('exit', (code) => {
  if (code !== null && code !== 0) shutdown(code);
});
