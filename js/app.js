import { compose, formatDate, slotAspect, slotCount, templateLayouts, layoutLabel } from './compose.js';
import { TEMPLATES as BUILT_IN } from '../templates/index.js';
import { templatesFromDesign, personalizeSvg, guessSwatch } from './svg-templates.js';

let TEMPLATES = [...BUILT_IN];

const $ = (id) => document.getElementById(id);
const screens = { home: $('home'), booth: $('booth'), result: $('result') };
const video = $('video');
const params = new URLSearchParams(location.search);
const DEMO = params.has('demo'); // test hook: fake camera stream

const state = {
  layout: 'strip-4', // shape + photo count of the chosen frame
  shotCount: 4,
  facing: 'user',
  stream: null,
  shots: [],    // photos in the order they were taken
  picks: [],    // shot indexes in the order the user tapped them
  step: 'frame', // studio step: frame -> order -> done
  retakeMode: false,
  retakeSel: [],    // shots picked for a reshoot
  retakeQueue: [],  // shots being reshot in the booth right now
  templateId: TEMPLATES[0].id,
  caption: 'Merry Christmas',
  captionEdited: false,
  running: false,
  sound: true,
  blob: null,
  blobUrl: null,
  abort: false,
};

/* ---------------- helpers ---------------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
function show(name) {
  Object.entries(screens).forEach(([k, el]) => el.classList.toggle('active', k === name));
  window.scrollTo(0, 0);
}

/* ---------------- sound (synthesized, no files) ---------------- */
let audio;
function audioCtx() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  }
  if (audio && audio.state === 'suspended') audio.resume();
  return audio;
}
function beep(freq = 880, dur = 0.12, vol = 0.15) {
  if (!state.sound) return;
  const ac = audioCtx(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start(); o.stop(ac.currentTime + dur);
}
function shutterSound() {
  if (!state.sound) return;
  const ac = audioCtx(); if (!ac) return;
  const len = Math.floor(ac.sampleRate * 0.12);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ac.createBufferSource(), g = ac.createGain();
  g.gain.value = 0.35;
  src.buffer = buf; src.connect(g).connect(ac.destination); src.start();
}

/* ---------------- camera ---------------- */
function fakeStream() {
  const c = document.createElement('canvas');
  c.width = 960; c.height = 720;
  const ctx = c.getContext('2d');
  let f = 0;
  (function draw() {
    f++;
    const g = ctx.createLinearGradient(0, 0, c.width, c.height);
    g.addColorStop(0, `hsl(${(f * 2) % 360},70%,55%)`);
    g.addColorStop(1, `hsl(${(f * 2 + 120) % 360},70%,40%)`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#ffe0bd';
    ctx.beginPath(); ctx.arc(480 + Math.sin(f / 15) * 80, 360, 150, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 60px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('DEMO ' + f, 30, 80);
    requestAnimationFrame(draw);
  })();
  return c.captureStream(30);
}

function stopCamera() {
  if (state.stream) state.stream.getTracks().forEach((t) => t.stop());
  state.stream = null;
  video.srcObject = null;
}

function camErrorMessage(err) {
  const name = err && err.name;
  if (!window.isSecureContext) return ['The camera needs a secure (https) link.', ''];
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return ['Camera access was blocked.', 'Allow the camera for this site in your browser settings, then tap Try again. If you opened this link inside an app like Instagram or KakaoTalk, open it in Safari or Chrome instead.'];
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return ["We couldn't find a camera on this device.", ''];
  if (name === 'NotReadableError')
    return ['Another app is using the camera.', 'Close other camera apps and tap Try again.'];
  return ["We couldn't open the camera.", 'Try opening this link in Safari or Chrome.'];
}

async function startCamera() {
  $('camError').hidden = true;
  stopCamera();
  try {
    let stream;
    if (DEMO) stream = fakeStream();
    else {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no gum'), { name: 'Unsupported' });
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: state.facing }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      });
    }
    state.stream = stream;
    video.srcObject = stream;
    video.classList.toggle('mirror', state.facing === 'user');
    await video.play().catch(() => {});
    $('shutterBtn').disabled = false;
  } catch (err) {
    console.warn('camera error', err);
    const [msg, hint] = camErrorMessage(err);
    $('camErrorText').textContent = msg;
    $('camErrorHint').textContent = hint;
    $('camError').hidden = false;
    $('shutterBtn').disabled = true;
  }
}

