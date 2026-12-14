// Seletor de exercício reutilizável (fichas, sessão e substituição).
import { loadLibrary, searchLibrary, MUSCLES, EQUIPMENT } from '../exercises.js';
import { modal, esc } from '../ui.js';

export function pickExercise({ title = 'Adicionar exercício', muscle = '', suggestions = [] } = {}) {
  return new Promise(async (resolve) => {
    const lib = await loadLibrary();
    let done = false;
    const { root, close } = modal({
      title,
      wide: true,
      body: `
        <div class="search"><span class="ms">search</span><input class="input" id="pk-q" placeholder="Pesquisar em português ou inglês: supino, agachamento, row..." autofocus></div>
        <div class="row wrap mt">
          <select class="input" id="pk-m" style="width:auto"><option value="">Todos os músculos</option>${Object.entries(MUSCLES).map(([k, v]) => `<option value="${k}" ${k === muscle ? 'selected' : ''}>${v}</option>`).join('')}</select>
          <select class="input" id="pk-e" style="width:auto"><option value="">Todo equipamento</option>${Object.entries(EQUIPMENT).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
        </div>
        ${suggestions.length ? `<div class="label mt">Alternativas sugeridas</div><div class="list" id="pk-s">${suggestions.map(row).join('')}</div><div class="label mt">Todos</div>` : ''}
        <div class="list mt" id="pk-r"></div>`,
      onMount: (r) => setTimeout(() => r.querySelector('#pk-q').focus(), 50),
    });
    function row(x) {
      return `<div class="li" style="cursor:pointer" data-id="${esc(x.id)}">
        <img class="thumb" src="${x.images[0] || ''}" loading="lazy" alt="">
        <div class="grow"><div class="title">${esc(x.name)}</div>
          <div class="xs muted">${x.translated ? esc(x.nameEn) + ' · ' : ''}${MUSCLES[x.muscle]} · ${EQUIPMENT[x.equipment]}</div></div>
        <span class="ms green">add_circle</span></div>`;
    }
    const draw = () => {
      const res = searchLibrary(lib, {
        q: root.querySelector('#pk-q').value,
        muscle: root.querySelector('#pk-m').value,
        equipment: root.querySelector('#pk-e').value,
      }).filter((x) => !['stretching', 'cardio'].includes(x.category) || root.querySelector('#pk-q').value);
      root.querySelector('#pk-r').innerHTML = res.slice(0, 60).map(row).join('') || '<p class="muted">Nada encontrado.</p>';
    };
    root.addEventListener('input', draw);
    root.addEventListener('change', draw);
    root.addEventListener('click', (e) => {
      const li = e.target.closest('[data-id]');
      if (!li) return;
      done = true;
      close();
      resolve(lib.byId[li.dataset.id]);
    });
    const obs = new MutationObserver(() => { if (!root.isConnected) { obs.disconnect(); if (!done) resolve(null); } });
    obs.observe(document.getElementById('modal-root'), { childList: true });
    draw();
  });
}
