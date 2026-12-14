// Biblioteca de exercícios: pesquisa enquanto digita, filtros combinados, detalhes e alternativas.
import { S, save, exerciseSeries } from '../store.js';
import { esc, modal, toast, kg, num } from '../ui.js';
import { loadLibrary, searchLibrary, alternatives, MUSCLES, EQUIPMENT, LEVELS, CATEGORIES, FORCE, MECHANIC } from '../exercises.js';
import { exEntry } from './workouts.js';

const PAGE = 48;
const filters = { q: '', muscle: '', equipment: '', level: '', force: '', category: '' };

export default async function library(el, params) {
  el.innerHTML = '<p class="muted">Carregando biblioteca...</p>';
  const lib = await loadLibrary();
  if (params[0]) return detail(el, lib, params[0]);

  let shown = PAGE;
  el.innerHTML = `
    <div class="page-head"><div><h1>Biblioteca de exercícios</h1><p class="sub">${lib.length} exercícios com fotos · pesquise em português ou inglês</p></div></div>
    <div class="search"><span class="ms">search</span><input class="input" id="lq" placeholder="Supino, agachamento, remada, bíceps, halteres..." value="${esc(filters.q)}"></div>
    <div class="chips mt" id="lm"><button class="chip ${!filters.muscle ? 'on' : ''}" data-m="">Todos</button>${Object.entries(MUSCLES).map(([k, v]) => `<button class="chip ${filters.muscle === k ? 'on' : ''}" data-m="${k}">${v}</button>`).join('')}</div>
    <div class="row wrap mt">
      ${sel('equipment', 'Equipamento', EQUIPMENT)}${sel('force', 'Movimento', FORCE)}${sel('level', 'Dificuldade', LEVELS)}${sel('category', 'Categoria', CATEGORIES)}
      <span class="small muted" id="lc"></span>
    </div>
    <div class="grid auto mt" id="lg"></div>
    <div class="row mt" style="justify-content:center"><button class="btn hidden" id="lmore">Carregar mais</button></div>`;

  function sel(k, label, map) {
    return `<select class="input" data-f="${k}" style="width:auto"><option value="">${label}</option>${Object.entries(map).map(([a, b]) => `<option value="${a}" ${filters[k] === a ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  }

  const draw = () => {
    const res = searchLibrary(lib, filters);
    el.querySelector('#lc').textContent = `${res.length} resultado${res.length === 1 ? '' : 's'}`;
    el.querySelector('#lg').innerHTML = res.slice(0, shown).map((x) => `
      <a class="card click ex-card" href="#/biblioteca/${encodeURIComponent(x.id)}">
        <div class="img"><img src="${x.images[0] || ''}" loading="lazy" alt="">${x.images[1] ? `<img class="alt" src="${x.images[1]}" loading="lazy" alt="">` : ''}</div>
        <div class="body"><div class="name">${esc(x.name)}</div>
          <div class="xs muted">${x.translated ? esc(x.nameEn) : '&nbsp;'}</div>
          <div class="chips" style="margin-top:8px;gap:5px"><span class="tag g">${MUSCLES[x.muscle]}</span><span class="tag">${EQUIPMENT[x.equipment]}</span></div></div>
      </a>`).join('') || '<p class="muted">Nenhum exercício encontrado.</p>';
    el.querySelector('#lmore').classList.toggle('hidden', res.length <= shown);
  };

  el.querySelector('#lq').addEventListener('input', (e) => { filters.q = e.target.value; shown = PAGE; draw(); });
  el.querySelectorAll('[data-f]').forEach((s) => s.onchange = () => { filters[s.dataset.f] = s.value; shown = PAGE; draw(); });
  el.querySelector('#lm').onclick = (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    filters.muscle = b.dataset.m; shown = PAGE;
    el.querySelectorAll('#lm .chip').forEach((c) => c.classList.toggle('on', c === b));
    draw();
  };
  el.querySelector('#lmore').onclick = () => { shown += PAGE; draw(); };
  draw();
}

function detail(el, lib, id) {
  const x = lib.byId[id];
  if (!x) { el.innerHTML = '<p>Exercício não encontrado.</p>'; return; }
  const alts = alternatives(lib, x, 8);
  const hist = exerciseSeries(x.id);
  const best = hist.length ? hist.reduce((a, b) => (b.e1rm > a.e1rm ? b : a)) : null;

  el.innerHTML = `
    <a href="#/biblioteca" class="small muted row" style="margin-bottom:12px"><span class="ms" style="font-size:18px">arrow_back</span>Biblioteca</a>
    <div class="grid g2">
      <div class="card ex-card">
        <div class="img" style="aspect-ratio:4/3"><img id="dimg" src="${x.images[0] || ''}" alt="${esc(x.name)}"></div>
        ${x.images.length > 1 ? `<div class="row" style="padding:10px;justify-content:center">${x.images.map((s, i) => `<button class="chip ${i ? '' : 'on'}" data-img="${i}">Posição ${i + 1}</button>`).join('')}<button class="chip" data-anim>▶ Animar</button></div>` : ''}
      </div>
      <div class="col" style="gap:14px">
        <div>
          <h1>${esc(x.name)}</h1>
          <p class="muted" style="margin-top:4px">${esc(x.nameEn)}${x.alt.length ? ' · ' + x.alt.map(esc).join(', ') : ''}</p>
        </div>
        <div class="chips">
          <span class="tag g">${MUSCLES[x.muscle]}</span><span class="tag">${EQUIPMENT[x.equipment]}</span>
          ${x.level ? `<span class="tag">${LEVELS[x.level]}</span>` : ''}${x.force ? `<span class="tag">${FORCE[x.force]}</span>` : ''}
          ${x.mechanic ? `<span class="tag">${MECHANIC[x.mechanic]}</span>` : ''}<span class="tag">${CATEGORIES[x.category] || x.category}</span>
        </div>
        <div class="card">
          <div class="label">Músculos</div>
          <p style="margin-top:6px"><b>Principais:</b> ${x.primary.join(', ') || '—'}</p>
          <p class="muted" style="margin-top:4px"><b>Secundários:</b> ${x.secondary.join(', ') || '—'}</p>
        </div>
        <div class="row wrap">
          <button class="btn primary" data-add><span class="ms">playlist_add</span>Adicionar a uma ficha</button>
          <button class="btn ghost" data-report><span class="ms">flag</span>Reportar erro</button>
        </div>
        ${best ? `<div class="card"><div class="label">Seu histórico</div>
          <div class="row" style="gap:24px;margin-top:8px">
            <div><div class="stat">${hist.length}</div><div class="xs muted">sessões</div></div>
            <div><div class="stat">${kg(Math.max(...hist.map((h) => h.maxW)))}</div><div class="xs muted">maior carga</div></div>
            <div><div class="stat">${num(best.e1rm)}<small>kg</small></div><div class="xs muted">1RM estimado</div></div>
          </div><a class="btn sm mt" href="#/evolucao/exercicio/${encodeURIComponent(x.id)}">Ver gráfico</a></div>` : ''}
      </div>
    </div>
    <div class="card mt">
      <div class="card-title"><h3><span class="ms">list_alt</span>Como executar</h3><span class="xs muted">Texto original em inglês</span></div>
      <ol style="margin:0;padding-left:20px;line-height:1.7">${x.instructions.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    </div>
    <h2 class="mt-l" style="margin-bottom:12px">Alternativas</h2>
    <div class="grid auto">${alts.map((a) => `
      <a class="card click ex-card" href="#/biblioteca/${encodeURIComponent(a.id)}">
        <div class="img"><img src="${a.images[0] || ''}" loading="lazy" alt=""></div>
        <div class="body"><div class="name">${esc(a.name)}</div><div class="xs muted">${EQUIPMENT[a.equipment]} · ${MECHANIC[a.mechanic] || ''}</div></div>
      </a>`).join('')}</div>
    <p class="xs dim mt-l">Fonte: <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noopener" class="green">Free Exercise DB</a> (domínio público / Unlicense) · id <span class="kbd">${esc(x.id)}</span></p>`;

  let anim = null;
  const img = el.querySelector('#dimg');
  el.querySelectorAll('[data-img]').forEach((b) => b.onclick = () => {
    clearInterval(anim); anim = null;
    img.src = x.images[b.dataset.img];
    el.querySelectorAll('[data-img],[data-anim]').forEach((c) => c.classList.toggle('on', c === b));
  });
  el.querySelector('[data-anim]')?.addEventListener('click', (ev) => {
    if (anim) { clearInterval(anim); anim = null; ev.target.classList.remove('on'); return; }
    let i = 0; ev.target.classList.add('on');
    anim = setInterval(() => { i = (i + 1) % x.images.length; img.src = x.images[i]; }, 700);
  });
  el.querySelector('[data-add]').onclick = () => addToPlan(x);
  el.querySelector('[data-report]').onclick = () => {
    modal({
      title: 'Reportar informação incorreta',
      body: `<label class="field"><span>O que está errado em “${esc(x.name)}”?</span><textarea class="input" id="rep"></textarea></label>`,
      actions: [{ label: 'Enviar', cls: 'primary', onClick: (c, r) => {
        const st = S();
        (st.reports ||= []).push({ exId: x.id, text: r.querySelector('#rep').value, at: new Date().toISOString() });
        save(); c(); toast('Obrigado! Registro salvo localmente.');
      } }],
    });
  };
  return () => clearInterval(anim);
}

export function addToPlan(x) {
  const st = S();
  if (!st.plans.length) { toast('Crie uma ficha primeiro'); location.hash = '#/treinos'; return; }
  modal({
    title: `Adicionar ${esc(x.name)}`,
    body: `<div class="list">${st.plans.flatMap((p) => p.days.map((d) => `
      <div class="li" style="cursor:pointer" data-pd="${p.id}|${d.id}">
        <div class="ico" style="font-weight:800">${esc(d.label.slice(0, 4))}</div>
        <div class="grow"><div class="title">${esc(d.name)}</div><div class="xs muted">${esc(p.name)} · ${d.exercises.length} exercícios</div></div>
        <span class="ms green">add_circle</span></div>`)).join('')}</div>`,
    onMount: (r, close) => r.querySelectorAll('[data-pd]').forEach((li) => li.onclick = () => {
      const [pid, did] = li.dataset.pd.split('|');
      st.plans.find((p) => p.id === pid).days.find((d) => d.id === did).exercises.push(exEntry(x));
      save(); close(); toast('Exercício adicionado à ficha');
    }),
  });
}