function grabFrame() {
  const w = video.videoWidth, h = video.videoHeight;
  if (!w || !h) return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  if (state.facing === 'user') { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.drawImage(video, 0, 0, w, h);
  return c;
}

/* ---------------- templates ---------------- */
function supports(t, layout) { return templateLayouts(t).includes(layout); }
function currentTemplate() {
  return TEMPLATES.find((t) => t.id === state.templateId) || TEMPLATES[0];
}
// Keep template and layout compatible. prefer = 'layout' keeps the layout and swaps the template.
function reconcile(prefer) {
  const t = currentTemplate();
  if (supports(t, state.layout)) return;
  if (prefer === 'layout') {
    const alt = TEMPLATES.find((x) => supports(x, state.layout));
    if (alt) { state.templateId = alt.id; applyDefaultCaption(); return; }
  }
  state.layout = templateLayouts(t)[0];
}
function applyDefaultCaption() {
  if (state.captionEdited) return;
  const t = currentTemplate();
  state.caption = t.defaultCaption || 'Merry Christmas';
  const inp = $('captionInput');
  if (inp) inp.value = state.caption;
}

async function loadDesignTemplates() {
  try {
    const base = new URL('/design/', location.href);
    const res = await fetch(new URL('templates.json', base), { cache: 'no-cache' });
    if (!res.ok) return;
    const list = templatesFromDesign(await res.json(), base, { showAll: params.has('preview') });
    await Promise.all(list.map(async (t) => {
      for (const g of Object.values(t.layouts)) {
        const r = await fetch(g.url);
        g.svgText = r.ok ? await r.text() : null;
      }
      const first = Object.values(t.layouts).find((g) => g.svgText);
      if (first && !t.swatch) t.swatch = guessSwatch(first.svgText);
    }));
    const ok = list.filter((t) => Object.values(t.layouts).every((g) => g.svgText));
    if (!ok.length) return;
    TEMPLATES = ok; // designed frames replace the built-in placeholders
    window.__booth.TEMPLATES = TEMPLATES;
    // Start on a designed frame that fits the chosen layout.
    if (!state.shots.length) {
      const first = TEMPLATES.find((t) => supports(t, state.layout));
      if (first) { state.templateId = first.id; applyDefaultCaption(); }
    }
    if (screens.result.classList.contains('active') && state.step === 'frame') { buildSeg(); buildPicker(); render(); }
  } catch (e) {
    console.warn('design templates not loaded', e);
  }
}

const measureCtx = document.createElement('canvas').getContext('2d');
function measure(text, font) { measureCtx.font = font; return measureCtx.measureText(text).width; }

function svgImage(svgText) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

/* ---------------- booth flow ---------------- */
function setViewfinderAspect() {
  reconcile('layout');
  const a = slotAspect(currentTemplate(), state.layout);
  const vf = $('viewfinder');
  vf.style.setProperty('--vf-aspect', String(a));
  vf.style.setProperty('--vf-aspect-num', String(a));
}

function resetTray(count = state.shotCount) {
  const tray = $('tray');
  tray.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const d = document.createElement('div');
    d.className = 'thumb';
    tray.appendChild(d);
  }
}

function addThumb(i, canvas) {
  const slot = $('tray').children[i];
  if (!slot) return;
  const img = new Image();
  img.alt = `Photo ${i + 1}`;
  const t = document.createElement('canvas');
  const s = 120 / Math.min(canvas.width, canvas.height);
  t.width = Math.round(canvas.width * s); t.height = Math.round(canvas.height * s);
  t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
  img.src = t.toDataURL('image/jpeg', 0.7);
  slot.appendChild(img);
  slot.classList.add('filled');
}

async function countdown(n) {
  const el = $('countdown');
  for (let i = n; i >= 1; i--) {
    if (state.abort) return;
    el.textContent = i;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    beep(i === 1 ? 990 : 660);
    await sleep(900);
  }
  el.textContent = '';
}

function flash() {
  const f = $('flash');
  f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}

const PROMPTS = ['Big smiles!', 'Now a silly face!', 'Strike a pose!', 'Group hug!', 'Act surprised!'];

