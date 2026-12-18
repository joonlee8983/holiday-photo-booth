// Renders every template in both layouts with sample photos, to app/previews/.
// Run: node app/tools/render-previews.mjs   (needs @napi-rs/canvas, found in /opt/node-tools)
import { createRequire } from 'module';
import { writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '..');
const require = createRequire(import.meta.url);
let napi;
for (const p of [path.join(appDir, 'node_modules'), '/opt/node-tools/node_modules']) {
  try { napi = require(path.join(p, '@napi-rs/canvas')); break; } catch {}
}
if (!napi) throw new Error('@napi-rs/canvas not found');
const { createCanvas, GlobalFonts } = napi;
for (const f of (process.env.PREVIEW_FONTS || '').split(':').filter(Boolean)) {
  if (existsSync(f)) GlobalFonts.registerFromPath(f);
}

const { compose, formatDate } = await import(path.join(appDir, 'js/compose.js'));
const { TEMPLATES } = await import(path.join(appDir, 'templates/index.js'));

const { samplePhoto } = await import(path.join(appDir, 'tools/sample-photo.mjs'));

const outDir = path.join(appDir, 'previews');
mkdirSync(outDir, { recursive: true });
const photos = [0, 1, 2, 3].map(samplePhoto);
const only = process.argv[2];
for (const t of TEMPLATES) {
  if (only && t.id !== only) continue;
  for (const layout of ['strip', 'grid']) {
    const c = createCanvas(10, 10);
    compose(c, { photos, template: t, layout, caption: 'Merry Christmas', dateText: formatDate(new Date(2026, 11, 25)) });
    const f = path.join(outDir, `${t.id}-${layout}.png`);
    writeFileSync(f, c.toBuffer('image/png'));
    console.log('wrote', path.relative(appDir, f));
  }
}
