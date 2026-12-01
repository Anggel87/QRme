let dbPromise;
async function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('qrme', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('settings');
    request.onerror = () => { dbPromise = null; reject(request.error); };
    request.onblocked = () => { dbPromise = null; reject(new Error('Cierra otras pestañas de QRme y recarga.')); };
    request.onsuccess = () => { const db = request.result; db.onversionchange = () => { db.close(); dbPromise = null; }; resolve(db); };
  });
  return dbPromise;
}
async function transact(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', mode);
    const request = action(tx.objectStore('settings'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = tx.onerror = () => reject(tx.error || new Error('No se pudo acceder al almacenamiento local.'));
  });
}
export const loadContact = () => transact('readonly', store => store.get('contact'));
export const saveContact = contact => transact('readwrite', store => store.put(contact, 'contact'));