async function runSession() {
  if (state.running) return;
  state.running = true;
  state.abort = false;
  const retaking = state.retakeQueue.length > 0;
  const targets = retaking ? state.retakeQueue.slice() : [...Array(state.shotCount).keys()];
  if (!retaking) state.shots = [];
  const fresh = [];
  resetTray(targets.length);
  audioCtx();
  const btn = $('shutterBtn');
  btn.disabled = true;
  $('flipBtn').disabled = true;
  const n = targets.length;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1 && n > 1;
    $('prompt').textContent = `${last ? 'Last one, make it count!' : PROMPTS[i % PROMPTS.length]}  (${i + 1} of ${n})`;
    await countdown(3);
    if (state.abort) break;
    const frame = grabFrame();
    flash();
    shutterSound();
    if (frame) { fresh[i] = frame; addThumb(i, frame); }
    await sleep(700);
  }
  $('prompt').textContent = '';
  state.running = false;
  btn.disabled = false;
  $('flipBtn').disabled = false;
  if (state.abort) return;
  if (retaking) {
    targets.forEach((idx, i) => { if (fresh[i]) state.shots[idx] = fresh[i]; });
    state.retakeQueue = [];
  } else {
    state.shots = fresh.filter(Boolean);
  }
  if (state.shots.length) {
    stopCamera();
    openOrder(retaking);
  } else {
    toast("The camera didn't give us a picture. Try again.");
  }
}

/* ---------------- studio: pick frame -> order photos (live) -> save ---------------- */
function previewURL(canvas) {
  if (!canvas._preview) {
    const t = document.createElement('canvas');
    const s = Math.min(1, 360 / Math.min(canvas.width, canvas.height));
    t.width = Math.round(canvas.width * s); t.height = Math.round(canvas.height * s);
    t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
    canvas._preview = t.toDataURL('image/jpeg', 0.8);
  }
  return canvas._preview;
}
function orderComplete() { return state.picks.length >= state.shots.length; }

// Photos to draw, slot by slot, for the current step.
function photosForRender() {
  const shots = state.shots;
  if (state.step === 'order') {
    const n = slotCount(currentTemplate(), state.layout);
    const out = state.picks.map((i) => shots[i]);
    if (!orderComplete()) while (out.length < n) out.push(null); // empty numbered spots
    return out;
  }
  if (state.picks.length && orderComplete()) return state.picks.map((i) => shots[i]);
  return shots.slice();
}

const STEP_TEXT = {
  frame: ['Step 1 of 3', 'Pick your frame', 'Swipe through the frames below.'],
  order: ['Step 3 of 3', 'Put your photos in order', ''],
  done: ['', 'Your photos are ready!', ''],
};
function setStep(step) {
  state.step = step;
  const r = $('result');
  r.dataset.step = step;
  $('stepFrame').hidden = step !== 'frame';
  $('stepOrder').hidden = step !== 'order';
  $('stepDone').hidden = step !== 'done';
  const [label, title, hint] = STEP_TEXT[step];
  $('stepLabel').textContent = label;
  $('stepLabel').hidden = !label;
  $('resultTitle').textContent = title;
  $('resultHint').textContent = hint;
  if (step === 'order') { buildOrderTray(); updateOrder(); }
  if (step === 'frame') {
    const shot = state.shots.length > 0;
    $('useFrameBtn').hidden = shot;
    $('framePickBtn').hidden = shot;
    $('toOrderBtn').hidden = !shot;
    buildSeg(); buildPicker();
  }
  if (step === 'done') updateSaveUi();
  window.scrollTo(0, 0);
}

// Start: pick a frame before shooting, so we know how many photos to take.
function openFrames() {
  state.shots = [];
  state.picks = [];
  show('result');
  reconcile('layout');
  applyDefaultCaption();
  $('resultImg').classList.remove('developing');
  setStep('frame');
  render();
}
// After shooting: tap photos in order, with the chosen frame filling in live.
function openOrder(keepPicks = false) {
  state.retakeMode = false; state.retakeSel = [];
  if (!keepPicks) state.picks = state.shots.length < 2 ? [0] : [];
  show('result');
  $('resultImg').classList.remove('developing');
  if (state.shots.length < 2) { finishOrder(); return; }
  setStep('order');
  render();
}
function chooseFrame() {
  state.shotCount = slotCount(currentTemplate(), state.layout);
}
function goToBooth() {
  state.retakeQueue = [];
  chooseFrame();
  setViewfinderAspect();
  resetTray();
  show('booth');
  startCamera();
}

