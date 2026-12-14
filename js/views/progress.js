// Evolução: um ponto por sessão realizada, em uma única linha cronológica por grupo muscular.
// Rótulos S{semana}-{dia}. Nenhum ponto inventado; cargas só comparadas dentro do mesmo exercício.
import {
  S, save, sortedSessions, muscleSeries, exerciseSeries, previousSameDay,
  sessionVolume, sessionSets, exVolume, doneSets, workSets, epley, typeOf, setTypes, recordBmi, quickTip
} from '../store.js';
import { esc, uid, todayKey, kg, num, fmtDate, fmtDateLong, fmtTime, fmtDur, weekday, empty, modal, toast, confirmDialog } from '../ui.js';
import { MUSCLES, loadLibrary } from '../exercises.js';
import { chartOpts } from './diet.js';
import { gallery } from './gallery.js';
const c = window.Morph.c; // cores do tema atual
const dayColor = (i) => { const x = DAY_COLORS[i % DAY_COLORS.length]; return x === 'accent' ? c.accent : x; };

const DAY_COLORS = ['accent', '#60a5fa', '#fbbf24', '#f472b6', '#a78bfa', '#2dd4bf', '#fb923c'];
const ui = { tab: 'grupo', muscle: null, metric: 'volume', period: 'all', exId: null, exMetric: 'maxW', day: '', exDay: '' };
let charts = [];
const kill = () => { charts.forEach((c) => c.destroy()); charts = []; };

const PERIODS = { '4w': ['4 semanas', 28], '3m': ['3 meses', 92], '6m': ['6 meses', 183], '1y': ['1 ano', 365], all: ['Tudo', null] };
const inPeriod = (iso) => { const d = PERIODS[ui.period][1]; return !d || Date.now() - new Date(iso) <= d * 864e5; };

