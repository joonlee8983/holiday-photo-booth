// Copies the design track's templates (../design) into app/design so they deploy with the app.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(appDir, '../design');
const dst = path.join(appDir, 'design');
if (!existsSync(path.join(src, 'templates.json'))) { console.log('no design/templates.json yet'); process.exit(0); }
const json = JSON.parse(readFileSync(path.join(src, 'templates.json'), 'utf8'));
rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });
for (const t of json.templates) {
  const from = path.join(src, t.overlay);
  if (!existsSync(from)) { console.warn('missing', t.overlay); continue; }
  const to = path.join(dst, t.overlay);
  mkdirSync(path.dirname(to), { recursive: true });
  // strip embedded provenance metadata to keep the deploy small
  writeFileSync(to, readFileSync(from, 'utf8').replace(/<metadata>[\s\S]*?<\/metadata>/g, '').replace(/\s+xmlns:c2pa="[^"]*"/, ''));
}
writeFileSync(path.join(dst, 'templates.json'), JSON.stringify(json, null, 2));
console.log('synced', json.templates.length, 'design templates');
