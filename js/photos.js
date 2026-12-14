// Fotos de evolução física: guardadas no IndexedDB deste navegador (privadas — não saem do computador,
// não são enviadas a nenhum servidor). As imagens são redimensionadas antes de salvar.

const DB = 'fitness-ai-photos';
const STORE = 'photos';
export const PHOTO_CATEGORIES = { frente: 'Frente', costas: 'Costas', lateral: 'Lateral' };

let dbp = null;
function db() {
  dbp ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
      s.createIndex('date', 'date');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transação abortada'));
  });
}

/** Lista as fotos (sem duplicar blobs na memória além do necessário), ordem cronológica. */
export async function listPhotos() {
  const all = await tx('readonly', (s) => s.getAll());
  return all.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

export async function addPhoto({ blob, date, category, notes }) {
  if (!(blob instanceof Blob)) throw new Error('Arquivo inválido');
  if (!PHOTO_CATEGORIES[category]) throw new Error('Categoria inválida');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Data inválida');
  const rec = { id: crypto.randomUUID(), blob, date, category, notes: notes || '', createdAt: new Date().toISOString() };
  await tx('readwrite', (s) => s.add(rec));
  return rec;
}

export const updatePhoto = (rec) => tx('readwrite', (s) => s.put(rec));
export const deletePhoto = (id) => tx('readwrite', (s) => s.delete(id));

/** Redimensiona para no máximo 1600 px e converte para JPEG. */
export async function compressImage(file, max = 1600, quality = 0.85) {
  if (!file.type.startsWith('image/')) throw new Error('Selecione um arquivo de imagem');
  if (file.size > 30 * 1024 * 1024) throw new Error('Imagem maior que 30 MB');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Formato de imagem não suportado pelo navegador'); });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao processar imagem'))), 'image/jpeg', quality));
}

const blobToDataURL = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

/** Fotos serializadas para o backup JSON (imagem em base64). */
export async function exportPhotos() {
  const all = await listPhotos();
  return Promise.all(all.map(async (p) => ({
    id: p.id, date: p.date, category: p.category, notes: p.notes, createdAt: p.createdAt, data: await blobToDataURL(p.blob),
  })));
}

/** Valida as fotos de um backup antes de qualquer alteração. Lança erro se algo estiver inválido. */
export async function decodePhotos(list) {
  if (!Array.isArray(list)) throw new Error('Lista de fotos inválida no backup');
  return Promise.all(list.map(async (p, i) => {
    if (!PHOTO_CATEGORIES[p.category] || !/^\d{4}-\d{2}-\d{2}$/.test(p.date) || !/^data:image\/[a-z+]+;base64,/.test(p.data || '')) {
      throw new Error(`Foto ${i + 1} do backup está inválida`);
    }
    const blob = await (await fetch(p.data)).blob();
    return { id: p.id || crypto.randomUUID(), blob, date: p.date, category: p.category, notes: p.notes || '', createdAt: p.createdAt || new Date().toISOString() };
  }));
}

/** Substitui todas as fotos pelas do backup (em uma única transação: tudo ou nada). */
export async function replacePhotos(records) {
  await tx('readwrite', (s) => { s.clear(); records.forEach((r) => s.put(r)); });
}

/** Data da foto pelo arquivo (última modificação), como sugestão. */
export const fileDate = (file) => {
  const d = new Date(file.lastModified || Date.now());
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
