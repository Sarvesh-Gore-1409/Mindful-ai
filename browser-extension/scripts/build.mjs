import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const local = new URL('../node_modules/typescript/bin/tsc', import.meta.url);
const workspace = new URL('../../frontend/node_modules/typescript/bin/tsc', import.meta.url);
const compiler = existsSync(local) ? local : workspace;

function configured(value, defaultUrl) {
  const url = new URL(value || defaultUrl);
  const localHttp = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if ((!localHttp && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash) {
    throw new Error('Use HTTPS or a loopback HTTP origin for extension services.');
  }
  return url;
}

const api = configured(process.env.MINDFULSTEP_API_BASE_URL, 'http://localhost:8080/api/v1');
const web = configured(process.env.MINDFULSTEP_WEB_URL, 'http://localhost:5173');
if (!api.pathname.endsWith('/api/v1') || web.pathname !== '/') {
  throw new Error('The API URL must end in /api/v1, and the web URL must be an origin.');
}
const build = spawnSync(process.execPath, [fileURLToPath(compiler), '--project', 'tsconfig.json'], { cwd, stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status || 1);
const dist = new URL('../dist/', import.meta.url);
mkdirSync(dist, { recursive: true });
cpSync(new URL('../public/', import.meta.url), dist, { recursive: true });
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
manifest.host_permissions = [`${api.protocol}//${api.hostname}/*`];
writeFileSync(new URL('manifest.json', dist), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(new URL('deployment.js', dist),
  `export const apiBase = ${JSON.stringify(api.href)};\nexport const webOrigin = ${JSON.stringify(web.origin)};\n`);
