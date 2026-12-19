import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = [
  { from: '../platform/design/tokens.css', to: 'src/styles/tokens.css', required: true },
  { from: '../platform/contracts/openapi.yaml', to: 'contracts/openapi.yaml', required: true },
  { from: '../platform/contracts/asyncapi.yaml', to: 'contracts/asyncapi.yaml', required: true },
  { from: '../platform/contracts/cms/openapi.yaml', to: 'contracts/cms/openapi.yaml', required: true },
  { from: '../platform/contracts/auth/openapi.yaml', to: 'contracts/auth/openapi.yaml', required: true },
  { from: '../platform/contracts/auth/asyncapi.yaml', to: 'contracts/auth/asyncapi.yaml', required: true },
  { from: '../platform/contracts/auth/buf.yaml', to: 'contracts/auth/buf.yaml', required: true },
  {
    from: '../platform/contracts/auth/proto/mrt3d/auth/v1/auth.proto',
    to: 'contracts/auth/proto/mrt3d/auth/v1/auth.proto',
    required: true,
  },
  // ../assets is not checked out in CI, so the marks are only compared where it exists.
  { from: '../assets/dist/brand/logo-light.svg', to: 'src/assets/brand/logo-light.svg', required: false },
  { from: '../assets/dist/brand/logo-dark.svg', to: 'src/assets/brand/logo-dark.svg', required: false },
];
const check = process.argv.includes('--check');

const sha256 = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');

let failed = false;
const fail = (msg: string) => {
  console.error(`sync-upstream: ${msg}`);
  failed = true;
};

for (const file of FILES) {
  const from = resolve(root, file.from);
  const to = resolve(root, file.to);
  if (check && !existsSync(to)) {
    fail(`missing local copy: ${to}; run pnpm sync:upstream`);
  } else if (!existsSync(from)) {
    if (file.required) fail(`sibling file absent: ${from}`);
    else console.log(`sync-upstream: sibling file absent, skipping: ${from}`);
  } else if (!check) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
    console.log(`sync-upstream: copied ${from} -> ${to}`);
  } else if (sha256(from) !== sha256(to)) {
    fail(`drift (sha256 mismatch): ${to}; run pnpm sync:upstream`);
  }
}
process.exit(failed ? 1 : 0);
