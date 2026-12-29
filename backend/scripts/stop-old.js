// Run by start-xplorea.bat. If an older Xplorea is still running, it is closed first:
// otherwise the browser would keep showing the old version. Other programs are never touched.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const envFile = path.join(__dirname, '../.env');
if (!process.env.SKIP_ENV_FILE && fs.existsSync(envFile)) process.loadEnvFile(envFile);
const port = Number(process.env.PORT) || 3000;

const isOurs = async () => {
  try {
    const answer = await fetch(`http://localhost:${port}/js/lib/env.js`, { signal: AbortSignal.timeout(4000) });
    return (await answer.text()).startsWith('window.VB_ENV');
  } catch { return false; }
};

(async () => {
  if (process.platform !== 'win32' || !(await isOurs())) return;
  const pids = new Set(execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' })
    .concat(execFileSync('netstat', ['-ano', '-p', 'TCPv6'], { encoding: 'utf8' }))
    .split('\n').map((line) => line.trim().split(/\s+/))
    .filter(([, address, remote]) => address?.endsWith(`:${port}`) && /:0$/.test(remote || ''))
    .map((parts) => parts.at(-1)));
  for (const pid of pids) {
    const program = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' });
    if (!/^"node\.exe"/i.test(program.trim())) continue;
    console.log('An older Xplorea was still open. Closing it...');
    execFileSync('taskkill', ['/PID', pid, '/F'], { stdio: 'ignore' });
  }
  for (let i = 0; i < 20 && await isOurs(); i++) await new Promise((done) => setTimeout(done, 250));
})().catch((error) => console.error(`Close the other Xplorea window yourself, then try again. (${error.message})`));