function buildOrderTray() {
  const tray = $('orderTray');
  tray.innerHTML = '';
  tray.style.setProperty('--cols', state.shots.length > 4 ? 3 : Math.max(2, state.shots.length));
  state.shots.forEach((shot, i) => {
    const b = document.createElement('button');
    b.className = 'pick';
    b.dataset.i = i;
    const img = new Image();
    img.src = previewURL(shot);
    img.alt = `Photo ${i + 1}`;
    const badge = document.createElement('span');
    badge.className = 'badge';
    const tag = document.createElement('span');
    tag.className = 'retake-tag';
    tag.textContent = 'Retake';
    b.append(img, badge, tag);
    b.addEventListener('click', () => {
      if (state.retakeMode) {
        const at = state.retakeSel.indexOf(i);
        if (at >= 0) state.retakeSel.splice(at, 1); else state.retakeSel.push(i);
        updateOrder();
        return;
      }
      const at = state.picks.indexOf(i);
      if (at >= 0) state.picks.splice(at, 1); else state.picks.push(i);
      updateOrder();
      render();
    });
    tray.appendChild(b);
  });
}
function updateOrder() {
  const n = state.shots.length;
  [...$('orderTray').children].forEach((b) => {
    const at = state.picks.indexOf(Number(b.dataset.i));
    b.classList.toggle('chosen', at >= 0);
    b.querySelector('.badge').textContent = at >= 0 ? String(at + 1) : '';
    b.setAttribute('aria-label', at >= 0 ? `Photo, spot ${at + 1}` : 'Photo, not placed yet');
  });
  const rm = state.retakeMode;
  [...$('orderTray').children].forEach((b) => b.classList.toggle('retake', rm && state.retakeSel.includes(Number(b.dataset.i))));
  $('orderTray').classList.toggle('retaking', rm);
  $('orderTools').hidden = rm;
  $('orderDoneBtn').hidden = rm;
  $('retakeTools').hidden = !rm;
  const k = state.retakeSel.length;
  $('retakeGoBtn').disabled = !k;
  $('retakeGoBtn').textContent = k ? `Reshoot ${k} photo${k > 1 ? 's' : ''}` : 'Reshoot';
  if (rm) { $('resultHint').textContent = 'Tap the photos you want to reshoot.'; return; }
  const done = orderComplete();
  $('orderDoneBtn').disabled = !done;
  $('resultHint').textContent = done
    ? 'Looks good? Tap a photo again to take it out.'
    : `Tap the photo for spot ${state.picks.length + 1} of ${n}.`;
}

/* ---------------- result rendering ---------------- */
let fontsReady = null;
function loadFonts() {
  if (!fontsReady) {
    fontsReady = document.fonts
      ? Promise.all([
          document.fonts.load('700 40px "Mountains of Christmas"'),
          document.fonts.load('600 20px "Fredoka"'),
        ]).catch(() => {})
      : Promise.resolve();
    // Never wait more than 2.5s for fonts.
    fontsReady = Promise.race([fontsReady, sleep(2500)]);
  }
  return fontsReady;
}

let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  await loadFonts();
  reconcile();
  const template = currentTemplate();
  let overlay = null;
  if (template.kind === 'svg') {
    const g = template.layouts[state.layout];
    try { overlay = await svgImage(personalizeSvg(g.svgText, state.caption, measure)); }
    catch (e) { console.warn('overlay failed', e); }
    if (seq !== renderSeq) return;
  }
  const canvas = document.createElement('canvas');
  compose(canvas, {
    photos: photosForRender(),
    template,
    layout: state.layout,
    caption: state.caption,
    dateText: formatDate(),
    overlay,
  });
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
  if (seq !== renderSeq || !blob) return;
  if (state.blobUrl) URL.revokeObjectURL(state.blobUrl);
  state.blob = blob;
  state.blobUrl = URL.createObjectURL(blob);
  $('resultImg').src = state.blobUrl;
}

async function finishOrder() {
  setStep('done');
  const img = $('resultImg');
  img.classList.remove('developing');
  await render();
  void img.offsetWidth; img.classList.add('developing');
}

