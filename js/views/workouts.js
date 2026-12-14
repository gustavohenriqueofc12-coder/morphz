// Fichas de treino (planejado) e histórico de sessões (realizado).
import { S, save, getPlan, newPlan, sortedSessions, sessionVolume, sessionSets, startSession, schemeOf, setTypes } from '../store.js';
import { esc, uid, modal, confirmDialog, toast, empty, kg, fmtDate, fmtTime, fmtDur, weekday } from '../ui.js';
import { loadLibrary, MUSCLES } from '../exercises.js';
import { pickExercise } from './picker.js';

const SPLITS = {
  ABC: [['A', 'Peito, ombro e tríceps'], ['B', 'Costas e bíceps'], ['C', 'Pernas']],
  ABCD: [['A', 'Peito e tríceps'], ['B', 'Costas e bíceps'], ['C', 'Pernas'], ['D', 'Ombros e abdômen']],
  ABCDE: [['A', 'Peito'], ['B', 'Costas'], ['C', 'Pernas'], ['D', 'Ombros'], ['E', 'Braços']],
  PPL: [['Push', 'Empurrar'], ['Pull', 'Puxar'], ['Legs', 'Pernas']],
  'Upper/Lower': [['Upper', 'Superiores'], ['Lower', 'Inferiores']],
  'Full Body': [['A', 'Corpo inteiro A'], ['B', 'Corpo inteiro B']],
  Personalizada: [['A', 'Treino A']],
};

// Fichas prontas (o usuário pode editar tudo depois).
const TEMPLATES = {
  ABC: {
    A: ['Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Incline_Bench_Press_-_Medium_Grip', 'Butterfly', 'Dumbbell_Shoulder_Press', 'Side_Lateral_Raise', 'Triceps_Pushdown_-_Rope_Attachment', 'EZ-Bar_Skullcrusher'],
    B: ['Pullups', 'Wide-Grip_Lat_Pulldown', 'Bent_Over_Barbell_Row', 'Seated_Cable_Rows', 'Reverse_Machine_Flyes', 'Barbell_Curl', 'Hammer_Curls'],
    C: ['Barbell_Full_Squat', 'Leg_Press', 'Leg_Extensions', 'Romanian_Deadlift', 'Lying_Leg_Curls', 'Barbell_Hip_Thrust', 'Standing_Calf_Raises'],
  },
  PPL: {
    Push: ['Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Incline_Bench_Press_-_Medium_Grip', 'Dumbbell_Shoulder_Press', 'Side_Lateral_Raise', 'Butterfly', 'Triceps_Pushdown', 'EZ-Bar_Skullcrusher'],
    Pull: ['Barbell_Deadlift', 'Pullups', 'Bent_Over_Barbell_Row', 'Seated_Cable_Rows', 'Face_Pull', 'Barbell_Curl', 'Hammer_Curls'],
    Legs: ['Barbell_Full_Squat', 'Leg_Press', 'Romanian_Deadlift', 'Leg_Extensions', 'Seated_Leg_Curl', 'Standing_Calf_Raises', 'Cable_Crunch'],
  },
  'Upper/Lower': {
    Upper: ['Barbell_Bench_Press_-_Medium_Grip', 'Bent_Over_Barbell_Row', 'Standing_Military_Press', 'Wide-Grip_Lat_Pulldown', 'Barbell_Curl', 'Triceps_Pushdown'],
    Lower: ['Barbell_Full_Squat', 'Romanian_Deadlift', 'Leg_Press', 'Lying_Leg_Curls', 'Standing_Calf_Raises', 'Plank'],
  },
  'Full Body': {
    A: ['Barbell_Full_Squat', 'Barbell_Bench_Press_-_Medium_Grip', 'Bent_Over_Barbell_Row', 'Dumbbell_Shoulder_Press', 'Barbell_Curl', 'Plank'],
    B: ['Barbell_Deadlift', 'Dumbbell_Bench_Press', 'Pullups', 'Dumbbell_Lunges', 'Triceps_Pushdown', 'Cable_Crunch'],
  },
};

