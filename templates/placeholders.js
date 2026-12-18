// Simple placeholder templates. The design track will add or replace these;
// see TEMPLATE_API.md in the photo-booth folder for the contract.
import { snowflake, dots, clipBorder, photoShadow } from './helpers.js';

export const snowyNight = {
  id: 'snowy-night',
  name: 'Snowy Night',
  swatch: ['#0e2347', '#ffffff'],
  photoRadius: 6,
  colors: { caption: '#ffffff', date: 'rgba(255,255,255,0.8)' },
  background(ctx, L, rng) {
    const g = ctx.createLinearGradient(0, 0, 0, L.H);
    g.addColorStop(0, '#0b1a36'); g.addColorStop(1, '#23467d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H);
    dots(ctx, L, rng, { count: L.id === 'grid' ? 160 : 110, color: 'rgba(255,255,255,0.7)', min: 1, max: 3.5 });
    for (let i = 0; i < 14; i++) snowflake(ctx, rng() * L.W, rng() * L.H, (8 + rng() * 10) * L.u, 'rgba(255,255,255,0.55)', 1.6 * L.u);
  },
  beforePhoto(ctx, s, i, L) { photoShadow(ctx, s, L.u, { pad: 6, fill: '#fff' }); },
  overlay(ctx, L) {
    // snow drift along the bottom
    const y = L.H - 34 * L.u;
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath();
    ctx.moveTo(0, L.H);
    ctx.lineTo(0, y);
    for (let x = 0; x <= L.W; x += 60 * L.u) {
      ctx.quadraticCurveTo(x + 30 * L.u, y - 18 * L.u, x + 60 * L.u, y + 4 * L.u);
    }
    ctx.lineTo(L.W, L.H);
    ctx.fill();
  },
  caption(ctx, L, caption, dateText) {
    // lift the text above the drift
    ctx.translate(0, -14 * L.u);
    defaultCaption(ctx, L, this, caption, dateText);
  },
};

export const holidayPlaid = {
  id: 'holiday-plaid',
  name: 'Holiday Plaid',
  swatch: ['#b3132b', '#0f4d2c'],
  photoRadius: 4,
  colors: { caption: '#fff7e6', date: '#f2d58a', shadow: 'rgba(0,0,0,0.5)' },
  background(ctx, L) {
    const u = L.u;
    ctx.fillStyle = '#b3132b'; ctx.fillRect(0, 0, L.W, L.H);
    const step = 120 * u;
    for (let p = -step; p < Math.max(L.W, L.H) + step; p += step) {
      ctx.fillStyle = 'rgba(12,64,36,0.55)';
      ctx.fillRect(p, 0, 44 * u, L.H);
      ctx.fillRect(0, p, L.W, 44 * u);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(p + 70 * u, 0, 8 * u, L.H);
      ctx.fillRect(0, p + 70 * u, L.W, 8 * u);
      ctx.fillStyle = 'rgba(242,213,138,0.55)';
      ctx.fillRect(p + 96 * u, 0, 3 * u, L.H);
      ctx.fillRect(0, p + 96 * u, L.W, 3 * u);
    }
  },
  beforePhoto(ctx, s, i, L) { photoShadow(ctx, s, L.u, { pad: 9, fill: '#fbf3e4', radius: 6 }); },
  overlay(ctx, L) {
    const u = L.u, f = L.footer;
    const h = f.h * 0.72, y = f.y + (f.h - h) / 2 - 4 * u;
    ctx.fillStyle = 'rgba(10,52,30,0.92)';
    ctx.fillRect(L.margin * 0.6, y, L.W - L.margin * 1.2, h);
    ctx.strokeStyle = '#f2d58a'; ctx.lineWidth = 2 * u;
    ctx.strokeRect(L.margin * 0.6 + 6 * u, y + 6 * u, L.W - L.margin * 1.2 - 12 * u, h - 12 * u);
  },
};

export const candyCane = {
  id: 'candy-cane',
  name: 'Candy Cane',
  swatch: ['#ffffff', '#d7263d'],
  photoRadius: 10,
  colors: { caption: '#c8102e', date: '#1f7a5a' },
  background(ctx, L) {
    const u = L.u, b = 22 * u;
    ctx.fillStyle = '#fffaf5'; ctx.fillRect(0, 0, L.W, L.H);
    ctx.save();
    clipBorder(ctx, L, b);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, L.W, L.H);
    ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 14 * u;
    for (let k = -L.H; k < L.W + L.H; k += 36 * u) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + L.H, L.H); ctx.stroke();
    }
    ctx.restore();
  },
  beforePhoto(ctx, s, i, L) { photoShadow(ctx, s, L.u, { pad: 7, fill: '#d7263d', radius: 14, color: 'rgba(0,0,0,0.15)' }); },
};

// Re-exported so custom caption hooks can fall back to the default look.
import { drawDefaultCaption as defaultCaption } from '../js/compose.js';

export default [snowyNight, holidayPlaid, candyCane];
