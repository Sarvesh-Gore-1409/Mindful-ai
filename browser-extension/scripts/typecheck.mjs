import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const local = new URL('../node_modules/typescript/bin/tsc', import.meta.url);
const workspace = new URL('../../frontend/node_modules/typescript/bin/tsc', import.meta.url);
const compiler = existsSync(local) ? local : workspace;
const result = spawnSync(process.execPath, [fileURLToPath(compiler), '--project', 'tsconfig.json', '--noEmit'],
  { cwd, stdio: 'inherit' });
process.exit(result.status ?? 1);