export default async function progress(el, params) {
  kill();
  if (params[0] === 'sessao') return sessionDetail(el, params[1]);
  if (params[0] === 'exercicio') { ui.tab = 'exercicio'; ui.exId = params[1]; }

  const sess = sortedSessions();
  el.innerHTML = `
    <div class="page-head">
      <div><h1>Evolução</h1><p class="sub">Cada ponto é um treino realizado, em ordem cronológica</p></div>
      <div class="seg" style="flex-wrap:wrap">${[['grupo', 'Grupo muscular'], ['exercicio', 'Exercício'], ['geral', 'Geral'], ['medidas', 'Medidas'], ['fotos', 'Fotos']].map(([k, v]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}">${v}</button>`).join('')}</div>
    </div>
    <div id="pv"></div>`;
  el.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { ui.tab = b.dataset.tab; if (location.hash !== '#/evolucao') location.hash = '#/evolucao'; else progress(el, []); });
  const box = el.querySelector('#pv');

  if (ui.tab === 'medidas') return measures(box);
  if (ui.tab === 'fotos') { await gallery(box); return kill; }
  if (!sess.length) { box.innerHTML = `<div class="card">${empty('monitoring', 'Registre treinos para ver sua evolução. Nenhum dado é inventado: o gráfico mostra apenas sessões realizadas.', '<a class="btn primary mt" href="#/treinos">Ir para treinos</a>')}</div>`; return kill; }

  if (ui.tab === 'grupo') muscleTab(box);
  else if (ui.tab === 'exercicio') await exerciseTab(box);
  else generalTab(box);
  return kill;
}

const periodSel = () => `<select class="input" id="pp" style="width:auto">${Object.entries(PERIODS).map(([k, [l]]) => `<option value="${k}" ${ui.period === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;

function lineChart(canvas, points, valueKey, unit, onClick) {
  const labels = [...new Set(points.map((p) => p.dayLabel))];
  const color = (p) => dayColor(labels.indexOf(p.dayLabel));
  const chart = new Chart(canvas, {
    type: 'line',
    data: {
      labels: points.map((p) => p.label),
      datasets: [{
        data: points.map((p) => p[valueKey]),
        borderColor: c.accent, borderWidth: 2.5, tension: 0.25,
        backgroundColor: (ctx) => { const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height); g.addColorStop(0, c.accentA(.25)); g.addColorStop(1, c.accentA(0)); return g; },
        fill: true,
        pointRadius: 6, pointHoverRadius: 9, pointBorderWidth: 2, pointBorderColor: c.bg,
        pointBackgroundColor: points.map(color),
      }],
    },
    options: chartOpts({
      onClick: (_, els) => { if (els[0]) onClick(points[els[0].index]); },
      onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: c.tip, titleColor: c.text, bodyColor: c.text, borderColor: c.line, borderWidth: 1, padding: 12, displayColors: false,
          callbacks: {
            title: (it) => { const p = points[it[0].dataIndex]; return `${p.label} · ${p.session.dayName}`; },
            label: (it) => { const p = points[it.dataIndex]; return [`${fmtDate(p.session.startedAt, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}`, `${num(p[valueKey])} ${unit}`, 'Clique para ver a sessão']; },
          },
        },
      },
    }),
  });
  charts.push(chart);
  return labels.map((l) => `<span class="tag"><span style="width:9px;height:9px;border-radius:50%;background:${dayColor(labels.indexOf(l))};display:inline-block"></span>Dia ${esc(l)}</span>`).join('');
}

function muscleTab(box) {
  const groups = Object.keys(MUSCLES).filter((m) => muscleSeries(m).length);
  if (!groups.includes(ui.muscle)) ui.muscle = groups[0];
  const all = muscleSeries(ui.muscle);
  const days = [...new Set(all.map((p) => p.dayLabel))];
  if (!days.includes(ui.day)) ui.day = '';
  const pts = all.filter((p) => inPeriod(p.session.startedAt) && (!ui.day || p.dayLabel === ui.day));
  const METRICS = { volume: ['Volume total (kg)', 'kg'], reps: ['Repetições (séries válidas)', 'reps'], sets: ['Séries válidas', 'séries'] };

  // Comparação por dia: atual × anterior do mesmo rótulo (Peito A × Peito A anterior).
  const byDay = {};
  all.forEach((p) => { (byDay[p.dayLabel] ||= []).push(p); });

  box.innerHTML = `
    <div class="chips">${groups.map((m) => `<button class="chip ${m === ui.muscle ? 'on' : ''}" data-m="${m}">${MUSCLES[m]}</button>`).join('')}</div>
    <div class="card mt">
      <div class="card-title wrap" style="flex-wrap:wrap">
        <h3><span class="ms">show_chart</span>${MUSCLES[ui.muscle]} · ${METRICS[ui.metric][0]}</h3>
        <div class="row wrap"><div class="seg">${Object.entries(METRICS).map(([k, [l]]) => `<button data-metric="${k}" class="${ui.metric === k ? 'on' : ''}">${l.split(' ')[0]}</button>`).join('')}</div>${periodSel()}</div>
      </div>
      ${days.length > 1 ? `<div class="chips" style="margin-bottom:10px"><button class="chip ${!ui.day ? 'on' : ''}" data-day="">Todos os dias (linha única)</button>${days.map((d) => `<button class="chip ${ui.day === d ? 'on' : ''}" data-day="${esc(d)}">Só dia ${esc(d)}</button>`).join('')}</div>` : ''}
      ${pts.length ? '<div class="chart-box"><canvas id="mc"></canvas></div><div class="chips mt" id="leg"></div>' : empty('event_busy', 'Nenhuma sessão deste grupo no período.')}
      <p class="xs dim mt">Volume = carga × repetições das séries válidas, até a falha e drop sets dos exercícios de ${MUSCLES[ui.muscle].toLowerCase()} (aquecimento e preparação ficam de fora). Semanas sem treino não geram pontos.</p>
    </div>
    <div class="grid g2 mt">
      <div class="card">
        <div class="card-title"><h3><span class="ms">compare_arrows</span>Comparação por dia</h3></div>
        <table class="t"><thead><tr><th>Dia</th><th>Atual</th><th>Anterior</th><th class="right">Variação</th></tr></thead><tbody>
        ${Object.entries(byDay).map(([d, list]) => {
          const cur = list.at(-1); const prev = list.at(-2);
          const ch = prev && prev.volume ? ((cur.volume - prev.volume) / prev.volume) * 100 : null;
          return `<tr><td><b>${esc(d)}</b></td><td><a class="green" href="#/evolucao/sessao/${cur.session.id}">${cur.label}</a><div class="xs muted">${kg(cur.volume)}</div></td>
            <td>${prev ? `<a href="#/evolucao/sessao/${prev.session.id}">${prev.label}</a><div class="xs muted">${kg(prev.volume)}</div>` : '<span class="muted">—</span>'}</td>
            <td class="right ${ch == null ? 'muted' : ch >= 0 ? 'green' : 'red'}">${ch == null ? 'sem anterior' : `${ch >= 0 ? '+' : ''}${num(ch)}%`}</td></tr>`;
        }).join('')}</tbody></table>
      </div>
      <div class="card">
        <div class="card-title"><h3><span class="ms">list</span>Sessões (${pts.length})</h3></div>
        <div class="list" style="max-height:300px;overflow:auto">${pts.slice().reverse().map((p) => `
          <a class="li" href="#/evolucao/sessao/${p.session.id}"><span class="tag g">${p.label}</span>
            <div class="grow"><div class="title" style="font-weight:500">${esc(p.session.dayName)}</div><div class="xs muted">${fmtDate(p.session.startedAt, { weekday: 'short', day: '2-digit', month: 'short' })}</div></div>
            <b>${num(p[ui.metric])}</b></a>`).join('')}</div>
      </div>
    </div>`;

  box.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => { ui.muscle = b.dataset.m; ui.day = ''; kill(); muscleTab(box); });
  box.querySelectorAll('[data-day]').forEach((b) => b.onclick = () => { ui.day = b.dataset.day; kill(); muscleTab(box); });
  box.querySelectorAll('[data-metric]').forEach((b) => b.onclick = () => { ui.metric = b.dataset.metric; kill(); muscleTab(box); });
  box.querySelector('#pp').onchange = (e) => { ui.period = e.target.value; kill(); muscleTab(box); };
  if (pts.length && window.Chart) {
    box.querySelector('#leg').innerHTML = lineChart(box.querySelector('#mc'), pts, ui.metric, METRICS[ui.metric][1], (p) => { location.hash = `#/evolucao/sessao/${p.session.id}`; });
  }
}

async function exerciseTab(box) {
  const lib = await loadLibrary();
  const done = {};
  sortedSessions().forEach((s) => s.exercises.forEach((e) => { if (workSets(e).length) done[e.exId] = e.name; }));
  const ids = Object.keys(done);
  if (!ids.length) { box.innerHTML = `<div class="card">${empty('fitness_center', 'Nenhum exercício registrado ainda.')}</div>`; return; }
  if (!ids.includes(ui.exId)) ui.exId = ids[0];
  const full = exerciseSeries(ui.exId);
  const days = [...new Set(full.map((p) => p.dayLabel))];
  if (!days.includes(ui.exDay)) ui.exDay = '';
  const all = full.filter((p) => !ui.exDay || p.dayLabel === ui.exDay);
  const pts = all.filter((p) => inPeriod(p.session.startedAt));
  const METRICS = { maxW: ['Carga máxima', 'kg'], e1rm: ['1RM estimado', 'kg'], bestReps: ['Melhor série (reps)', 'reps'], reps: ['Repetições totais', 'reps'], volume: ['Volume', 'kg'], rpe: ['RPE médio', 'RPE'] };
  const x = lib.byId[ui.exId];
  const first = all[0]; const last = all.at(-1);

  box.innerHTML = `
    <div class="row wrap">
      <select class="input" id="ex" style="width:auto;min-width:260px">${ids.map((id) => `<option value="${esc(id)}" ${id === ui.exId ? 'selected' : ''}>${esc(done[id])}</option>`).join('')}</select>
      ${periodSel()}
      ${days.length > 1 ? `<select class="input" id="exday" style="width:auto"><option value="">Todos os dias</option>${days.map((d) => `<option value="${esc(d)}" ${ui.exDay === d ? 'selected' : ''}>Só dia ${esc(d)}</option>`).join('')}</select>` : ''}
      ${x ? `<a class="btn sm ghost" href="#/biblioteca/${encodeURIComponent(x.id)}"><span class="ms">info</span>Ver exercício</a>` : ''}
    </div>
    <div class="grid g4 mt">
      <div class="card"><div class="label">Sessões</div><div class="stat">${all.length}</div></div>
      <div class="card"><div class="label">Maior carga</div><div class="stat">${num(Math.max(...all.map((p) => p.maxW)))}<small>kg</small></div></div>
      <div class="card"><div class="label">1RM estimado</div><div class="stat">${num(last.e1rm)}<small>kg</small></div><div class="xs muted">fórmula de Epley</div></div>
      <div class="card"><div class="label">Desde o início</div><div class="stat ${last.maxW >= first.maxW ? 'green' : 'red'}">${last.maxW >= first.maxW ? '+' : ''}${num(last.maxW - first.maxW)}<small>kg</small></div></div>
    </div>
    <div class="card mt">
      <div class="card-title" style="flex-wrap:wrap"><h3><span class="ms">show_chart</span>${esc(done[ui.exId])}</h3>
        <div class="seg">${Object.entries(METRICS).map(([k, [l]]) => `<button data-em="${k}" class="${ui.exMetric === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      ${pts.length ? '<div class="chart-box"><canvas id="ec"></canvas></div><div class="chips mt" id="leg"></div>' : empty('event_busy', 'Sem registros no período.')}
    </div>
    <div class="card mt"><div class="card-title"><h3><span class="ms">table</span>Registros originais</h3></div>
      <div style="overflow:auto"><table class="t"><thead><tr><th>Sessão</th><th>Data</th><th>Séries (kg × reps · categoria · RPE/RIR)</th><th>RPE médio</th><th class="right">Volume</th></tr></thead><tbody>
      ${all.slice().reverse().map((p) => `<tr class="click" data-s="${p.session.id}"><td><span class="tag g">${p.label}</span></td><td>${fmtDate(p.session.startedAt, { day: '2-digit', month: '2-digit', year: '2-digit' })}</td>
        <td class="small">${p.sets.map(setStr).join(' · ')}</td><td>${p.rpe ? num(p.rpe) : '—'}</td><td class="right">${kg(p.volume)}</td></tr>`).join('')}</tbody></table></div>
      <p class="xs dim mt">Carga máxima, reps e 1RM usam só séries válidas. Cargas de exercícios diferentes nunca são misturadas.</p></div>`;

  box.querySelector('#ex').onchange = (e) => { ui.exId = e.target.value; ui.exDay = ''; kill(); exerciseTab(box); };
  box.querySelector('#exday')?.addEventListener('change', (e) => { ui.exDay = e.target.value; kill(); exerciseTab(box); });
  box.querySelector('#pp').onchange = (e) => { ui.period = e.target.value; kill(); exerciseTab(box); };
  box.querySelectorAll('[data-em]').forEach((b) => b.onclick = () => { ui.exMetric = b.dataset.em; kill(); exerciseTab(box); });
  box.querySelectorAll('[data-s]').forEach((r) => r.onclick = () => { location.hash = `#/evolucao/sessao/${r.dataset.s}`; });
  if (pts.length && window.Chart) {
    const ptsM = ui.exMetric === 'rpe' ? pts.filter((p) => p.rpe != null) : pts;
    if (!ptsM.length) { box.querySelector('.chart-box').innerHTML = '<p class="muted" style="padding:20px">Nenhum RPE registrado neste período.</p>'; return; }
    box.querySelector('#leg').innerHTML = lineChart(box.querySelector('#ec'), ptsM, ui.exMetric, METRICS[ui.exMetric][1], (p) => { location.hash = `#/evolucao/sessao/${p.session.id}`; });
  }
}

function generalTab(box) {
  const sess = sortedSessions().filter((s) => inPeriod(s.startedAt));
  const mondayKey = (iso) => { const d = new Date(iso); d.setHours(12); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return todayKey(d); };
  const weeks = [];
  const end = new Date(mondayKey(new Date().toISOString()) + 'T12:00:00');
  const nWeeks = ui.period === 'all' ? Math.min(52, Math.max(8, Math.ceil((Date.now() - new Date(sortedSessions()[0].startedAt)) / (7 * 864e5)) + 1)) : Math.min(52, Math.ceil(PERIODS[ui.period][1] / 7));
  for (let i = nWeeks - 1; i >= 0; i--) { const d = new Date(end); d.setDate(d.getDate() - i * 7); weeks.push(todayKey(d)); }
  const wk = Object.fromEntries(weeks.map((w) => [w, { vol: 0, n: 0 }]));
  sess.forEach((s) => { const k = mondayKey(s.startedAt); if (wk[k]) { wk[k].vol += sessionVolume(s); wk[k].n++; } });
  const trained = weeks.filter((w) => wk[w].n).length;

  const byMuscle = {};
  sess.forEach((s) => s.exercises.forEach((e) => { if (workSets(e).length) { byMuscle[e.muscle] = (byMuscle[e.muscle] || 0) + workSets(e).length; } }));
  const muscles = Object.entries(byMuscle).sort((a, b) => b[1] - a[1]);
  const totalVol = sess.reduce((a, s) => a + sessionVolume(s), 0);
  const totalMin = sess.reduce((a, s) => a + (new Date(s.endedAt) - new Date(s.startedAt)), 0);

  box.innerHTML = `
    <div class="row">${periodSel()}</div>
    <div class="grid g4 mt">
      <div class="card"><div class="label">Treinos</div><div class="stat">${sess.length}</div></div>
      <div class="card"><div class="label">Volume total</div><div class="stat">${num(totalVol / 1000)}<small>t</small></div></div>
      <div class="card"><div class="label">Tempo treinando</div><div class="stat">${fmtDur(totalMin)}</div></div>
      <div class="card"><div class="label">Consistência</div><div class="stat">${Math.round((trained / weeks.length) * 100)}<small>%</small></div><div class="xs muted">${trained} de ${weeks.length} semanas com treino</div></div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><div class="card-title"><h3><span class="ms">stacked_bar_chart</span>Volume semanal (kg)</h3></div><div class="chart-box sm"><canvas id="c1"></canvas></div></div>
      <div class="card"><div class="card-title"><h3><span class="ms">calendar_month</span>Frequência (treinos/semana)</h3></div><div class="chart-box sm"><canvas id="c2"></canvas></div></div>
      <div class="card span2"><div class="card-title"><h3><span class="ms">donut_large</span>Séries válidas por grupo muscular</h3><span class="xs muted">sem aquecimento, preparação e drop sets</span></div>
        ${muscles.length ? `<div class="col">${muscles.map(([m, n]) => `<div><div class="row between small"><span>${MUSCLES[m]}</span><b>${n}</b></div><div class="bar" style="margin-top:5px"><i style="width:${(n / muscles[0][1]) * 100}%"></i></div></div>`).join('')}</div>` : '<p class="muted">Sem dados.</p>'}
      </div>
    </div>`;
  box.querySelector('#pp').onchange = (e) => { ui.period = e.target.value; kill(); generalTab(box); };
  if (!window.Chart) return;
  const labels = weeks.map((w) => w.slice(8, 10) + '/' + w.slice(5, 7));
  charts.push(new Chart(box.querySelector('#c1'), { type: 'bar', data: { labels, datasets: [{ data: weeks.map((w) => wk[w].n ? Math.round(wk[w].vol) : null), backgroundColor: c.accent, borderRadius: 6, maxBarThickness: 26 }] }, options: chartOpts() }));
  charts.push(new Chart(box.querySelector('#c2'), { type: 'bar', data: { labels, datasets: [{ data: weeks.map((w) => wk[w].n), backgroundColor: c.blue, borderRadius: 6, maxBarThickness: 26 }] }, options: chartOpts({ scales: { x: { grid: { display: false }, ticks: { color: c.tick } }, y: { beginAtZero: true, ticks: { stepSize: 1, color: c.tick }, grid: { color: c.grid } } } }) }));
}

function measures(box) {
  const st = S();
  const list = [...st.measurements].sort((a, b) => a.date.localeCompare(b.date));
  const FIELDS = { weight: ['Peso', 'kg'], bodyFat: ['Gordura corporal', '%'], waist: ['Cintura', 'cm'], chest: ['Peitoral', 'cm'], arm: ['Braço', 'cm'], thigh: ['Coxa', 'cm'], hip: ['Quadril', 'cm'] };
  const key = ui.measure || 'weight';
  const pts = list.filter((m) => m[key] != null && m[key] !== '');

  box.innerHTML = `
    <div class="row"><button class="btn primary" data-addm><span class="ms">add</span>Nova medição</button></div>
    <div class="card mt">
      <div class="card-title" style="flex-wrap:wrap"><h3><span class="ms">straighten</span>${FIELDS[key][0]}</h3>
        <div class="chips">${Object.entries(FIELDS).map(([k, [l]]) => `<button class="chip ${k === key ? 'on' : ''}" data-mk="${k}">${l}</button>`).join('')}</div></div>
      ${pts.length ? '<div class="chart-box sm"><canvas id="mch"></canvas></div>' : empty('straighten', 'Nenhuma medição registrada para este campo.')}
    </div>
    ${list.length ? `<div class="card mt" style="overflow:auto"><table class="t"><thead><tr><th>Data</th>${Object.values(FIELDS).map(([l, u]) => `<th>${l} (${u})</th>`).join('')}<th>Obs.</th><th></th></tr></thead><tbody>
      ${list.slice().reverse().map((m) => `<tr><td><b>${fmtDate(m.date + 'T12:00:00', { day: '2-digit', month: '2-digit', year: 'numeric' })}</b></td>${Object.keys(FIELDS).map((k) => `<td>${m[k] != null && m[k] !== '' ? num(m[k]) : '<span class="dim">—</span>'}</td>`).join('')}<td class="small muted">${esc(m.notes || '')}</td>
        <td><button class="btn icon ghost sm" data-delm="${m.id}"><span class="ms" style="font-size:18px">delete</span></button></td></tr>`).join('')}</tbody></table></div>` : ''}`;

  box.querySelectorAll('[data-mk]').forEach((b) => b.onclick = () => { ui.measure = b.dataset.mk; kill(); measures(box); });
  box.querySelectorAll('[data-delm]').forEach((b) => b.onclick = async () => {
    if (!(await confirmDialog('Excluir esta medição?', 'Excluir'))) return;
    st.measurements = st.measurements.filter((m) => m.id !== b.dataset.delm); save(); kill(); measures(box);
  });
  box.querySelector('[data-addm]').onclick = () => modal({
    title: 'Nova medição',
    body: `<div class="grid g2"><label class="field"><span>Data</span><input class="input" type="date" id="m-date" value="${todayKey()}"></label>
      ${Object.entries(FIELDS).map(([k, [l, u]]) => `<label class="field"><span>${l} (${u})</span><input class="input" type="number" step="0.1" id="m-${k}"></label>`).join('')}
      <label class="field span2"><span>Observações</span><input class="input" id="m-notes"></label></div>`,
    actions: [{ label: 'Salvar', cls: 'primary', onClick: (c, r) => {
      const m = { id: uid(), date: r.querySelector('#m-date').value || todayKey(), notes: r.querySelector('#m-notes').value };
      Object.keys(FIELDS).forEach((k) => { const v = r.querySelector(`#m-${k}`).value; m[k] = v === '' ? null : Number(v); });
      st.measurements.push(m);
      if (m.weight && m.date >= (st.measurements.filter((x) => x.weight && x !== m).map((x) => x.date).sort().at(-1) || '')) { st.profile.weight = m.weight; recordBmi(m.date); }
      save(); c(); toast('Medição salva'); kill(); measures(box);
    } }],
  });
  if (pts.length && window.Chart) {
    charts.push(new Chart(box.querySelector('#mch'), {
      type: 'line',
      data: { labels: pts.map((m) => fmtDate(m.date + 'T12:00:00')), datasets: [{ data: pts.map((m) => m[key]), borderColor: c.accent, backgroundColor: c.accent, tension: 0.25, pointRadius: 5 }] },
      options: chartOpts({ scales: { x: { grid: { display: false }, ticks: { color: c.tick } }, y: { grid: { color: c.grid }, ticks: { color: c.tick } } } }),
    }));
  }
}

function sessionDetail(el, id) {
  const st = S();
  const s = st.sessions.find((x) => x.id === id);
  if (!s) { el.innerHTML = '<p>Sessão não encontrada.</p>'; return; }
  const prev = previousSameDay(s);
  const vol = sessionVolume(s);
  const pvol = prev ? sessionVolume(prev) : null;
  const prevEx = (exId) => prev?.exercises.find((e) => e.exId === exId && workSets(e).length);
  // Rótulo cronológico da sessão dentro do grupo principal.
  const mainMuscle = (() => { const c = {}; s.exercises.forEach((e) => { c[e.muscle] = (c[e.muscle] || 0) + workSets(e).length; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; })();
  const label = mainMuscle ? muscleSeries(mainMuscle).find((p) => p.session.id === s.id)?.label : null;

  el.innerHTML = `
    <a href="javascript:history.back()" class="small muted row" style="margin-bottom:12px"><span class="ms" style="font-size:18px">arrow_back</span>Voltar</a>
    <div class="page-head">
      <div><div class="label green">${esc(s.planName)}${label ? ` · ${label}` : ''}</div>
        <h1 style="margin-top:4px">${esc(s.dayName)} <span class="tag g" style="font-size:14px;vertical-align:middle">${esc(s.dayLabel)}</span></h1>
        <p class="sub" style="text-transform:capitalize">${fmtDateLong(s.startedAt)} · ${fmtTime(s.startedAt)}–${fmtTime(s.endedAt)}</p></div>
      <div class="row"><button class="btn ghost" data-edit><span class="ms">edit</span>Editar</button><button class="btn ghost danger" data-del><span class="ms">delete</span>Excluir</button></div>
    </div>
    <div class="grid g4">
      <div class="card"><div class="label">Volume total</div><div class="stat">${num(vol)}<small>kg</small></div>
        ${prev ? `<div class="small ${vol >= pvol ? 'green' : 'red'}">${vol >= pvol ? '▲' : '▼'} ${pvol ? num(Math.abs(((vol - pvol) / pvol) * 100)) : '—'}% vs. ${esc(s.dayLabel)} anterior</div>` : '<div class="xs muted">primeira sessão deste dia</div>'}</div>
      <div class="card"><div class="label">Duração</div><div class="stat">${fmtDur(new Date(s.endedAt) - new Date(s.startedAt))}</div></div>
      <div class="card"><div class="label">Séries válidas</div><div class="stat">${sessionSets(s)}</div><div class="xs muted">${s.exercises.reduce((a, e) => a + doneSets(e).length, 0)} séries no total</div></div>
      <div class="card"><div class="label">Dia da semana</div><div class="stat" style="text-transform:capitalize;font-size:22px">${weekday(s.startedAt)}</div></div>
    </div>
    ${prev ? `<p class="small muted mt">Comparando com <a class="green" href="#/evolucao/sessao/${prev.id}">${esc(prev.dayName)} de ${fmtDate(prev.startedAt)}</a> (mesmo dia ${esc(s.dayLabel)} da rotina).</p>` : ''}
    <div class="col mt" style="gap:14px">
      ${s.exercises.map((e) => {
        const ds = doneSets(e); const pe = prevEx(e.exId);
        const v = exVolume(e); const pv = pe ? exVolume(pe) : null;
        return `<div class="card">
          <div class="card-title"><div><h3><a href="#/evolucao/exercicio/${encodeURIComponent(e.exId)}" class="row" style="gap:6px">${esc(e.name)} <span class="ms dim" style="font-size:18px">monitoring</span></a></h3>
            <div class="xs muted">${MUSCLES[e.muscle] || ''}${e.planned?.sets ? ` · planejado ${e.planned.sets}×${e.planned.repMin}–${e.planned.repMax}` : ''}</div></div>
            <div class="right"><div class="bold">${kg(v)}</div>${pv != null ? `<div class="xs ${v >= pv ? 'green' : 'red'}">${v >= pv ? '+' : ''}${num(v - pv)} kg</div>` : ''}</div></div>
          ${e.skipped ? '<p class="muted small">Pulado.</p>' : ds.length ? `<div style="overflow:auto"><table class="t"><thead><tr><th>Série</th><th>Tipo</th><th>Carga</th><th>Reps</th><th>RPE</th><th>RIR</th><th>Volume</th><th>1RM est.</th>${pe ? '<th>Anterior (válida)</th>' : ''}</tr></thead><tbody>
            ${(() => { let n = 0; const pw = pe ? workSets(pe) : []; return ds.map((x) => { const t = typeOf(x); const idx = t.work ? n++ : -1; return `<tr style="${t.work ? '' : 'opacity:.75'}"><td>${t.work ? idx + 1 : esc(t.short)}</td><td><span class="tag" style="color:${t.color}">${esc(t.name)}</span></td><td><b>${num(Number(x.w))} kg</b></td><td>${x.r}</td><td>${x.rpe || '—'}</td><td>${x.rir !== '' && x.rir != null ? x.rir : '—'}</td><td>${t.volume ? num(x.w * x.r) : '<span class="dim">fora</span>'}</td><td class="muted">${t.work ? num(epley(Number(x.w), Number(x.r))) : '—'}</td>${pe ? `<td class="muted">${t.work && pw[idx] ? `${num(Number(pw[idx].w))}×${pw[idx].r}` : '—'}</td>` : ''}</tr>${x.notes ? `<tr><td></td><td colspan="8" class="xs amber">📝 ${esc(x.notes)}</td></tr>` : ''}`; }).join(''); })()}
          </tbody></table></div>` : '<p class="muted small">Nenhuma série concluída.</p>'}
          ${(() => { const t = !e.skipped && quickTip(e); if (!t || t.kind === 'none') return '';
            const m = { up: ['trending_up', 'green', `aumentar (~${num(t.next)} kg na próxima)`], hold: ['pause_circle', 'amber', `manter ${num(t.w)} kg`], down: ['trending_down', 'red', `diminuir (~${num(t.next)} kg na próxima)`] }[t.kind];
            return `<div class="ex-tip xs"><span class="ms ${m[1]}" style="font-size:16px">${m[0]}</span><div>Feito ${t.reps.join(', ')} → <b>${m[2]}</b><div class="dim">${esc(t.rule)}</div></div></div>`; })()}
          ${e.feedback && Object.keys(e.feedback).length ? `<div class="chips mt">${Object.entries(e.feedback).map(([k, v]) => `<span class="tag">${{ execucao: 'Execução', amplitude: 'Amplitude', dificuldade: 'Dificuldade' }[k] || k}: ${esc(v)}</span>`).join('')}</div>` : ''}
          ${e.notes ? `<p class="small amber mt">📝 ${esc(e.notes)}</p>` : ''}
        </div>`;
      }).join('')}
      ${s.notes ? `<div class="card"><div class="label">Observações</div><p style="margin-top:6px">${esc(s.notes)}</p></div>` : ''}
    </div>`;

  el.querySelector('[data-del]').onclick = async () => {
    if (!(await confirmDialog('Excluir esta sessão do histórico? Isso não pode ser desfeito.', 'Excluir'))) return;
    st.sessions = st.sessions.filter((x) => x.id !== s.id); save(); toast('Sessão excluída'); location.hash = '#/treinos/historico';
  };
  el.querySelector('[data-edit]').onclick = () => editSession(s, () => sessionDetail(el, id));
}

function editSession(s, done) {
  modal({
    title: 'Editar registros da sessão',
    wide: true,
    body: `
      <div class="grid g2"><label class="field"><span>Data e hora de início</span><input class="input" type="datetime-local" id="es-start" value="${toLocal(s.startedAt)}"></label>
        <label class="field"><span>Término</span><input class="input" type="datetime-local" id="es-end" value="${toLocal(s.endedAt)}"></label></div>
      ${s.exercises.map((e, ei) => `<div class="mt"><h3>${esc(e.name)}</h3>${e.sets.map((x, si) => `
        <div class="row wrap" style="margin-top:6px"><span class="small muted" style="width:60px">Série ${si + 1}</span>
          <select class="input" style="width:auto" data-es="${ei}|${si}|type">${setTypes().map((t) => `<option value="${t.id}" ${t.id === (x.type || 'valida') ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>
          <input class="input" type="number" step="0.5" min="0" style="width:90px" value="${x.w}" data-es="${ei}|${si}|w"> kg
          <input class="input" type="number" min="0" style="width:70px" value="${x.r}" data-es="${ei}|${si}|r"> reps
          <input class="input" type="number" min="1" max="10" step="0.5" style="width:70px" value="${x.rpe ?? ''}" placeholder="RPE" data-es="${ei}|${si}|rpe">
          <input class="input" type="number" min="0" max="10" style="width:70px" value="${x.rir ?? ''}" placeholder="RIR" data-es="${ei}|${si}|rir">
          <label class="row small"><input type="checkbox" ${x.done ? 'checked' : ''} data-es="${ei}|${si}|done"> concluída</label></div>`).join('')}</div>`).join('')}
      <label class="field mt"><span>Observações</span><textarea class="input" id="es-notes">${esc(s.notes)}</textarea></label>`,
    actions: [{ label: 'Salvar', cls: 'primary', onClick: (c, r) => {
      r.querySelectorAll('[data-es]').forEach((inp) => {
        const [ei, si, k] = inp.dataset.es.split('|');
        const set = s.exercises[ei].sets[si];
        if (k === 'done') set.done = inp.checked;
        else if (k === 'type') set.type = inp.value;
        else if (k === 'rpe' || k === 'rir') set[k] = inp.value === '' ? '' : Number(inp.value);
        else set[k] = Math.max(0, Number(inp.value) || 0);
      });
      const a = r.querySelector('#es-start').value; const b = r.querySelector('#es-end').value;
      if (a) s.startedAt = new Date(a).toISOString();
      if (b) s.endedAt = new Date(b).toISOString();
      s.notes = r.querySelector('#es-notes').value;
      save(); c(); toast('Sessão atualizada'); done();
    } }],
  });
}

const setStr = (x) => {
  const t = typeOf(x);
  return `${num(Number(x.w))}×${x.r}${x.type && x.type !== 'valida' ? ` <span style="color:${t.color}">${esc(t.short || t.name)}</span>` : ''}${x.rpe ? ` @${x.rpe}` : ''}${x.rir !== '' && x.rir != null ? ` R${x.rir}` : ''}`;
};

const toLocal = (iso) => { const d = new Date(iso); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