const exEntry = (x) => ({
  id: uid(), exId: x.id, name: x.name, muscle: x.muscle,
  sets: 3, repMin: 8, repMax: 12, rest: x.mechanic === 'compound' ? 120 : 75, notes: '',
});

export default async function workouts(el, params) {
  if (params[0] === 'ficha' && params[1]) return editor(el, params[1]);
  const tab = params[0] === 'historico' ? 'hist' : 'fichas';
  const st = S();

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Treinos</h1><p class="sub">Fichas planejadas e treinos realizados</p></div>
      <div class="row">
        <div class="seg"><button data-tab="fichas" class="${tab === 'fichas' ? 'on' : ''}">Fichas</button><button data-tab="hist" class="${tab === 'hist' ? 'on' : ''}">Histórico</button></div>
      </div>
    </div>
    <div id="wk"></div>`;
  el.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { location.hash = b.dataset.tab === 'hist' ? '#/treinos/historico' : '#/treinos'; });
  const box = el.querySelector('#wk');

  if (tab === 'hist') {
    const list = sortedSessions().reverse();
    box.innerHTML = list.length ? `<div class="card"><table class="t">
      <thead><tr><th>Data</th><th>Treino</th><th>Ficha</th><th>Duração</th><th>Séries válidas</th><th class="right">Volume</th></tr></thead>
      <tbody>${list.map((s) => `<tr class="click" data-s="${s.id}">
        <td><b>${fmtDate(s.startedAt, { day: '2-digit', month: '2-digit', year: '2-digit' })}</b><div class="xs muted">${weekday(s.startedAt)} · ${fmtTime(s.startedAt)}</div></td>
        <td>${esc(s.dayName)} <span class="tag">${esc(s.dayLabel)}</span></td>
        <td class="muted">${esc(s.planName)}</td>
        <td>${fmtDur(new Date(s.endedAt) - new Date(s.startedAt))}</td>
        <td>${sessionSets(s)}</td>
        <td class="right bold">${kg(sessionVolume(s))}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card">${empty('history', 'Nenhum treino realizado ainda.')}</div>`;
    box.querySelectorAll('[data-s]').forEach((r) => r.onclick = () => { location.hash = `#/evolucao/sessao/${r.dataset.s}`; });
    return;
  }

  box.innerHTML = `
    <div class="row wrap" style="margin-bottom:16px">
      <button class="btn primary" data-new><span class="ms">add</span>Nova ficha</button>
      <button class="btn" data-free><span class="ms">bolt</span>Treino livre</button>
      <a class="btn ghost" href="#/biblioteca"><span class="ms">menu_book</span>Biblioteca de exercícios</a>
    </div>
    ${st.plans.length ? `<div class="grid g2">${st.plans.map((p) => `
      <div class="card">
        <div class="card-title">
          <div><h2>${esc(p.name)}</h2><div class="row small muted" style="margin-top:4px"><span class="tag">${esc(p.split)}</span>${p.id === st.activePlanId ? '<span class="tag g"><span class="ms" style="font-size:14px">check</span>Ativa</span>' : ''}</div></div>
          <div class="row">
            <button class="btn icon ghost" title="Duplicar" data-dup="${p.id}"><span class="ms">content_copy</span></button>
            <button class="btn icon ghost" title="Excluir" data-del="${p.id}"><span class="ms">delete</span></button>
          </div>
        </div>
        <div class="list">${p.days.map((d) => `
          <div class="li">
            <div class="ico" style="font-weight:800">${esc(d.label.slice(0, 4))}</div>
            <div class="grow"><div class="title">${esc(d.name)}</div><div class="xs muted">${d.exercises.length} exercícios · ${[...new Set(d.exercises.map((e) => MUSCLES[e.muscle]))].join(', ') || '—'}</div></div>
            <button class="btn sm primary" data-go="${p.id}|${d.id}" ${d.exercises.length ? '' : 'disabled'}><span class="ms">play_arrow</span></button>
          </div>`).join('')}</div>
        <div class="row mt">
          <a class="btn sm" href="#/treinos/ficha/${p.id}"><span class="ms">edit</span>Editar</a>
          ${p.id !== st.activePlanId ? `<button class="btn sm ghost" data-act="${p.id}">Definir como ativa</button>` : ''}
        </div>
      </div>`).join('')}</div>`
    : `<div class="card">${empty('assignment', 'Crie sua primeira ficha. Você pode começar de um modelo pronto (ABC, PPL, Upper/Lower, Full Body) e editar tudo.')}</div>`}`;

  box.querySelector('[data-new]').onclick = () => createPlanDialog();
  box.querySelector('[data-free]').onclick = () => {
    if (st.active) return toast('Já existe um treino em andamento');
    startSession(null, null);
    location.hash = '#/sessao';
  };
  box.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => {
    if (st.active) { toast('Finalize o treino em andamento primeiro'); location.hash = '#/sessao'; return; }
    const [pid, did] = b.dataset.go.split('|');
    const plan = getPlan(pid);
    startSession(plan, plan.days.find((d) => d.id === did));
    location.hash = '#/sessao';
  });
  box.querySelectorAll('[data-act]').forEach((b) => b.onclick = () => { st.activePlanId = b.dataset.act; save(); workouts(el, params); });
  box.querySelectorAll('[data-dup]').forEach((b) => b.onclick = () => {
    const p = structuredClone(getPlan(b.dataset.dup));
    p.id = uid(); p.name += ' (cópia)'; p.createdAt = new Date().toISOString();
    p.days.forEach((d) => { d.id = uid(); d.exercises.forEach((e) => { e.id = uid(); }); });
    st.plans.push(p); save(); toast('Ficha duplicada'); workouts(el, params);
  });
  box.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (!(await confirmDialog('Excluir esta ficha? Os treinos já realizados com ela continuam no histórico.', 'Excluir'))) return;
    st.plans = st.plans.filter((p) => p.id !== b.dataset.del);
    if (st.activePlanId === b.dataset.del) st.activePlanId = st.plans[0]?.id ?? null;
    save(); workouts(el, params);
  });
}

