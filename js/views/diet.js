// Diário alimentar: refeições, alimentos com porções, macros, hidratação e histórico.
import { S, save, dayMeals, dayTotals, goals } from '../store.js';
import { esc, uid, todayKey, modal, toast, fmtDateLong, num } from '../ui.js';
import { FOODS, searchOpenFoodFacts } from '../foods.js';
const c = window.Morph.c; // cores do tema atual

const MEAL_TYPES = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia'];
const MEAL_ICONS = { 'Café da manhã': 'free_breakfast', Almoço: 'lunch_dining', Lanche: 'bakery_dining', Jantar: 'dinner_dining', Ceia: 'nightlight' };
let date = todayKey();
let chart;

export default function diet(el) {
  const st = S();

  const draw = () => {
    const g = goals();
    const meals = dayMeals(date);
    const t = dayTotals(date);
    const water = st.water[date] || 0;
    const pct = (v, g) => Math.min(100, g ? (v / g) * 100 : 0);
    const types = [...MEAL_TYPES, ...new Set(meals.map((m) => m.type).filter((x) => !MEAL_TYPES.includes(x)))];

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Dieta</h1><p class="sub" style="text-transform:capitalize">${fmtDateLong(date + 'T12:00:00')}</p></div>
        <div class="row">
          <button class="btn icon" data-d="-1"><span class="ms">chevron_left</span></button>
          <input type="date" class="input" style="width:auto" value="${date}" id="dd">
          <button class="btn icon" data-d="1"><span class="ms">chevron_right</span></button>
        </div>
      </div>
      <div class="grid g3">
        <div class="card span2">
          <div class="row" style="gap:28px;flex-wrap:wrap">
            <div class="ring" style="--p:${pct(t.kcal, g.kcal)};width:140px;height:140px"><div style="width:112px;height:112px"><div><div class="stat">${Math.round(t.kcal)}</div><div class="xs muted">de ${g.kcal} kcal</div></div></div></div>
            <div class="col" style="flex:1;min-width:220px;gap:14px">
              ${[['Proteína', t.p, g.p, ''], ['Carboidratos', t.c, g.c, 'amber'], ['Gorduras', t.f, g.f, 'blue'], ['Fibras', t.fiber, g.fiber, 'red']].map(([n, v, gg, c]) => `
                <div><div class="row between small"><span>${n}</span><span><b>${Math.round(v)}</b> <span class="muted">/ ${gg} g</span></span></div><div class="bar ${c}" style="margin-top:6px"><i style="width:${pct(v, gg)}%"></i></div></div>`).join('')}
              <p class="xs dim">Restam ${Math.max(0, Math.round(g.kcal - t.kcal))} kcal · metas ${g.source} · <a class="green" href="#/perfil/nutricao">ajustar no planejador</a></p>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-title"><h3><span class="ms">water_drop</span>Hidratação</h3><span class="small">${num(water / 1000)} / ${num(g.water / 1000)} L</span></div>
          <div class="water-cups">${Array.from({ length: Math.ceil(g.water / 250) }, (_, i) => `<div class="cup ${i < Math.floor(water / 250) ? 'full' : ''}" data-cup="${i}" title="${(i + 1) * 250} ml"></div>`).join('')}</div>
          <div class="row mt"><button class="btn sm" data-w="250">+250 ml</button><button class="btn sm" data-w="500">+500 ml</button><button class="btn sm ghost" data-w="-250">−250</button></div>
        </div>
      </div>

      <div class="grid g2 mt">
        ${types.map((type) => {
          const ms = meals.filter((m) => m.type === type);
          const items = ms.flatMap((m) => m.items.map((it) => ({ ...it, mealId: m.id })));
          const kc = items.reduce((a, i) => a + i.kcal, 0);
          return `<div class="card">
            <div class="card-title"><h3><span class="ms">${MEAL_ICONS[type] || 'restaurant'}</span>${esc(type)}</h3>
              <div class="row"><span class="small muted">${Math.round(kc)} kcal</span><button class="btn icon sm" data-add="${esc(type)}"><span class="ms">add</span></button></div></div>
            ${items.length ? `<div class="list">${items.map((i) => `
              <div class="li"><div class="grow"><div class="title" style="font-weight:500">${esc(i.name)}</div>
                <div class="xs muted">${esc(i.qtyLabel)} · P ${num(i.p)} · C ${num(i.c)} · G ${num(i.f)} · Fib ${num(i.fiber || 0)}</div></div>
                <span class="small">${Math.round(i.kcal)} kcal</span>
                <button class="btn icon ghost sm" data-rm="${i.mealId}|${i.id}"><span class="ms" style="font-size:18px">close</span></button></div>`).join('')}</div>`
            : '<p class="small dim">Nada registrado.</p>'}
          </div>`;
        }).join('')}
      </div>
      <div class="row mt"><button class="btn" data-custom-meal><span class="ms">add</span>Refeição personalizada</button><button class="btn ghost" data-newfood><span class="ms">add_box</span>Cadastrar alimento</button></div>

      <div class="card mt-l">
        <div class="card-title"><h3><span class="ms">bar_chart</span>Últimos 14 dias</h3><span class="xs muted">Dias sem registro aparecem vazios (não são zero)</span></div>
        <div class="chart-box sm"><canvas id="dch"></canvas></div>
      </div>`;

    el.querySelector('#dd').onchange = (e) => { date = e.target.value || todayKey(); draw(); };
    el.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => {
      const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + Number(b.dataset.d)); date = todayKey(d); draw();
    });
    el.querySelectorAll('[data-w]').forEach((b) => b.onclick = () => { st.water[date] = Math.max(0, water + Number(b.dataset.w)); save(); draw(); });
    el.querySelectorAll('[data-cup]').forEach((c) => c.onclick = () => { st.water[date] = (Number(c.dataset.cup) + 1) * 250; save(); draw(); });
    el.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => addFood(b.dataset.add, draw));
    el.querySelectorAll('[data-rm]').forEach((b) => b.onclick = () => {
      const [mid, iid] = b.dataset.rm.split('|');
      const m = meals.find((x) => x.id === mid);
      m.items = m.items.filter((i) => i.id !== iid);
      if (!m.items.length) meals.splice(meals.indexOf(m), 1);
      save(); draw();
    });
    el.querySelector('[data-custom-meal]').onclick = () => modal({
      title: 'Refeição personalizada',
      body: '<label class="field"><span>Nome</span><input class="input" id="cm" placeholder="Pré-treino, Pós-treino..."></label>',
      actions: [{ label: 'Adicionar alimento', cls: 'primary', onClick: (c, r) => { const v = r.querySelector('#cm').value.trim(); if (!v) return; c(); addFood(v, draw); } }],
    });
    el.querySelector('[data-newfood]').onclick = () => newFood(draw);
    drawChart(el);
  };
  draw();
  return () => chart?.destroy();
}

function drawChart(el) {
  const st = S();
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return todayKey(d); });
  const data = days.map((d) => (st.meals[d]?.length ? Math.round(dayTotals(d).kcal) : null));
  chart?.destroy();
  if (!window.Chart) return;
  chart = new Chart(el.querySelector('#dch'), {
    type: 'bar',
    data: {
      labels: days.map((d) => d.slice(8, 10) + '/' + d.slice(5, 7)),
      datasets: [
        { label: 'kcal', data, backgroundColor: c.accent, borderRadius: 6, maxBarThickness: 28 },
        { label: 'Meta', type: 'line', data: days.map(() => goals().kcal), borderColor: c.dim, borderDash: [5, 5], pointRadius: 0, borderWidth: 1.5 },
      ],
    },
    options: chartOpts(),
  });
}

export const chartOpts = (extra = {}) => ({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { display: false }, tooltip: { backgroundColor: c.tip, titleColor: c.text, bodyColor: c.text, borderColor: c.line, borderWidth: 1, padding: 10 } },
  scales: {
    x: { grid: { display: false }, ticks: { color: c.tick } },
    y: { grid: { color: c.grid }, ticks: { color: c.tick }, beginAtZero: true },
  },
  ...extra,
});

function addFood(type, done) {
  const st = S();
  const all = () => [...st.foods, ...FOODS];
  let selected = null;
  let online = [];
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  const { root, close } = modal({
    title: `Adicionar em ${esc(type)}`,
    wide: true,
    body: `
      <div class="search"><span class="ms">search</span><input class="input" id="fq" placeholder="Arroz, frango, ovo, whey..."></div>
      <div class="row mt"><button class="btn sm" id="foff"><span class="ms">travel_explore</span>Buscar produtos industrializados (Open Food Facts)</button></div>
      <div class="list mt" id="fr" style="max-height:300px;overflow:auto"></div>
      <div id="fsel" class="card mt hidden"></div>`,
    onMount: (r) => setTimeout(() => r.querySelector('#fq').focus(), 50),
  });

  const row = (f) => `<div class="li" style="cursor:pointer" data-f="${esc(f.id)}"><div class="grow"><div class="title" style="font-weight:500">${esc(f.name)}</div>
    <div class="xs muted">100 g: ${Math.round(f.kcal)} kcal · P ${num(f.p)} · C ${num(f.c)} · G ${num(f.f)} · Fib ${num(f.fiber || 0)} · ${esc(f.source || 'Meus alimentos')}</div></div><span class="ms green">add_circle</span></div>`;

  const list = () => {
    const q = fold(root.querySelector('#fq').value);
    const res = [...online, ...all().filter((f) => !q || fold(f.name).includes(q))];
    root.querySelector('#fr').innerHTML = res.slice(0, 60).map(row).join('') || '<p class="muted small">Nada encontrado. Tente a busca online ou cadastre o alimento.</p>';
  };
  root.querySelector('#fq').addEventListener('input', () => { online = []; list(); });
  root.querySelector('#foff').onclick = async (e) => {
    const q = root.querySelector('#fq').value.trim();
    if (!q) return toast('Digite algo para buscar');
    e.currentTarget.disabled = true;
    try { online = await searchOpenFoodFacts(q); if (!online.length) toast('Nenhum produto encontrado'); } catch { toast('Sem conexão com o Open Food Facts'); }
    e.currentTarget.disabled = false;
    list();
  };
  root.querySelector('#fr').addEventListener('click', (e) => {
    const li = e.target.closest('[data-f]'); if (!li) return;
    selected = [...online, ...all()].find((f) => f.id === li.dataset.f);
    const box = root.querySelector('#fsel');
    box.classList.remove('hidden');
    box.innerHTML = `
      <h3>${esc(selected.name)}</h3>
      <div class="row mt wrap">
        <input class="input" type="number" min="0" step="any" id="fqty" value="${selected.serving ? 1 : 100}" style="width:110px">
        <select class="input" id="funit" style="width:auto">${selected.serving ? `<option value="${selected.serving.g}">${esc(selected.serving.label)} (${selected.serving.g} g)</option>` : ''}<option value="1">gramas (g)</option></select>
        <span class="bold" id="fcalc"></span>
        <button class="btn primary" id="fok" style="margin-left:auto"><span class="ms">check</span>Adicionar</button>
      </div>`;
    const calc = () => {
      const g = Number(box.querySelector('#fqty').value) * Number(box.querySelector('#funit').value);
      box.querySelector('#fcalc').textContent = `${Math.round(g)} g · ${Math.round(selected.kcal * g / 100)} kcal · P ${num(selected.p * g / 100)} g`;
      return g;
    };
    box.querySelector('#fqty').oninput = calc;
    box.querySelector('#funit').onchange = calc;
    calc();
    box.querySelector('#fok').onclick = () => {
      const g = calc();
      if (!(g > 0)) return toast('Informe a quantidade');
      const unitSel = box.querySelector('#funit');
      const qty = Number(box.querySelector('#fqty').value);
      const qtyLabel = unitSel.value === '1' ? `${num(g)} g` : `${num(qty)} × ${unitSel.selectedOptions[0].text}`;
      const meals = dayMeals(date);
      let m = meals.find((x) => x.type === type);
      if (!m) { m = { id: uid(), type, time: new Date().toTimeString().slice(0, 5), items: [] }; meals.push(m); }
      m.items.push({
        id: uid(), foodId: selected.id, name: selected.name, grams: g, qtyLabel,
        kcal: selected.kcal * g / 100, p: selected.p * g / 100, c: selected.c * g / 100, f: selected.f * g / 100, fiber: (selected.fiber || 0) * g / 100,
      });
      if (selected.id.startsWith('off-') && !st.foods.some((f) => f.id === selected.id)) st.foods.unshift(selected);
      save(); close(); toast('Alimento adicionado'); done();
    };
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  list();
}

function newFood(done) {
  modal({
    title: 'Cadastrar alimento',
    body: `<div class="grid g2">
      <label class="field span2"><span>Nome</span><input class="input" id="nf-name"></label>
      <label class="field"><span>Calorias (por 100 g)</span><input class="input" type="number" id="nf-kcal"></label>
      <label class="field"><span>Proteínas (g/100 g)</span><input class="input" type="number" id="nf-p"></label>
      <label class="field"><span>Carboidratos (g/100 g)</span><input class="input" type="number" id="nf-c"></label>
      <label class="field"><span>Gorduras (g/100 g)</span><input class="input" type="number" id="nf-f"></label>
      <label class="field"><span>Fibras (g/100 g)</span><input class="input" type="number" id="nf-fib"></label>
      <label class="field"><span>Porção caseira (opcional)</span><input class="input" id="nf-sl" placeholder="ex.: unidade"></label>
      <label class="field"><span>Gramas da porção</span><input class="input" type="number" id="nf-sg"></label>
    </div>`,
    actions: [{ label: 'Salvar', cls: 'primary', onClick: (c, r) => {
      const v = (id) => r.querySelector(id).value;
      if (!v('#nf-name').trim() || v('#nf-kcal') === '') return toast('Preencha nome e calorias');
      S().foods.unshift({
        id: uid(), name: v('#nf-name').trim(), kcal: Number(v('#nf-kcal')), p: Number(v('#nf-p')) || 0, c: Number(v('#nf-c')) || 0, f: Number(v('#nf-f')) || 0, fiber: Number(v('#nf-fib')) || 0,
        serving: v('#nf-sl') && Number(v('#nf-sg')) ? { label: v('#nf-sl'), g: Number(v('#nf-sg')) } : null, source: 'Meus alimentos',
      });
      save(); c(); toast('Alimento cadastrado'); done();
    } }],
  });
}

