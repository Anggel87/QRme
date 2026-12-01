export function normalizeContact(raw) {
  const name = String(raw.name || '').trim();
  const title = String(raw.title || '').trim();
  const phone = String(raw.phone || '').trim();
  if (!name || name.length > 60 || /[\r\n\x00-\x1f]/.test(name)) throw new Error('Escribe un nombre de hasta 60 caracteres.');
  if (title.length > 70 || /[\r\n\x00-\x1f]/.test(title)) throw new Error('El puesto debe tener hasta 70 caracteres.');
  if (!/^\+?[\d ()\-.]{7,25}$/.test(phone) || phone.replace(/\D/g, '').length < 7 || phone.replace(/\D/g, '').length > 15) throw new Error('Revisa el teléfono: utiliza de 7 a 15 dígitos e incluye el código de país.');
  if (!Array.isArray(raw.socials) || raw.socials.length > 3) throw new Error('Puedes agregar hasta tres redes sociales.');
  const socials = raw.socials.filter(item => item.label.trim() || item.url.trim()).map(item => {
    const label = item.label.trim(); const value = item.url.trim();
    if (!label || label.length > 25 || /[\r\n\x00-\x1f]/.test(label)) throw new Error('Escribe un nombre para cada red social (máximo 25 caracteres).');
    let url;
    try { url = new URL(value); } catch { throw new Error('Cada red necesita un enlace completo que empiece con https:// o http://.'); }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.href.length > 180) throw new Error('Usa enlaces http(s) de hasta 180 caracteres, sin credenciales.');
    return { label, url: url.href };
  });
  return { name, title, phone, socials };
}
const escape = value => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
export function foldLine(line) {
  let result = '', length = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (length + bytes > 75) { result += '\r\n '; length = 1; }
    result += char; length += bytes;
  }
  return result;
}
export function toVCard(raw) {
  const c = normalizeContact(raw);
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:;${escape(c.name)};;;`, `FN:${escape(c.name)}`,
    ...(c.title ? [`TITLE:${escape(c.title)}`] : []), `TEL;TYPE=CELL:${c.phone.replace(/[^+\d]/g, '')}`,
    ...c.socials.flatMap((social, i) => [`item${i + 1}.URL:${escape(social.url)}`, `item${i + 1}.X-ABLabel:${escape(social.label)}`]),
    'END:VCARD'].map(foldLine).join('\r\n') + '\r\n';
}