function createPlanDialog() {
  modal({
    title: 'Nova ficha',
    body: `
      <div class="col" style="gap:14px">
        <label class="field"><span>Nome</span><input class="input" id="np-name" placeholder="Ex.: Hipertrofia 2026" value="Minha ficha"></label>
        <label class="field"><span>Divisão</span><select class="input" id="np-split">${Object.keys(SPLITS).map((k) => `<option>${k}</option>`).join('')}</select></label>
        <label class="field" id="np-n-wrap" style="display:none"><span>Quantidade de dias</span><input class="input" type="number" min="1" max="7" value="3" id="np-n"></label>
        <label class="row small" id="np-tpl-wrap"><input type="checkbox" id="np-tpl" checked> Preencher com exercícios sugeridos (dá para editar depois)</label>
      </div>`,
    onMount: (r) => {
      const sync = () => {
        const v = r.querySelector('#np-split').value;
        r.querySelector('#np-n-wrap').style.display = v === 'Personalizada' ? '' : 'none';
        r.querySelector('#np-tpl-wrap').style.display = TEMPLATES[v] ? '' : 'none';
      };
      r.querySelector('#np-split').onchange = sync;
      sync();
    },
    actions: [
      { label: 'Cancelar', cls: 'ghost', onClick: (c) => c() },
      {
        label: 'Criar ficha', cls: 'primary', onClick: async (close, r) => {
          const split = r.querySelector('#np-split').value;
          let days = SPLITS[split];
          if (split === 'Personalizada') {
            const n = Math.min(7, Math.max(1, Number(r.querySelector('#np-n').value) || 1));
            days = Array.from({ length: n }, (_, i) => [String.fromCharCode(65 + i), `Treino ${String.fromCharCode(65 + i)}`]);
          }
          const plan = newPlan(r.querySelector('#np-name').value.trim() || 'Minha ficha', split, days.map(([label, name]) => ({ label, name })));
          if (TEMPLATES[split] && r.querySelector('#np-tpl').checked) {
            const lib = await loadLibrary();
            plan.days.forEach((d) => {
              d.exercises = (TEMPLATES[split][d.label] || []).map((id) => lib.byId[id]).filter(Boolean).map(exEntry);
            });
            save();
          }
          close();
          location.hash = `#/treinos/ficha/${plan.id}`;
        },
      },
    ],
  });
}

