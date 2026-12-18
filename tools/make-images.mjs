// Builds og-image.png (link preview) and apple-touch-icon.png.
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas');

// Link preview: flat shapes only, so the file stays small.
const W = 600, H = 315;
const c = createCanvas(W, H), ctx = c.getContext('2d');
ctx.fillStyle = '#22050A'; ctx.fillRect(0, 0, W, H);
const strips = [['#14213D', '#FFFFFF'], ['#A51C1C', '#F6EFE3'], ['#8B5A2B', '#FFF8EE']];
strips.forEach(([bg, win], i) => {
  ctx.save();
  ctx.translate(360 + i * 78, 26 + (i % 2) * 14);
  ctx.rotate((i - 1) * 0.07);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 76, 228);
  ctx.fillStyle = win;
  for (let k = 0; k < 4; k++) ctx.fillRect(6, 6 + k * 48, 64, 42);
  ctx.fillStyle = '#5E1A22';
  for (let k = 0; k < 4; k++) ctx.fillRect(10, 10 + k * 48, 56, 34);
  ctx.restore();
});
ctx.strokeStyle = '#D4A94F'; ctx.lineWidth = 3;
ctx.strokeRect(28, 70, 300, 150);
ctx.fillStyle = '#D4A94F';
for (let x = 28; x <= 328; x += 20) { ctx.beginPath(); ctx.arc(x, 70, 3, 0, 7); ctx.arc(x, 220, 3, 0, 7); ctx.fill(); }
ctx.textBaseline = 'top';
ctx.fillStyle = '#D4A94F'; ctx.font = 'italic bold 30px serif'; ctx.fillText('Holiday', 48, 92);
ctx.fillStyle = '#F6EFE3'; ctx.font = 'bold 44px serif'; ctx.fillText('Photo Booth', 48, 128);
ctx.fillStyle = '#EBDCC6'; ctx.font = '17px sans-serif'; ctx.fillText('4 poses. One festive strip.', 48, 186);
writeFileSync(path.join(appDir, 'og-image.jpg'), c.toBuffer('image/jpeg', 72));

const ic = createCanvas(180, 180), ix = ic.getContext('2d');
ix.fillStyle = '#6B141B'; ix.fillRect(0, 0, 180, 180);
ix.fillStyle = '#F6EFE3';
ix.beginPath(); ix.roundRect(40, 58, 100, 78, 16); ix.fill();
ix.beginPath(); ix.roundRect(67, 44, 46, 20, 6); ix.fill();
ix.fillStyle = '#6B141B'; ix.beginPath(); ix.arc(90, 97, 25, 0, 7); ix.fill();
ix.fillStyle = '#F6EFE3'; ix.beginPath(); ix.arc(90, 97, 14, 0, 7); ix.fill();
ix.fillStyle = '#D4A94F'; ix.beginPath(); ix.arc(124, 72, 6, 0, 7); ix.fill();
writeFileSync(path.join(appDir, 'apple-touch-icon.png'), ic.toBuffer('image/png'));
console.log('ok');
