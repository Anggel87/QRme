import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const allowed = new Set(['index.html','styles.css','app.js','contact.js','db.js','sw.js','manifest.json','vendor/qrcode.js','vendor/qrcode-utf8.js','icons/icon-192.png','icons/icon-512.png','icons/maskable-192.png','icons/maskable-512.png']);
const mime = { html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',json:'application/json; charset=utf-8',png:'image/png' };
createServer(async (req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const name = pathname === '/' || pathname === '/QRme/' ? 'index.html' : pathname.replace(/^\/(?:QRme\/)?/, '');
    if (!allowed.has(name)) { res.writeHead(404); res.end('No encontrado'); return; }
    const content = await readFile(new URL(name,import.meta.url));
    res.writeHead(200,{'Content-Type':mime[name.split('.').pop()],'Cache-Control':'no-cache'});res.end(content);
  } catch { res.writeHead(404);res.end('No encontrado'); }
}).listen(4174,'127.0.0.1',()=>console.log('QRme: http://127.0.0.1:4174/QRme/'));