async function editor(el, planId) {
  const st = S();
  const plan = getPlan(planId);
  if (!plan) { location.hash = '#/treinos'; return; }
  await loadLibrary();

  const draw = () => {
    el.innerHTML = `
      <div class="page-head">
        <div><a href="#/treinos" class="small muted row"><span class="ms" style="font-size:18px">arrow_back</span>Fichas</a>
          <input class="input mt" id="pl-name" value="${esc(plan.name)}" style="font-size:22px;font-weight:800;background:transparent;border-color:transparent;padding-left:0"></div>
        <div class="row"><span class="tag">${esc(plan.split)}</span><button class="btn" data-addday><span class="ms">add</span>Adicionar dia</button></div>
      </div>
      <div class="col" style="gap:16px">
      ${plan.days.map((d, di) => `
        <div class="card" data-day="${d.id}">
          <div class="row" style="margin-bottom:12px">
            <input class="input" style="width:80px;font-weight:800;text-align:center" value="${esc(d.label)}" data-f="label" title="Rótulo do dia (A, B, Push...)">
            <input class="input" style="font-weight:600" value="${esc(d.name)}" data-f="name">
            <button class="btn icon ghost" data-delday title="Remover dia"><span class="ms">delete</span></button>
          </div>
          ${d.exercises.length ? `<table class="t">
            <thead><tr><th></th><th>Exercício</th><th>Séries</th><th>Reps (mín–máx)</th><th>Descanso (s)</th><th>Obs.</th><th></th></tr></thead>
            <tbody>${d.exercises.map((e, i) => `
              <tr data-ex="${e.id}">
                <td class="nowrap"><button class="btn icon ghost sm" data-up ${i === 0 ? 'disabled' : ''}><span class="ms">arrow_upward</span></button><button class="btn icon ghost sm" data-down ${i === d.exercises.length - 1 ? 'disabled' : ''}><span class="ms">arrow_downward</span></button></td>
                <td><b>${esc(e.name)}</b><div class="xs muted">${MUSCLES[e.muscle]}</div></td>
                <td><button class="btn sm" data-scheme title="Configurar séries (categorias)">${schemeSummary(e)}</button></td>
                <td class="nowrap"><input class="input" type="number" min="1" style="width:58px;display:inline-block" value="${e.repMin}" data-e="repMin"> – <input class="input" type="number" min="1" style="width:58px;display:inline-block" value="${e.repMax}" data-e="repMax"></td>
                <td><input class="input" type="number" min="0" step="15" style="width:76px" value="${e.rest}" data-e="rest"></td>
                <td><input class="input" value="${esc(e.notes)}" placeholder="—" data-e="notes" style="min-width:110px"></td>
                <td><button class="btn icon ghost" data-rm><span class="ms">close</span></button></td>
              </tr>`).join('')}</tbody></table>` : '<p class="muted small">Nenhum exercício neste dia.</p>'}
          <button class="btn sm mt" data-addex><span class="ms">add</span>Exercício</button>
        </div>`).join('')}
      </div>`;

    el.querySelector('#pl-name').onchange = (e) => { plan.name = e.target.value.trim() || plan.name; save(); };
    el.querySelector('[data-addday]').onclick = () => {
      const used = new Set(plan.days.map((d) => d.label));
      let l = 'A'; while (used.has(l)) l = String.fromCharCode(l.charCodeAt(0) + 1);
      plan.days.push({ id: uid(), label: l, name: `Treino ${l}`, exercises: [] });
      save(); draw();
    };
    el.querySelectorAll('[data-day]').forEach((card) => {
      const d = plan.days.find((x) => x.id === card.dataset.day);
      card.querySelectorAll('[data-f]').forEach((inp) => inp.onchange = () => { d[inp.dataset.f] = inp.value.trim() || d[inp.dataset.f]; save(); });
      card.querySelector('[data-delday]').onclick = async () => {
        if (!(await confirmDialog(`Remover o dia ${esc(d.label)}?`, 'Remover'))) return;
        plan.days = plan.days.filter((x) => x !== d); save(); draw();
      };
      card.querySelector('[data-addex]').onclick = async () => {
        const x = await pickExercise();
        if (x) { d.exercises.push(exEntry(x)); save(); draw(); }
      };
      card.querySelectorAll('[data-ex]').forEach((tr) => {
        const i = d.exercises.findIndex((e) => e.id === tr.dataset.ex);
        const e = d.exercises[i];
        tr.querySelector('[data-scheme]').onclick = () => schemeDialog(e, draw);
        tr.querySelectorAll('[data-e]').forEach((inp) => inp.onchange = () => {
          e[inp.dataset.e] = inp.type === 'number' ? Number(inp.value) : inp.value;
          save();
        });
        tr.querySelector('[data-rm]').onclick = () => { d.exercises.splice(i, 1); save(); draw(); };
        tr.querySelector('[data-up]').onclick = () => { [d.exercises[i - 1], d.exercises[i]] = [d.exercises[i], d.exercises[i - 1]]; save(); draw(); };
        tr.querySelector('[data-down]').onclick = () => { [d.exercises[i + 1], d.exercises[i]] = [d.exercises[i], d.exercises[i + 1]]; save(); draw(); };
      });
    });
  };
  draw();
}

