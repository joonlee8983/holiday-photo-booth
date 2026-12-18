import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { createCanvas } = require('/opt/node-tools/node_modules/@napi-rs/canvas');

export function samplePhoto(i) {
  const c = createCanvas(960, 720);
  const ctx = c.getContext('2d');
  const hues = [12, 200, 140, 280];
  const g = ctx.createLinearGradient(0, 0, 960, 720);
  g.addColorStop(0, `hsl(${hues[i % 4]},55%,62%)`);
  g.addColorStop(1, `hsl(${hues[i % 4] + 40},50%,35%)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 960, 720);
  // a simple smiling face, shifted per shot
  const x = 480 + [-60, 40, -20, 70][i % 4], y = 380;
  ctx.fillStyle = '#f3c9a5'; ctx.beginPath(); ctx.arc(x, y, 170, 0, 7); ctx.fill();
  ctx.fillStyle = '#3b2416'; ctx.beginPath(); ctx.arc(x, y - 40, 180, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#2b1a10';
  ctx.beginPath(); ctx.arc(x - 55, y + 10, 14, 0, 7); ctx.arc(x + 55, y + 10, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a2b2b'; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y + 50, 60, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  return c;
}

