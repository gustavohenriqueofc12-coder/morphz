// Galeria de evolução física: upload, data, categorias (frente/costas/lateral),
// organização cronológica, comparação lado a lado e exclusão. Fotos ficam só neste navegador.
import { listPhotos, addPhoto, deletePhoto, updatePhoto, compressImage, fileDate, PHOTO_CATEGORIES } from '../photos.js';
import { esc, modal, toast, confirmDialog, fmtDate, todayKey, empty } from '../ui.js';

const ui = { cat: '', order: 'desc', compare: false, selected: [] };
let urls = [];
const revoke = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
const urlFor = (p) => { const u = URL.createObjectURL(p.blob); urls.push(u); return u; };
const fmt = (d) => fmtDate(d + 'T12:00:00', { day: '2-digit', month: 'short', year: 'numeric' });
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

export async function gallery(box) {
  revoke();
  let photos;
  try {
    photos = await listPhotos();
  } catch (e) {
    box.innerHTML = `<div class="card">${empty('error', 'Não foi possível abrir o armazenamento de fotos do navegador (modo privado ou permissão bloqueada).')}</div>`;
    console.error(e);
    return;
  }
  const shown = photos.filter((p) => !ui.cat || p.category === ui.cat);
  if (ui.order === 'desc') shown.reverse();
  const groups = {};
  shown.forEach((p) => { (groups[p.date] ||= []).push(p); });
  ui.selected = ui.selected.filter((id) => photos.some((p) => p.id === id));

  box.innerHTML = `
    <div class="row wrap between">
      <div class="row wrap">
        <label class="btn primary"><span class="ms">add_a_photo</span>Adicionar fotos<input type="file" accept="image/*" multiple hidden data-up></label>
        <button class="btn ${ui.compare ? 'primary' : ''}" data-cmp><span class="ms">compare</span>${ui.compare ? `Selecione 2 fotos (${ui.selected.length}/2)` : 'Comparar'}</button>
      </div>
      <div class="row wrap">
        <div class="chips"><button class="chip ${!ui.cat ? 'on' : ''}" data-cat="">Todas</button>${Object.entries(PHOTO_CATEGORIES).map(([k, v]) => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-cat="${k}">${v}</button>`).join('')}</div>
        <select class="input" id="ord" style="width:auto"><option value="desc" ${ui.order === 'desc' ? 'selected' : ''}>Mais recentes primeiro</option><option value="asc" ${ui.order === 'asc' ? 'selected' : ''}>Mais antigas primeiro</option></select>
      </div>
    </div>
    ${photos.length >= 2 ? `<div class="row wrap mt">${Object.entries(PHOTO_CATEGORIES).filter(([k]) => photos.filter((p) => p.category === k).length >= 2).map(([k, v]) => `<button class="btn sm ghost" data-firstlast="${k}"><span class="ms">swap_horiz</span>${v}: primeira × última</button>`).join('')}</div>` : ''}
    <p class="xs dim mt"><span class="ms" style="font-size:14px">lock</span> As fotos ficam armazenadas somente neste navegador (IndexedDB). Não são enviadas a nenhum servidor; entram no backup do Perfil → Backup.</p>
    <div class="mt">${shown.length ? Object.entries(groups).map(([date, list]) => `
      <div class="mt"><div class="label" style="margin-bottom:8px">${fmt(date)}</div>
        <div class="photo-grid">${list.map((p) => `
          <div class="photo ${ui.selected.includes(p.id) ? 'sel' : ''}" data-id="${p.id}">
            <img src="${urlFor(p)}" alt="${PHOTO_CATEGORIES[p.category]} ${date}" loading="lazy">
            ${ui.selected.includes(p.id) ? `<span class="selmark">${ui.selected.indexOf(p.id) + 1}</span>` : ''}
            <div class="cap"><b>${PHOTO_CATEGORIES[p.category]}</b>${p.notes ? ` · ${esc(p.notes)}` : ''}</div>
          </div>`).join('')}</div></div>`).join('')
    : `<div class="card">${empty('photo_camera', photos.length ? 'Nenhuma foto nesta categoria.' : 'Registre fotos de frente, costas e lateral para acompanhar sua evolução visual.')}</div>`}</div>`;

  box.querySelector('#ord').onchange = (e) => { ui.order = e.target.value; gallery(box); };
  box.querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => { ui.cat = b.dataset.cat; gallery(box); });
  box.querySelector('[data-cmp]').onclick = () => { ui.compare = !ui.compare; ui.selected = []; gallery(box); };
  box.querySelectorAll('[data-firstlast]').forEach((b) => b.onclick = () => {
    const list = photos.filter((p) => p.category === b.dataset.firstlast);
    compareModal(list[0], list.at(-1));
  });
  box.querySelector('[data-up]').onchange = (e) => uploadDialog([...e.target.files], () => gallery(box));
  box.querySelectorAll('.photo[data-id]').forEach((el) => el.onclick = () => {
    const p = photos.find((x) => x.id === el.dataset.id);
    if (ui.compare) {
      if (ui.selected.includes(p.id)) ui.selected = ui.selected.filter((x) => x !== p.id);
      else ui.selected = [...ui.selected, p.id].slice(-2);
      if (ui.selected.length === 2) {
        const [a, b] = ui.selected.map((id) => photos.find((x) => x.id === id)).sort((x, y) => x.date.localeCompare(y.date));
        compareModal(a, b);
      }
      gallery(box);
      return;
    }
    viewer(p, () => gallery(box));
  });
}

function uploadDialog(files, done) {
  if (!files.length) return;
  const bad = files.find((f) => !f.type.startsWith('image/'));
  if (bad) { toast(`“${bad.name}” não é uma imagem`); return; }
  modal({
    title: `Adicionar ${files.length} foto${files.length > 1 ? 's' : ''}`,
    body: `<div class="grid g2">
      <label class="field"><span>Data da foto</span><input class="input" type="date" id="pd" value="${fileDate(files[0])}" max="${todayKey()}"></label>
      <label class="field"><span>Categoria</span><select class="input" id="pc">${Object.entries(PHOTO_CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="field span2"><span>Observação (opcional)</span><input class="input" id="pn" placeholder="ex.: em jejum, mesma iluminação"></label></div>
      <p class="xs dim mt">Para várias fotos, a mesma data e categoria são aplicadas a todas (dá para editar depois). As imagens são reduzidas para no máximo 1600 px.</p>`,
    actions: [{ label: 'Salvar', cls: 'primary', onClick: async (close, r) => {
      const date = r.querySelector('#pd').value;
      if (!date || date > todayKey()) { toast('Data inválida'); return; }
      const btn = r.querySelector('.modal-foot .primary');
      btn.disabled = true; btn.textContent = 'Salvando...';
      let ok = 0;
      for (const f of files) {
        try {
          await addPhoto({ blob: await compressImage(f), date, category: r.querySelector('#pc').value, notes: r.querySelector('#pn').value });
          ok++;
        } catch (e) { toast(`${f.name}: ${e.message}`); }
      }
      close();
      if (ok) toast(`${ok} foto${ok > 1 ? 's' : ''} salva${ok > 1 ? 's' : ''}`);
      done();
    } }],
  });
}

function viewer(p, done) {
  const u = URL.createObjectURL(p.blob);
  modal({
    title: `${PHOTO_CATEGORIES[p.category]} · ${fmt(p.date)}`,
    wide: true,
    body: `<img src="${u}" style="width:100%;max-height:65vh;object-fit:contain;border-radius:14px;background:#000">
      <div class="grid g3 mt">
        <label class="field"><span>Data</span><input class="input" type="date" id="vd" value="${p.date}" max="${todayKey()}"></label>
        <label class="field"><span>Categoria</span><select class="input" id="vc">${Object.entries(PHOTO_CATEGORIES).map(([k, v]) => `<option value="${k}" ${k === p.category ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field"><span>Observação</span><input class="input" id="vn" value="${esc(p.notes)}"></label>
      </div>`,
    actions: [
      { label: '<span class="ms">delete</span>Excluir', cls: 'ghost danger', onClick: async (c) => {
        if (!(await confirmDialog('Excluir esta foto definitivamente?', 'Excluir'))) return;
        await deletePhoto(p.id); URL.revokeObjectURL(u); c(); toast('Foto excluída'); done();
      } },
      { label: 'Salvar alterações', cls: 'primary', onClick: async (c, r) => {
        const date = r.querySelector('#vd').value;
        if (!date || date > todayKey()) { toast('Data inválida'); return; }
        await updatePhoto({ ...p, date, category: r.querySelector('#vc').value, notes: r.querySelector('#vn').value });
        URL.revokeObjectURL(u); c(); toast('Foto atualizada'); done();
      } },
    ],
  });
}

function compareModal(a, b) {
  if (!a || !b) return;
  const ua = URL.createObjectURL(a.blob); const ub = URL.createObjectURL(b.blob);
  const d = daysBetween(a.date, b.date);
  const { root } = modal({
    title: 'Comparação lado a lado',
    wide: true,
    body: `<div class="compare">
        <figure><img src="${ua}" alt=""><figcaption><b>${fmt(a.date)}</b> · ${PHOTO_CATEGORIES[a.category]}</figcaption></figure>
        <figure><img src="${ub}" alt=""><figcaption><b>${fmt(b.date)}</b> · ${PHOTO_CATEGORIES[b.category]}</figcaption></figure>
      </div>
      <p class="small muted mt" style="text-align:center">Intervalo: <b class="green">${d} dia${Math.abs(d) === 1 ? '' : 's'}</b>${a.category !== b.category ? ' · atenção: categorias diferentes' : ''}</p>`,
  });
  const obs = new MutationObserver(() => { if (!root.isConnected) { URL.revokeObjectURL(ua); URL.revokeObjectURL(ub); obs.disconnect(); } });
  obs.observe(document.getElementById('modal-root'), { childList: true });
}