// Layout keys on offer; once photos are taken, only those with the same number of spots.
function layoutsOnOffer() {
  const keys = [];
  TEMPLATES.forEach((t) => templateLayouts(t).forEach((k) => { if (!keys.includes(k)) keys.push(k); }));
  const order = (k) => { const [shape, n] = k.split('-'); return Number(n) * 10 + (shape === 'strip' ? 0 : 1); };
  keys.sort((a, b) => order(a) - order(b));
  return state.shots.length ? keys.filter((k) => Number(k.split('-')[1]) === state.shots.length || state.shots.length < 2) : keys;
}
function buildSeg() {
  const seg = $('layoutSeg');
  seg.innerHTML = '';
  const keys = layoutsOnOffer();
  if (!keys.includes(state.layout) && keys.length) { state.layout = keys[0]; reconcile('layout'); applyDefaultCaption(); }
  keys.forEach((k) => {
    const b = document.createElement('button');
    b.className = 'seg-btn';
    b.setAttribute('role', 'radio');
    b.dataset.layout = k;
    b.textContent = layoutLabel(k);
    b.addEventListener('click', () => {
      state.layout = k; reconcile('layout'); applyDefaultCaption(); syncSeg(); buildPicker(); render();
    });
    seg.appendChild(b);
  });
  seg.hidden = keys.length < 2;
  syncSeg();
}
function buildPicker() {
  const p = $('templatePicker');
  p.innerHTML = '';
  TEMPLATES.filter((t) => supports(t, state.layout)).forEach((t) => {
    const b = document.createElement('button');
    b.className = 'tpl-chip';
    b.setAttribute('role', 'radio');
    b.dataset.id = t.id;
    const [a, c] = t.swatch || ['#b3132b', '#fff'];
    b.innerHTML = `<span class="sw" style="background:linear-gradient(135deg, ${a} 0 55%, ${c} 55% 100%)"></span><span></span>`;
    b.lastChild.textContent = t.name;
    b.addEventListener('click', () => {
      state.templateId = t.id; reconcile(); applyDefaultCaption(); markPicker(); render();
    });
    p.appendChild(b);
  });
  markPicker();
}
function markPicker() {
  [...$('templatePicker').children].forEach((b) => {
    const on = b.dataset.id === state.templateId;
    b.classList.toggle('selected', on);
    b.setAttribute('aria-checked', String(on));
  });
}
function syncSeg() {
  document.querySelectorAll('.seg-btn').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.layout === state.layout)));
}

function fileName() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `holiday-photobooth-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.jpg`;
}

const UA = navigator.userAgent || '';
const IS_IOS = /iPad|iPhone|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const IS_ANDROID = /Android/i.test(UA);
function canShareFile() {
  if (!state.blob || !navigator.canShare) return false;
  try { return navigator.canShare({ files: [new File([state.blob], 'x.jpg', { type: 'image/jpeg' })] }); }
  catch { return false; }
}
function updateSaveUi() {
  const share = !!navigator.share;
  // iPhone: the share sheet's "Save Image" puts it in Photos, so one button does both.
  $('shareBtn').hidden = !share || IS_IOS;
  $('saveHint').textContent = IS_IOS
    ? 'Tap Save to Photos, then "Save Image".'
    : IS_ANDROID ? 'Saves to your gallery (Downloads).' : '';
}

function download() {
  if (!state.blobUrl) return;
  const a = document.createElement('a');
  a.href = state.blobUrl;
  a.download = fileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Saved! Look in your Downloads.');
}

function showSaveSheet() {
  $('saveSheetImg').src = state.blobUrl;
  $('saveSheet').hidden = false;
}

function shareFile(onFail) {
  const file = new File([state.blob], fileName(), { type: 'image/jpeg' });
  // Called straight from the tap (no awaits before it) so iOS allows it.
  navigator.share({ files: [file], title: 'Holiday Photo Booth' }).catch((e) => {
    if (e && e.name !== 'AbortError') onFail();
  });
}

function saveToPhotos() {
  if (!state.blob) return;
  if (IS_IOS) {
    if (canShareFile()) shareFile(showSaveSheet);
    else showSaveSheet();
  } else if (IS_ANDROID) {
    download();
  } else {
    download();
  }
}

function share() {
  if (!state.blob) return;
  if (canShareFile()) shareFile(download);
  else download();
}

