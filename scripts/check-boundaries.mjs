// Architecture rules, checked in CI (`pnpm lint:boundaries`):
//  1. Only app/providers.tsx may reach src/mocks (one dynamic import, dev only).
//  2. shared/ never imports from features/ or app/ (it is the bottom layer).
//  3. Components never call fetch directly: HTTP goes through shared/api/client.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src', import.meta.url));
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : /\.(ts|tsx)$/.test(f) && files.push(join(d, f))));
walk(src);

const problems = [];
for (const file of files) {
  const rel = relative(src, file).split(sep).join('/');
  const code = readFileSync(file, 'utf8');
  const imports = [...code.matchAll(/(?:from\s+|import\()\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
  const inMocks = rel.startsWith('mocks/');
  for (const imp of imports) {
    if (imp.startsWith('@/mocks') && rel !== 'app/providers.tsx') problems.push(`${rel}: imports ${imp} (only app/providers.tsx may load the mock API)`);
    if (rel.startsWith('shared/') && (imp.startsWith('@/features') || imp.startsWith('@/app'))) problems.push(`${rel}: shared/ must not import ${imp}`);
  }
  if (!inMocks && !rel.startsWith('shared/api/') && /\bfetch\(/.test(code)) problems.push(`${rel}: calls fetch() directly; use the feature api.ts and shared/api/client`);
}

if (problems.length) {
  console.error(`Architecture check failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Architecture check ok (${files.length} files)`);
