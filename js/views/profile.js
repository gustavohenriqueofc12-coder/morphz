// Perfil: dados pessoais + IMC, metabolismo (TMB/TDEE), planejador nutricional,
// categorias de série e controle dos dados (exportar / importar / apagar).
import {
  S, save, exportJSON, replaceAll, resetAll, recordBmi, goals, acceptSuggestion, saveCustomGoals,
  trainingFrequency, setTypes, addSetType, removeSetType, setTheme,
} from '../store.js';
import { esc, toast, confirmDialog, modal, num, fmtDate } from '../ui.js';
import { bmi, bmiClass, bmr, tdee, ACTIVITY, OBJECTIVES, nutritionPlan, activityFromFrequency, missingFor } from '../calc.js';
import { chartOpts } from './diet.js';
import { listPhotos, decodePhotos, replacePhotos } from '../photos.js';
const c = window.Morph.c; // cores do tema atual

const GOALS = { hipertrofia: 'Hipertrofia', forca: 'Força', emagrecimento: 'Perda de gordura', condicionamento: 'Condicionamento', saude: 'Saúde e bem-estar' };
const EXP = { iniciante: 'Iniciante (< 1 ano)', intermediario: 'Intermediário (1–3 anos)', avancado: 'Avançado (3+ anos)' };
const TABS = [['dados', 'Dados e IMC'], ['metabolismo', 'TMB e TDEE'], ['nutricao', 'Planejador nutricional'], ['series', 'Categorias de série'], ['aparencia', 'Aparência'], ['backup', 'Backup']];
const GOAL_FIELDS = [['kcal', 'Calorias', 'kcal'], ['p', 'Proteínas', 'g'], ['c', 'Carboidratos', 'g'], ['f', 'Gorduras', 'g'], ['fiber', 'Fibras', 'g'], ['water', 'Água', 'ml']];
let chart;

export default function profile(el, params) {
  chart?.destroy();
  const tab = TABS.some(([k]) => k === params[0]) ? params[0] : 'dados';
  el.innerHTML = `
    <div class="page-head"><div><h1>Perfil</h1><p class="sub">Seus dados ficam salvos apenas neste navegador</p></div></div>
    <div class="chips" style="margin-bottom:18px">${TABS.map(([k, v]) => `<a class="chip ${k === tab ? 'on' : ''}" href="#/perfil/${k}">${v}</a>`).join('')}</div>
    <div id="pf"></div>`;
  const box = el.querySelector('#pf');
  ({ dados, metabolismo, nutricao, series, aparencia, backup })[tab](box);
  return () => chart?.destroy();
}

const activityOf = () => {
  const st = S();
  return st.nutrition.activity || activityFromFrequency(trainingFrequency()) || 'moderado';
};

