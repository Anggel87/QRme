import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';
import { normalizeContact, toVCard, foldLine } from '../contact.js';
const contact = { name: 'Ángel Rivera', title: 'Desarrollador', phone: '+52 123 456 7890', socials: [{ label: 'GitHub', url: 'https://github.com/example' }] };
test('vCard contains actual contact data without depending on a hosted profile', () => {
  const card = toVCard(contact); assert.match(card, /BEGIN:VCARD\r\nVERSION:3.0/); assert.match(card, /FN:Ángel Rivera/); assert.match(card, /TEL;TYPE=CELL:\+521234567890/); assert.match(card, /URL:https:\/\/github.com\/example/); assert.ok(card.endsWith('END:VCARD\r\n'));
});
test('escapes punctuation and rejects injected vCard fields', () => {
  assert.match(toVCard({ ...contact, name: 'Rivera; Ángel, Jr.' }), /FN:Rivera\\; Ángel\\, Jr\./);
  assert.throws(() => normalizeContact({ ...contact, name: 'Nombre\nTEL:123' }));
});
test('rejects unsafe links and incomplete contacts', () => {
  assert.throws(() => normalizeContact({ ...contact, name: '' }));
  assert.throws(() => normalizeContact({ ...contact, phone: 'abc123' }));
  assert.throws(() => normalizeContact({ ...contact, socials: [{ label: 'Perfil', url: 'javascript:alert(1)' }] }));
  assert.throws(() => normalizeContact({ ...contact, socials: [{ label: '', url: 'https://example.com' }] }));
});
test('folding respects UTF-8 byte limits and preserves accented text', () => {
  const text = 'TITLE:' + 'á漢'.repeat(50); const folded = foldLine(text);
  for (const line of folded.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), text);
});
const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
function worker() {
  const handlers = {}, deleted = []; let network = 0;
  const scope = 'https://example.test/QRme/';
  const cache = { addAll: async files => { for (const file of files) await access(new URL('../' + file, import.meta.url)); }, match: async () => new Response('cached') };
  vm.runInNewContext(source, { URL, Response, self: { registration: { scope }, location: { origin: 'https://example.test' }, clients: { claim: async () => {} }, addEventListener: (name, fn) => handlers[name] = fn }, caches: { open: async () => cache, keys: async () => ['qrme-shell-v3','qrme-shell-old','mywallet-plus-shell-v3'], delete: async key => deleted.push(key) }, fetch: async () => { network++; throw new Error('offline'); } });
  return { handlers, deleted, network: () => network };
}
test('all offline shell assets exist, including QR library', async () => {
  let pending; worker().handlers.install({ waitUntil: p => pending = p }); await pending;
});
test('cache cleanup preserves other applications on GitHub Pages', async () => {
  let pending; const w = worker(); w.handlers.activate({ waitUntil: p => pending = p }); await pending; assert.deepEqual(w.deleted, ['qrme-shell-old']);
});
test('shell is cache first and supports GitHub Pages subpath', async () => {
  let pending; const w = worker(); w.handlers.fetch({ request: { method: 'GET', url: 'https://example.test/QRme/app.js', mode: 'cors' }, respondWith: p => pending = p });
  assert.equal(await (await pending).text(), 'cached'); assert.equal(w.network(), 0);
});
test('QR generator encodes UTF-8 vCard locally', async () => {
  const ctx = vm.createContext({});
  vm.runInContext(await readFile(new URL('../vendor/qrcode.js', import.meta.url), 'utf8'), ctx);
  vm.runInContext(await readFile(new URL('../vendor/qrcode-utf8.js', import.meta.url), 'utf8'), ctx);
  ctx.vcard = toVCard(contact);
  const count = vm.runInContext("const qr = qrcode(0, 'M'); qr.addData(vcard, 'Byte'); qr.make(); qr.getModuleCount()", ctx);
  assert.ok(count >= 21);
});
