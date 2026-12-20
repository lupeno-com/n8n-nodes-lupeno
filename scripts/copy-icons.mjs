// Copies each node's and credential's SVG icon beside its compiled file: n8n reads `file:lupeno.svg` from there.
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const root = join(import.meta.dirname, '..');

/** @param {string} dir @returns {string[]} */
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

for (const top of ['credentials', 'nodes']) {
  for (const file of walk(join(root, top)).filter((name) => name.endsWith('.svg'))) {
    const target = join(root, 'dist', relative(root, file));

    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
  }
}
