import { normalizeContact, toVCard } from './contact.js';
import { loadContact, saveContact } from './db.js';
const $ = selector => document.querySelector(selector);
let current = null, sequence = 0, writable = false;
const form = $('#contact-form');
function notify(text, error = false) { $('#message').textContent = text; $('#message').classList.toggle('error', error); }
function socialRow(data = { label: '', url: '' }) {
  const id = ++sequence; const row = document.createElement('div'); row.className = 'social-row';
  const fields = document.createElement('div'); fields.className = 'social-fields';
  for (const [key, label, placeholder, max] of [['label', 'Red social', 'Ej. LinkedIn', 25], ['url', 'Enlace al perfil', 'https://…', 180]]) {
    const text = document.createElement('label'); text.htmlFor = `social-${id}-${key}`; text.textContent = label;
    const input = document.createElement('input'); input.id = text.htmlFor; input.dataset.field = key; input.value = data[key]; input.maxLength = max; input.placeholder = placeholder; input.type = key === 'url' ? 'url' : 'text';
    fields.append(text, input);
  }
  const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'remove'; remove.textContent = '×'; remove.setAttribute('aria-label', 'Quitar enlace de red social');
  remove.addEventListener('click', () => { row.remove(); updateAddButton(); update(); $('#add-social').focus(); });
  row.append(fields, remove); $('#socials').append(row); updateAddButton(); return row;
}
function updateAddButton() { $('#add-social').disabled = $('#socials').children.length >= 3; }
function rawContact() {
  return { name: $('#name').value, title: $('#title').value, phone: $('#phone').value,
    socials: [...$('#socials').children].map(row => ({ label: row.querySelector('[data-field="label"]').value, url: row.querySelector('[data-field="url"]').value })) };
}
function drawQR(value) {
  const qr = window.qrcode(0, 'M'); qr.addData(value, 'Byte'); qr.make();
  const count = qr.getModuleCount(); const cell = Math.max(4, Math.floor(440 / (count + 8))); const size = (count + 8) * cell;
  const canvas = $('#qr'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size); ctx.fillStyle = '#111';
  for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) if (qr.isDark(row, col)) ctx.fillRect((col + 4) * cell, (row + 4) * cell, cell, cell);
}
function update() {
  const raw = rawContact();
  $('#card-name').textContent = raw.name.trim() || 'Tu nombre'; $('#card-title').textContent = raw.title.trim() || (raw.name.trim() ? '' : 'Tu puesto');
  $('#card-phone').textContent = raw.phone.trim() || 'Tu teléfono'; $('#card-socials').replaceChildren();
  current = null; imageKey = ''; pendingImage = null; $('#share').disabled = $('#download').disabled = true; $('#qr-hint').hidden = false;
  try {
    const contact = normalizeContact(raw); drawQR(toVCard(contact)); current = contact;
    $('#qr-hint').hidden = true; $('#share').disabled = $('#download').disabled = false;
    $('#qr').setAttribute('aria-label', `Código QR con los datos de contacto de ${contact.name}`);
    contact.socials.forEach(social => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = social.url; a.textContent = social.label; a.target = '_blank'; a.rel = 'noopener noreferrer'; li.append(a); $('#card-socials').append(li); });
    const key = toVCard(contact); imageKey = key;
    imageFile().then(file => { if (imageKey === key) pendingImage = file; }).catch(() => {});
  } catch { /* Los errores se explican al guardar; el borrador puede estar incompleto. */ }
  $('#save-state').textContent = writable ? 'Cambios sin guardar' : '';
}
form.addEventListener('input', update);
$('#add-social').addEventListener('click', () => { if ($('#socials').children.length < 3) socialRow().querySelector('input').focus(); update(); });
form.addEventListener('submit', async event => {
  event.preventDefault(); $('#save').disabled = true;
  try { const contact = normalizeContact(rawContact()); drawQR(toVCard(contact)); await saveContact(contact); update(); $('#save-state').textContent = 'Guardada'; notify('Tarjeta guardada.'); }
  catch (error) { notify(error instanceof Error ? error.message : 'No se pudo guardar la tarjeta.', true); }
  finally { $('#save').disabled = !writable; }
});
function contactFile() { return new File([toVCard(current)], 'contacto.vcf', { type: 'text/vcard' }); }
function download(file) {
  const url = URL.createObjectURL(file); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 3000);
}
$('#download').addEventListener('click', () => { if (current) download(contactFile()); });
function imageFile() {
  const card = document.createElement('canvas'); card.width = 1000; card.height = 2200;
  const ctx = card.getContext('2d'); ctx.fillStyle = '#e5ecdf'; ctx.fillRect(0, 0, 1000, 2200); ctx.fillStyle = '#202923';
  ctx.font = '500 32px sans-serif'; ctx.fillText('QRme', 70, 90);
  function wrap(text, y, font, lineHeight) {
    ctx.font = font; let line = '';
    for (const char of text) { if (ctx.measureText(line + char).width > 850) { ctx.fillText(line, 70, y); y += lineHeight; line = ''; } line += char; }
    if (line) ctx.fillText(line, 70, y); return y + lineHeight;
  }
  let y = wrap(current.name, 180, '500 48px sans-serif', 58);
  if (current.title) y = wrap(current.title, y + 4, '28px sans-serif', 36);
  const qr = $('#qr'); const qrY = y + 40; ctx.imageSmoothingEnabled = false; ctx.drawImage(qr, 200, qrY, 600, 600);
  y = qrY + 675; y = wrap(current.phone, y, '32px sans-serif', 40);
  current.socials.forEach(s => { y = wrap(s.label + ': ' + s.url, y + 8, '22px sans-serif', 28); });
  const cropped = document.createElement('canvas'); cropped.width = 1000; cropped.height = Math.ceil(y + 55);
  cropped.getContext('2d').drawImage(card, 0, 0);
  return new Promise((resolve, reject) => cropped.toBlob(blob => blob ? resolve(new File([blob], 'tarjeta-qrme.png', { type: 'image/png' })) : reject(new Error('No se pudo crear la imagen.')), 'image/png'));
}
let pendingImage = null, imageKey = '';
$('#share').addEventListener('click', async () => {
  if (!current) return;
  const file = contactFile();
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: current.name }); return; }
    if (!navigator.share) { download(file); notify('Este navegador no permite compartir. Se descargó el contacto.'); return; }
    const key = toVCard(current);
    if (imageKey === key && pendingImage && navigator.canShare?.({ files: [pendingImage] })) await navigator.share({ files: [pendingImage], title: current.name });
    else await navigator.share({ title: current.name, text: toVCard(current) });
  } catch (error) { if (error.name !== 'AbortError') notify('No se pudo compartir. Puedes guardar el archivo de contacto.', true); }
});
let installPrompt;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('#install').hidden = false; });
$('#install').addEventListener('click', async () => { if (!installPrompt) return; await installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('#install').hidden = true; });
window.addEventListener('appinstalled', () => { installPrompt = null; $('#install').hidden = true; });
new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting) && current) drawQR(toVCard(current));
}).observe($('#qr'));
window.addEventListener('pageshow', () => { if (current) drawQR(toVCard(current)); });
try {
  const stored = await loadContact();
  if (stored) { const c = normalizeContact(stored); $('#name').value = c.name; $('#title').value = c.title; $('#phone').value = c.phone; c.socials.forEach(socialRow); }
  writable = true; $('#save').disabled = false; update(); $('#save-state').textContent = stored ? 'Guardada' : '';
} catch { notify('No se pudo recuperar la tarjeta. Revisa el almacenamiento del navegador antes de guardar.', true); update(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => notify('No se pudo preparar el modo sin conexión. Conéctate y recarga.', true));