// ---------------- Dados pessoais + IMC ----------------
function dados(box) {
  const st = S();
  const p = st.profile;
  const f = (k, label, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input class="input" type="${type}" data-k="${k}" value="${esc(p[k] ?? '')}" ${extra}></label>`;
  const s = (k, label, map) => `<label class="field"><span>${label}</span><select class="input" data-k="${k}">${Object.entries(map).map(([a, b]) => `<option value="${a}" ${p[k] === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`;
  const v = bmi(p.weight, p.height);
  const cls = bmiClass(v, p.age);
  const hist = st.bmiHistory;

  box.innerHTML = `
    <div class="grid g2">
      <div class="card">
        <div class="card-title"><h3><span class="ms">person</span>Dados pessoais</h3></div>
        <div class="grid g2">
          <div class="span2">${f('name', 'Nome de exibição')}</div>
          ${f('age', 'Idade (anos)', 'number', 'min="5" max="110"')}
          ${s('sex', 'Sexo', { '': '—', m: 'Masculino', f: 'Feminino' })}
          ${f('height', 'Altura (cm)', 'number', 'min="80" max="250"')}
          ${f('weight', 'Peso (kg)', 'number', 'step="0.1" min="20" max="400"')}
          ${s('goal', 'Objetivo de treino', GOALS)}
          ${s('experience', 'Experiência', EXP)}
          ${f('weightStep', 'Incremento de carga (kg)', 'number', 'step="0.5" min="0.5" max="20"')}
        </div>
        <p class="xs dim mt">Peso e altura alimentam o IMC, a TMB/TDEE e o planejador nutricional. Medições com peso (em Evolução → Medidas) também atualizam o peso.</p>
      </div>
      <div class="card">
        <div class="card-title"><h3><span class="ms">monitor_weight</span>IMC</h3>${v ? '<button class="btn sm" data-rec><span class="ms">add</span>Registrar hoje</button>' : ''}</div>
        ${v ? `
          <div class="row" style="gap:20px;align-items:flex-end">
            <div><div class="stat" style="font-size:40px">${num(v)}</div><div class="xs muted">kg/m²</div></div>
            <div><div class="bold ${cls.tone}">${cls.label}</div>${cls.ref ? `<div class="xs muted">Referência: ${cls.ref}</div>` : ''}</div>
          </div>
          ${cls.minor ? `<p class="small amber mt">${cls.note} <a class="green" href="https://www.who.int/tools/growth-reference-data-for-5to19-years/indicators/bmi-for-age" target="_blank" rel="noopener">Curvas da OMS</a></p>` : ''}
          <p class="xs dim mt">Limitação: o IMC não distingue músculo de gordura. Pessoas com muita massa muscular podem aparecer como “sobrepeso” sem excesso de gordura — use também cintura, % de gordura e fotos de evolução.</p>
          ${hist.length ? '<div class="chart-box sm mt"><canvas id="bmich"></canvas></div>' : ''}`
        : `<p class="muted">Informe peso e altura para calcular o IMC automaticamente.</p>`}
      </div>
    </div>
    ${hist.length ? `<div class="card mt"><div class="card-title"><h3><span class="ms">history</span>Histórico do IMC</h3></div>
      <table class="t"><thead><tr><th>Data</th><th>Peso</th><th>Altura</th><th>IMC</th><th>Classificação</th><th></th></tr></thead><tbody>
      ${hist.slice().reverse().map((h) => `<tr><td>${fmtDate(h.date + 'T12:00:00', { day: '2-digit', month: '2-digit', year: 'numeric' })}</td><td>${num(h.weight)} kg</td><td>${h.height} cm</td><td><b>${num(h.bmi)}</b></td>
        <td class="small">${bmiClass(h.bmi, p.age)?.label ?? ''}</td><td><button class="btn icon ghost sm" data-delb="${h.id}"><span class="ms" style="font-size:18px">delete</span></button></td></tr>`).join('')}</tbody></table></div>` : ''}`;

  box.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener('change', () => {
    const k = inp.dataset.k;
    let val = inp.type === 'number' ? (inp.value === '' ? null : Number(inp.value)) : inp.value;
    if (inp.type === 'number' && val != null) {
      const min = Number(inp.min); const max = Number(inp.max);
      if ((inp.min && val < min) || (inp.max && val > max)) { toast(`Valor fora do intervalo (${inp.min}–${inp.max})`); inp.value = p[k] ?? ''; return; }
    }
    p[k] = val;
    if (['weight', 'height'].includes(k)) recordBmi();
    save(); toast('Salvo');
    if (['weight', 'height', 'age'].includes(k)) dados(box);
  }));
  box.querySelector('[data-rec]')?.addEventListener('click', () => { recordBmi(); save(); toast('IMC registrado'); dados(box); });
  box.querySelectorAll('[data-delb]').forEach((b) => b.onclick = async () => {
    if (!(await confirmDialog('Excluir este registro de IMC?', 'Excluir'))) return;
    st.bmiHistory = st.bmiHistory.filter((h) => h.id !== b.dataset.delb); save(); dados(box);
  });
  if (hist.length && window.Chart && box.querySelector('#bmich')) {
    chart?.destroy();
    chart = new Chart(box.querySelector('#bmich'), {
      type: 'line',
      data: { labels: hist.map((h) => fmtDate(h.date + 'T12:00:00')), datasets: [{ data: hist.map((h) => h.bmi), borderColor: c.accent, backgroundColor: c.accent, tension: 0.25, pointRadius: 4 }] },
      options: chartOpts({ scales: { x: { grid: { display: false }, ticks: { color: c.tick } }, y: { grid: { color: c.grid }, ticks: { color: c.tick } } } }),
    });
  }
}

// ---------------- TMB e TDEE ----------------
function metabolismo(box) {
  const st = S();
  const p = st.profile;
  const miss = missingFor(p);
  const freq = trainingFrequency();
  const act = activityOf();
  const b = bmr(p);
  const t = tdee(p, act);

  box.innerHTML = `
    <div class="grid g2">
      <div class="card">
        <div class="card-title"><h3><span class="ms">local_fire_department</span>Taxa metabólica basal (TMB)</h3></div>
        ${b ? `<div class="stat" style="font-size:40px">${Math.round(b.value)}<small>kcal/dia</small></div>
          <p class="small muted mt">Energia que o corpo gasta <b>em repouso absoluto</b> para manter funções vitais. Equação: <b>${b.method}</b>.</p>`
        : `<p class="muted">${miss.length ? `Preencha no perfil: ${miss.join(', ')}.` : 'Cálculo indisponível para menores de 10 anos.'}</p><a class="btn sm mt" href="#/perfil/dados">Completar perfil</a>`}
      </div>
      <div class="card">
        <div class="card-title"><h3><span class="ms">bolt</span>Gasto energético diário (TDEE)</h3></div>
        <label class="field"><span>Nível de atividade física</span><select class="input" id="act">${Object.entries(ACTIVITY).map(([k, a]) => `<option value="${k}" ${k === act ? 'selected' : ''}>${a.label} — ${a.desc} (×${a.f})</option>`).join('')}</select></label>
        <p class="xs muted" style="margin-top:6px">${freq != null ? `Seus registros: ${num(freq)} treinos/semana nas últimas 4 semanas → sugestão: <b>${ACTIVITY[activityFromFrequency(freq)].label}</b>.` : 'Sem treinos registrados para sugerir o nível automaticamente.'}${st.nutrition.activity ? ' <a href="#" data-auto class="green">usar sugestão</a>' : ''}</p>
        ${t ? `<div class="stat mt" style="font-size:40px">${Math.round(t.value)}<small>kcal/dia</small></div>
          <p class="small muted mt">TDEE = TMB × fator de atividade (${Math.round(t.bmr)} × ${t.factor}). É a estimativa do <b>gasto total do dia</b>, incluindo treinos e atividades — a base das metas de calorias.</p>` : ''}
      </div>
    </div>
    ${t ? `<div class="card mt"><div class="card-title"><h3><span class="ms">table</span>TDEE por nível de atividade</h3></div>
      <table class="t"><thead><tr><th>Nível</th><th>Fator</th><th class="right">TDEE</th></tr></thead><tbody>
      ${Object.entries(ACTIVITY).map(([k, a]) => `<tr ${k === act ? 'style="color:var(--green-2)"' : ''}><td>${a.label}<div class="xs muted">${a.desc}</div></td><td>×${a.f}</td><td class="right bold">${Math.round(b.value * a.f)} kcal</td></tr>`).join('')}</tbody></table>
      <p class="xs dim mt">Estimativas populacionais com margem de erro de ~10%. Acompanhe o peso por 2–3 semanas e ajuste.</p></div>` : ''}`;

  box.querySelector('#act').onchange = (e) => { st.nutrition.activity = e.target.value; save(); metabolismo(box); };
  box.querySelector('[data-auto]')?.addEventListener('click', (e) => { e.preventDefault(); st.nutrition.activity = null; save(); metabolismo(box); });
}

// ---------------- Planejador nutricional ----------------
const goalsRow = (g) => GOAL_FIELDS.map(([k, l, u]) => `<div><div class="xs muted">${l}</div><div class="bold">${num(g[k])} <span class="xs muted">${u}</span></div></div>`).join('');
const sameGoals = (a, b) => a && b && GOAL_FIELDS.every(([k]) => Math.round(a[k]) === Math.round(b[k]));

function nutricao(box) {
  const st = S();
  const n = st.nutrition;
  const p = st.profile;
  const freq = trainingFrequency() || 0;
  const act = activityOf();
  const plan = nutritionPlan(p, n.objective, act, freq);
  const g = goals();
  const accepted = n.accepted?.goals;

  box.innerHTML = `
    <div class="card">
      <div class="grid g3">
        <label class="field"><span>Objetivo</span><select class="input" id="obj">${Object.entries(OBJECTIVES).map(([k, v]) => `<option value="${k}" ${k === n.objective ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label class="field"><span>Atividade física</span><select class="input" id="act">${Object.entries(ACTIVITY).map(([k, a]) => `<option value="${k}" ${k === act ? 'selected' : ''}>${a.label}</option>`).join('')}</select></label>
        <div class="field"><span>Frequência de treino registrada</span><div class="input" style="background:transparent">${num(freq)} treinos/semana</div></div>
      </div>
      <p class="xs dim mt">Usa idade, sexo, altura e peso do perfil. <a class="green" href="#/perfil/dados">Editar dados</a></p>
    </div>

    <div class="grid g2 mt">
      <div class="card">
        <div class="card-title"><h3><span class="ms">calculate</span>Sugestão do sistema</h3>${plan.ok ? `<span class="xs muted">TMB ${plan.bmr} · TDEE ${plan.tdee} kcal</span>` : ''}</div>
        ${plan.ok ? `
          <div class="grid g3" style="gap:12px">${goalsRow(plan.goals)}</div>
          ${plan.warnings.map((w) => `<div class="suggest mt"><span class="ms">warning</span><div>${esc(w)}</div></div>`).join('')}
          <ul class="small muted" style="padding-left:18px;margin:12px 0 0">${plan.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="row mt wrap">
            <button class="btn primary" data-accept ${n.active === 'accepted' && sameGoals(accepted, plan.goals) ? 'disabled' : ''}><span class="ms">check</span>${n.active === 'accepted' && sameGoals(accepted, plan.goals) ? 'Sugestão em uso' : 'Aceitar sugestão'}</button>
            <button class="btn" data-custom-from><span class="ms">edit</span>Ajustar a partir desta</button>
          </div>`
        : `<p class="muted">${plan.blocked || `Preencha no perfil: ${plan.missing.join(', ')}.`}</p><a class="btn sm mt" href="#/perfil/dados">Completar perfil</a>`}
      </div>
      <div class="card" style="border-color:rgba(var(--accent-rgb),.4)">
        <div class="card-title"><h3><span class="ms">flag</span>Metas em uso</h3><span class="tag g">${g.source}</span></div>
        <div class="grid g3" style="gap:12px">${goalsRow(g)}</div>
        ${plan.ok && n.active === 'accepted' && !sameGoals(accepted, plan.goals) ? `<div class="suggest mt"><span class="ms">update</span><div>Seus dados mudaram e a sugestão atual é diferente da que você aceitou (em ${fmtDate(n.accepted.at)}). Suas metas <b>não</b> foram alteradas — aceite a nova sugestão se quiser atualizar.</div></div>` : ''}
        ${n.active === 'custom' && plan.ok && !sameGoals(n.custom.goals, plan.goals) ? '<p class="xs muted mt">Você está usando metas personalizadas. Elas nunca são substituídas automaticamente pela sugestão.</p>' : ''}
        ${g.source === 'padrão' ? '<p class="xs amber mt">Valores padrão genéricos: aceite a sugestão ou crie suas metas.</p>' : ''}
        <div class="row mt wrap">
          <button class="btn" data-custom><span class="ms">tune</span>${n.custom ? 'Editar metas personalizadas' : 'Criar metas próprias'}</button>
          ${n.custom && n.active !== 'custom' ? '<button class="btn ghost" data-use-custom>Usar minhas metas personalizadas</button>' : ''}
          ${n.accepted && n.active !== 'accepted' ? '<button class="btn ghost" data-use-accepted>Voltar à sugestão aceita</button>' : ''}
        </div>
      </div>
    </div>

    <div class="card mt"><div class="card-title"><h3><span class="ms">history</span>Histórico de metas</h3></div>
      ${n.history.length ? `<div style="overflow:auto"><table class="t"><thead><tr><th>Data</th><th>Origem</th>${GOAL_FIELDS.map(([, l]) => `<th>${l}</th>`).join('')}<th>Obs.</th></tr></thead><tbody>
      ${n.history.slice().reverse().map((h) => `<tr><td class="nowrap">${fmtDate(h.at, { day: '2-digit', month: '2-digit', year: '2-digit' })}</td><td><span class="tag ${h.source === 'sugerida' ? 'g' : ''}">${h.source}</span></td>${GOAL_FIELDS.map(([k]) => `<td>${num(h.goals[k])}</td>`).join('')}<td class="xs muted">${esc(h.note || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted small">Nenhuma meta definida ainda.</p>'}
    </div>`;

  box.querySelector('#obj').onchange = (e) => { n.objective = e.target.value; save(); nutricao(box); };
  box.querySelector('#act').onchange = (e) => { n.activity = e.target.value; save(); nutricao(box); };
  box.querySelector('[data-accept]')?.addEventListener('click', () => {
    acceptSuggestion(plan, OBJECTIVES[n.objective], ACTIVITY[act].label); toast('Sugestão aceita'); nutricao(box);
  });
  const openCustom = (base, note) => modal({
    title: 'Metas personalizadas',
    body: `<div class="grid g2">${GOAL_FIELDS.map(([k, l, u]) => `<label class="field"><span>${l} (${u})</span><input class="input" type="number" min="0" data-g="${k}" value="${Math.round(base[k])}"></label>`).join('')}
      <label class="field span2"><span>Observação (opcional)</span><input class="input" id="gnote" placeholder="ex.: ajuste do nutricionista"></label></div>
      ${p.age && p.age < 18 ? '<p class="small amber mt">Menor de 18 anos: defina metas com orientação de um nutricionista ou pediatra.</p>' : ''}`,
    actions: [{ label: 'Salvar metas', cls: 'primary', onClick: (c, r) => {
      const g2 = {};
      for (const inp of r.querySelectorAll('[data-g]')) {
        const val = Number(inp.value);
        if (!(val >= 0) || inp.value === '') { toast('Preencha todos os campos'); return; }
        g2[inp.dataset.g] = val;
      }
      if (g2.kcal < 800 || g2.kcal > 8000) { toast('Calorias fora de um intervalo plausível (800–8000)'); return; }
      const macroKcal = g2.p * 4 + g2.c * 4 + g2.f * 9;
      saveCustomGoals(g2, r.querySelector('#gnote').value || note);
      c(); toast(Math.abs(macroKcal - g2.kcal) > g2.kcal * 0.1 ? `Salvo. Atenção: macros somam ${Math.round(macroKcal)} kcal` : 'Metas salvas');
      nutricao(box);
    } }],
  });
  box.querySelector('[data-custom]').onclick = () => openCustom(n.custom?.goals || g, '');
  box.querySelector('[data-custom-from]')?.addEventListener('click', () => openCustom(plan.goals, 'Ajustado a partir da sugestão'));
  box.querySelector('[data-use-custom]')?.addEventListener('click', () => { n.active = 'custom'; n.history.push({ at: new Date().toISOString(), source: 'personalizada', goals: { ...n.custom.goals }, note: 'Reativadas' }); save(); nutricao(box); });
  box.querySelector('[data-use-accepted]')?.addEventListener('click', () => { n.active = 'accepted'; n.history.push({ at: new Date().toISOString(), source: 'sugerida', goals: { ...n.accepted.goals }, note: 'Reativada' }); save(); nutricao(box); });
}

// ---------------- Categorias de série ----------------
function series(box) {
  box.innerHTML = `
    <div class="card">
      <div class="card-title"><h3><span class="ms">category</span>Categorias de série</h3><button class="btn sm primary" data-new><span class="ms">add</span>Nova categoria</button></div>
      <table class="t"><thead><tr><th>Categoria</th><th>Sigla</th><th>Série válida?</th><th>Entra no volume?</th><th></th></tr></thead><tbody>
      ${setTypes().map((t) => `<tr><td><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${t.color};margin-right:8px"></span><b>${esc(t.name)}</b>${t.custom ? '' : ' <span class="xs muted">padrão</span>'}</td>
        <td>${esc(t.short || '—')}</td><td>${t.work ? '<span class="green">Sim</span>' : 'Não'}</td><td>${t.volume ? '<span class="green">Sim</span>' : 'Não'}${t.drop ? ' <span class="xs muted">(continuação da série anterior)</span>' : ''}</td>
        <td>${t.custom ? `<button class="btn icon ghost sm" data-del="${t.id}"><span class="ms" style="font-size:18px">delete</span></button>` : ''}</td></tr>`).join('')}</tbody></table>
      <p class="xs dim mt">Aquecimento e preparação não contam como séries válidas nem entram no volume. Drop sets entram no volume (carga real levantada), mas não contam como série de trabalho extra, para não inflar o número de séries. A categoria de cada série é escolhida durante o treino ou na ficha (botão “Séries”).</p>
    </div>`;
  box.querySelector('[data-new]').onclick = () => modal({
    title: 'Nova categoria de série',
    body: `<div class="grid g2"><label class="field"><span>Nome</span><input class="input" id="tn" placeholder="ex.: Rest-pause"></label>
      <label class="field"><span>Sigla (até 3 letras)</span><input class="input" id="ts" maxlength="3" placeholder="RP"></label></div>
      <label class="row mt"><input type="checkbox" id="tw" checked> Conta como série válida de trabalho</label>
      <label class="row mt"><input type="checkbox" id="tv" checked> Entra no cálculo de volume</label>`,
    actions: [{ label: 'Criar', cls: 'primary', onClick: (c, r) => {
      const name = r.querySelector('#tn').value.trim();
      if (!name) return toast('Informe o nome');
      if (setTypes().some((t) => t.name.toLowerCase() === name.toLowerCase())) return toast('Já existe uma categoria com esse nome');
      addSetType({ name, short: r.querySelector('#ts').value, work: r.querySelector('#tw').checked, volume: r.querySelector('#tv').checked });
      c(); toast('Categoria criada'); series(box);
    } }],
  });
  box.querySelectorAll('[data-del]').forEach((b) => b.onclick = async () => {
    if (!(await confirmDialog('Excluir esta categoria?', 'Excluir'))) return;
    if (!removeSetType(b.dataset.del)) return toast('Categoria usada em treinos salvos — não pode ser excluída');
    toast('Categoria excluída'); series(box);
  });
}

// ---------------- Aparência ----------------
const MARK = '<svg viewBox="0 0 340 145" aria-hidden="true"><path d="M0 125 L132 0 L208 70 L282 0 L340 0 L208 125 L132 54 L62 125 Z" fill="currentColor"/><path d="M230 143 L338 38 L338 100 L295 143 Z" fill="currentColor"/></svg>';

function aparencia(box) {
  const { ACCENTS, MODES } = window.Morph;
  const t = S().settings.theme;
  const modePreview = (m, accent) => {
    const v = MODES[m];
    const a = ACCENTS[accent][m === 'claro' ? 3 : 1];
    return `<div class="pv" style="background:${v['--bg']};border:1px solid ${v['--line']}">
      <i style="width:22%;height:100%;background:${v['--card']};border:1px solid ${v['--line']}"></i>
      <span style="flex:1;display:flex;flex-direction:column;gap:6px">
        <i style="height:10px;width:70%;background:${v['--text']};opacity:.85"></i>
        <i style="height:8px;width:45%;background:${v['--muted']};opacity:.7"></i>
        <i style="height:16px;width:40%;background:${a};border-radius:8px"></i>
      </span></div>`;
  };
  box.innerHTML = `
    <div class="card">
      <div class="card-title"><h3><span class="ms">contrast</span>Modo</h3></div>
      <div class="theme-modes">
        ${[['escuro', 'Escuro', 'dark_mode'], ['claro', 'Claro', 'light_mode']].map(([k, n, ico]) => `
          <button class="theme-opt ${t.mode === k ? 'on' : ''}" data-mode="${k}">${modePreview(k, t.accent)}
            <span class="row" style="gap:6px"><span class="ms" style="font-size:18px">${ico}</span><b>${n}</b>${t.mode === k ? '<span class="tag g" style="margin-left:auto">em uso</span>' : ''}</span></button>`).join('')}
      </div>
    </div>
    <div class="card mt">
      <div class="card-title"><h3><span class="ms">palette</span>Cor de destaque</h3><span class="xs muted">${t.mode === 'claro' ? 'Branco' : 'Preto'} e ${esc(ACCENTS[t.accent][0].toLowerCase())}</span></div>
      <p class="small muted" style="margin-bottom:12px">Usada em botões, gráficos, séries concluídas e no logo. Combina com o modo escolhido acima.</p>
      <div class="accent-grid">
        ${Object.entries(ACCENTS).map(([k, [name, dark, , light]]) => {
          const col = t.mode === 'claro' ? light : dark;
          return `<button class="accent-opt ${t.accent === k ? 'on' : ''}" data-accent="${k}">
            <span class="sw" style="background:${t.mode === 'claro' ? '#ffffff' : '#0a0a0a'};color:${col}">${MARK}</span>${esc(name)}</button>`;
        }).join('')}
      </div>
    </div>
    <p class="xs dim mt">O tema fica salvo neste navegador e entra no backup.</p>`;
  box.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { setTheme({ mode: b.dataset.mode }); aparencia(box); });
  box.querySelectorAll('[data-accent]').forEach((b) => b.onclick = () => { setTheme({ accent: b.dataset.accent }); aparencia(box); });
}

// ---------------- Backup ----------------
function backup(box) {
  const st = S();
  box.innerHTML = `
    <div class="card">
      <div class="card-title"><h3><span class="ms">database</span>Seus dados</h3></div>
      <p class="small muted">${st.sessions.length} treinos · ${st.plans.length} fichas · ${Object.keys(st.meals).length} dias de dieta · ${st.measurements.length} medições · ${st.bmiHistory.length} registros de IMC</p>
      <div class="row wrap mt">
        <button class="btn" data-export><span class="ms">download</span>Exportar backup (JSON)</button>
        <label class="btn"><span class="ms">upload</span>Importar backup<input type="file" accept="application/json" data-import hidden></label>
        <button class="btn danger ghost" data-reset><span class="ms">delete_forever</span>Apagar tudo</button>
      </div>
      <p class="xs dim mt">O backup inclui as fotos de evolução <span id="nphotos"></span>. Guarde o arquivo em local seguro: ele contém suas fotos e dados pessoais.</p>
    </div>`;
  listPhotos().then((p) => { const n = box.querySelector('#nphotos'); if (n) n.textContent = `(${p.length} no momento)`; }).catch(() => {});
  box.querySelector('[data-export]').onclick = async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      const n = await exportJSON();
      toast(`Backup exportado com ${n} foto${n === 1 ? '' : 's'}`);
    } catch (err) { toast(err.message || 'Falha ao exportar'); }
    btn.disabled = false;
  };
  box.querySelector('[data-import]').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    e.target.value = '';
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!data.version || !Array.isArray(data.sessions)) throw new Error();
    } catch { toast('Arquivo inválido'); return; }
    let photos = null;
    if ('photos' in data) {
      try { photos = await decodePhotos(data.photos); } catch (err) { toast(err.message); return; }
    }
    const msg = photos
      ? `Importar este backup vai substituir todos os dados atuais e as fotos de evolução (${photos.length} foto${photos.length === 1 ? '' : 's'} no arquivo). Continuar?`
      : 'Importar este backup vai substituir todos os dados atuais. Ele não contém fotos, então as fotos atuais serão mantidas. Continuar?';
    if (!(await confirmDialog(msg, 'Importar'))) return;
    try {
      if (photos) await replacePhotos(photos);
    } catch { toast('Falha ao restaurar as fotos; nada foi alterado'); return; }
    replaceAll(data);
    toast(photos ? `Backup importado com ${photos.length} foto${photos.length === 1 ? '' : 's'}` : 'Backup importado');
    backup(box);
  };
  box.querySelector('[data-reset]').onclick = async () => {
    if (!(await confirmDialog('Apagar <b>todos</b> os dados (treinos, dieta, medidas, metas)? Faça um backup antes. Isso não pode ser desfeito.', 'Apagar tudo'))) return;
    resetAll(); toast('Dados apagados'); backup(box);
  };
}