function invite() {
  const url = location.origin + '/';
  const data = { title: 'Holiday Photo Booth', text: 'Try this Christmas photo booth on your phone!', url };
  if (navigator.share) {
    navigator.share(data).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => toast('Link copied!'), () => toast(url));
  } else {
    toast(url);
  }
}

/* ---------------- photos from the phone (fallback) ---------------- */
function loadImage(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      // copy to a canvas so we can free the object URL
      const c = document.createElement('canvas');
      const max = 1920, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}
async function onFiles(e) {
  const files = [...(e.target.files || [])].slice(0, state.shotCount);
  e.target.value = '';
  if (!files.length) return;
  const imgs = (await Promise.all(files.map(loadImage))).filter(Boolean);
  if (!imgs.length) { toast("Those photos couldn't be opened."); return; }
  if (imgs.length < files.length) toast('Some photos could not be opened.');
  state.shots = imgs;
  stopCamera();
  openOrder();
}
function pickPhotos() { $('fileInput').click(); }

/* ---------------- wiring ---------------- */
$('enterBtn').addEventListener('click', () => { audioCtx(); openFrames(); });
$('useFrameBtn').addEventListener('click', () => { audioCtx(); goToBooth(); });
$('framePickBtn').addEventListener('click', () => { chooseFrame(); pickPhotos(); });
$('errPickBtn').addEventListener('click', pickPhotos);
$('fileInput').addEventListener('change', onFiles);
$('retryCamBtn').addEventListener('click', startCamera);
$('backBtn').addEventListener('click', () => {
  state.abort = true; stopCamera();
  if (state.retakeQueue.length) { state.retakeQueue = []; openOrder(true); } else openFrames();
});
$('flipBtn').addEventListener('click', () => {
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  startCamera();
});
$('soundBtn').addEventListener('click', () => {
  state.sound = !state.sound;
  $('soundBtn').setAttribute('aria-pressed', String(state.sound));
  $('soundBtn').innerHTML = state.sound ? '&#128276;' : '&#128277;';
  $('soundBtn').setAttribute('aria-label', state.sound ? 'Sound on' : 'Sound off');
});
$('shutterBtn').addEventListener('click', runSession);

let capTimer;
$('captionInput').addEventListener('input', (e) => {
  state.caption = e.target.value;
  state.captionEdited = true;
  clearTimeout(capTimer);
  capTimer = setTimeout(render, 250);
});
$('toOrderBtn').addEventListener('click', () => {
  if (state.shots.length < 2) { state.picks = [0]; finishOrder(); return; }
  if (!orderComplete()) state.picks = [];
  setStep('order');
  render();
});
$('orderDoneBtn').addEventListener('click', finishOrder);
$('retakeModeBtn').addEventListener('click', () => { state.retakeMode = true; state.retakeSel = []; updateOrder(); });
$('retakeCancelBtn').addEventListener('click', () => { state.retakeMode = false; state.retakeSel = []; updateOrder(); });
$('retakeGoBtn').addEventListener('click', () => {
  if (!state.retakeSel.length) return;
  state.retakeQueue = state.retakeSel.slice().sort((a, b) => a - b);
  state.retakeMode = false; state.retakeSel = [];
  audioCtx();
  setViewfinderAspect();
  resetTray(state.retakeQueue.length);
  show('booth');
  startCamera();
});
$('orderKeepBtn').addEventListener('click', () => { state.picks = state.shots.map((_, i) => i); updateOrder(); render(); });
$('orderResetBtn').addEventListener('click', () => { state.picks = []; updateOrder(); render(); });
$('backToFrameBtn').addEventListener('click', () => { setStep('frame'); render(); });
$('changeFrameBtn').addEventListener('click', () => { setStep('frame'); render(); });
$('reorderBtn').addEventListener('click', () => { state.picks = []; setStep('order'); render(); });
$('shareBtn').addEventListener('click', share);
$('saveBtn').addEventListener('click', saveToPhotos);
$('saveSheetClose').addEventListener('click', () => { $('saveSheet').hidden = true; });
$('inviteBtn').addEventListener('click', invite);
$('againBtn').addEventListener('click', goToBooth);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.running) { state.abort = true; }
});

// Test hook for automated checks.
window.__booth = { state, render, TEMPLATES };
loadFonts();
loadDesignTemplates();
