import { cpSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = dirname(fileURLToPath(import.meta.url));
const dest = resolve(src, '../output/characters-3d');
for (const name of ['hero-3d', 'sbaak-3d']) {
  cpSync(join(src, name), join(dest, name), { recursive: true });
}
function run(folder, script) {
  execFileSync(process.execPath, ['--experimental-vm-modules', script], {
    cwd: join(dest, folder), stdio: 'inherit'
  });
}
if (process.argv.includes('--remesh')) run('hero-3d', 'mh/prep.mjs');
if (process.argv.includes('--export-head')) run('hero-3d', 'export-head.mjs');
for (const file of ['sbaak.mjs', 'portable.mjs', 'work-body.mjs', 'work-portable.mjs', 'build-mh.mjs', 'mh-portable.mjs']) {
  run('sbaak-3d', file);
}
console.log('Preview:', join(dest, 'sbaak-3d/Sbaak-workwear.html'));