/** Resumo do esquema de séries, ex.: "1 Aquecimento + 3 Válida + 1 Drop set". */
function schemeSummary(e) {
  const types = setTypes();
  const counts = {};
  schemeOf(e).forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
  return Object.entries(counts).map(([t, n]) => `${n} ${(types.find((x) => x.id === t)?.short || 'V')}`).join(' + ');
}

/** Configuração individual das séries de um exercício da ficha. */
function schemeDialog(e, done) {
  let list = [...schemeOf(e)];
  const { root, close } = modal({
    title: `Séries · ${esc(e.name)}`,
    body: '<div id="sc"></div><div class="row wrap mt" id="sc-add"></div><p class="xs dim mt">Aquecimento e preparação não contam como séries válidas. Novas categorias podem ser criadas em Perfil → Categorias de série.</p>',
    actions: [
      { label: 'Cancelar', cls: 'ghost', onClick: (c) => c() },
      { label: 'Salvar', cls: 'primary', onClick: () => {
        if (!list.length) return toast('Adicione pelo menos uma série');
        e.scheme = list;
        e.sets = list.filter((t) => setTypes().find((x) => x.id === t)?.work).length;
        save(); close(); done();
      } },
    ],
  });
  const draw = () => {
    const types = setTypes();
    root.querySelector('#sc').innerHTML = list.map((t, i) => `<div class="row" style="margin-bottom:8px"><span class="small muted" style="width:60px">Série ${i + 1}</span>
      <select class="input" data-i="${i}">${types.map((x) => `<option value="${x.id}" ${x.id === t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <button class="btn icon ghost" data-up="${i}" ${i ? '' : 'disabled'}><span class="ms">arrow_upward</span></button>
      <button class="btn icon ghost" data-rm="${i}"><span class="ms">close</span></button></div>`).join('');
    root.querySelector('#sc-add').innerHTML = types.map((x) => `<button class="btn sm ghost" data-add="${x.id}">+ ${esc(x.name)}</button>`).join('');
    root.querySelectorAll('[data-i]').forEach((s) => s.onchange = () => { list[s.dataset.i] = s.value; });
    root.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => { list.splice(Number(b.dataset.rm), 1); draw(); });
    root.querySelectorAll('[data-up]').forEach((b) => b.onclick = () => { const i = Number(b.dataset.up); [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); });
    root.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => { if (b.dataset.add === 'aquecimento' || b.dataset.add === 'preparacao') list.unshift(b.dataset.add); else list.push(b.dataset.add); draw(); });
  };
  draw();
}

export { exEntry };
