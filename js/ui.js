// Utilitários de interface: escape, formatação, modal e toast.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const todayKey = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export const num = (n) => (n == null || Number.isNaN(n) ? '—' : nf.format(n));
export const kg = (n) => `${num(n)} kg`;

export const fmtDate = (iso, opts = { day: '2-digit', month: 'short' }) =>
  new Date(iso).toLocaleDateString('pt-BR', opts);
export const fmtDateLong = (iso) =>
  new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export const weekday = (iso) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'long' });
export const fmtDur = (ms) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;
};
export const relDay = (iso) => {
  const days = Math.round((new Date(todayKey()) - new Date(todayKey(new Date(iso)))) / 86400000);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  if (days < 7) return `${days} dias atrás`;
  return fmtDate(iso);
};

let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
}

/**
 * Abre um modal. `body` é HTML. `actions` é uma lista de {label, cls, onClick(close, root)}.
 * Retorna { root, close }.
 */
export function modal({ title, body, actions = [], wide = false, onMount }) {
  const root = document.createElement('div');
  root.className = 'modal-bg';
  root.innerHTML = `
    <div class="modal ${wide ? 'wide' : ''}" role="dialog">
      <div class="modal-head"><h2>${title}</h2><button class="btn icon ghost" data-x><span class="ms">close</span></button></div>
      <div class="modal-body">${body}</div>
      ${actions.length ? `<div class="modal-foot">${actions.map((a, i) => `<button class="btn ${a.cls || ''}" data-a="${i}">${a.label}</button>`).join('')}</div>` : ''}
    </div>`;
  const close = () => { root.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
  root.querySelector('[data-x]').onclick = close;
  actions.forEach((a, i) => { root.querySelector(`[data-a="${i}"]`).onclick = () => a.onClick?.(close, root); });
  $('#modal-root').appendChild(root);
  onMount?.(root, close);
  return { root, close };
}

export function confirmDialog(text, okLabel = 'Confirmar', danger = true) {
  return new Promise((resolve) => {
    modal({
      title: 'Confirmar',
      body: `<p>${text}</p>`,
      actions: [
        { label: 'Cancelar', cls: 'ghost', onClick: (c) => { c(); resolve(false); } },
        { label: okLabel, cls: danger ? 'danger' : 'primary', onClick: (c) => { c(); resolve(true); } },
      ],
    });
  });
}

export const empty = (icon, text, extra = '') =>
  `<div class="empty"><span class="ms">${icon}</span><p>${text}</p>${extra}</div>`;
