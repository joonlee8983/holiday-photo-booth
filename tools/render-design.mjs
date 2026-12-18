// Renders the design track's SVG templates with sample photos and a custom caption.
import { createRequire } from 'module';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { createCanvas, loadImage } = require('/opt/node-tools/node_modules/@napi-rs/canvas');
const { compose } = await import(path.join(appDir, 'js/compose.js'));
const { templatesFromDesign, personalizeSvg } = await import(path.join(appDir, 'js/svg-templates.js'));
const { samplePhoto } = await import(path.join(appDir, 'tools/sample-photo.mjs'));
const base = pathToFileURL(path.join(appDir, 'design') + '/');
const json = JSON.parse(readFileSync(path.join(appDir, 'design/templates.json'), 'utf8'));
const list = templatesFromDesign(json, base, { showAll: true });
const m = createCanvas(10, 10).getContext('2d');
const measure = (t, f) => { m.font = f; return m.measureText(t).width; };
const caption = process.argv[2];
const photos = [0, 1, 2, 3].map(samplePhoto);
mkdirSync(path.join(appDir, 'previews'), { recursive: true });
for (const t of list) {
  for (const [layout, g] of Object.entries(t.layouts)) {
    const svg = readFileSync(fileURLToPath(g.url), 'utf8');
    const overlay = await loadImage(Buffer.from(personalizeSvg(svg, caption ?? t.defaultCaption, measure)));
    const c = createCanvas(10, 10);
    compose(c, { photos, template: t, layout, overlay });
    writeFileSync(path.join(appDir, 'previews', `design-${t.id}-${layout}.png`), c.toBuffer('image/png'));
    console.log('ok', t.id, layout);
  }
}
