// Estado do app, persistido no localStorage do navegador (funciona offline).
// Regra do projeto: o treino planejado (ficha) nunca se confunde com o treino realizado (sessão).
// Cada sessão guarda cópia (snapshot) do rótulo do dia e da prescrição.
//
// Versão 2 dos dados (migração automática a partir da v1, sem perda):
//  - séries com categoria (type), RPE, RIR e observação;
//  - feedback por exercício (execução, amplitude, dificuldade);
//  - categorias de série personalizadas;
//  - metas nutricionais separadas: sugeridas pelo sistema × personalizadas, com histórico;
//  - histórico de IMC.

import { uid, todayKey } from './ui.js';
import { bmi } from './calc.js';

const KEY = 'fitness-ai:v1'; // chave mantida para preservar os dados existentes
const VERSION = 2;

const DEFAULT_GOALS = { kcal: 2400, p: 160, c: 280, f: 70, fiber: 34, water: 3000 };

const DEFAULT = () => ({
  version: VERSION,
  profile: {
    name: '', age: null, height: null, weight: null, sex: '',
    goal: 'hipertrofia', experience: 'intermediario',
    weightStep: 2.5,
  },
  plans: [],
  activePlanId: null,
  sessions: [],
  active: null,
  foods: [],
  meals: {},
  water: {},
  measurements: [],
  chat: [],
  dismissed: {},
  customSetTypes: [],
  bmiHistory: [],
  settings: { theme: { mode: 'escuro', accent: 'verde' } },
  nutrition: {
    objective: 'manutencao',
    activity: null, // null = usar sugestão pela frequência de treino
    accepted: null, // { goals, at, calc: {bmr, tdee, objective, activity} } — sugestão aceita (snapshot)
    custom: null, // { goals, at } — metas do usuário
    active: null, // 'accepted' | 'custom' | null
    history: [], // [{ at, source: 'sugerida'|'personalizada', goals, note }]
  },
});

let state = load();
const listeners = new Set();

function migrate(data) {
  const base = DEFAULT();
  const s = { ...base, ...data, profile: { ...base.profile, ...data.profile }, nutrition: { ...base.nutrition, ...(data.nutrition || {}) },
    settings: { ...base.settings, ...(data.settings || {}), theme: { ...base.settings.theme, ...(data.settings?.theme || {}) } } };
  if (!data.version || data.version < 2) {
    // v1 → v2: metas que estavam no perfil viram metas personalizadas (nunca são descartadas).
    const p = data.profile || {};
    if (p.kcalGoal != null) {
      const goals = {
        kcal: p.kcalGoal, p: p.proteinGoal ?? DEFAULT_GOALS.p, c: p.carbsGoal ?? DEFAULT_GOALS.c,
        f: p.fatGoal ?? DEFAULT_GOALS.f, fiber: Math.round((p.kcalGoal / 1000) * 14), water: p.waterGoal ?? DEFAULT_GOALS.water,
      };
      const at = new Date().toISOString();
      s.nutrition.custom = { goals, at };
      s.nutrition.active = 'custom';
      s.nutrition.history = [{ at, source: 'personalizada', goals, note: 'Migrado da versão anterior' }];
    }
    ['kcalGoal', 'proteinGoal', 'carbsGoal', 'fatGoal', 'waterGoal'].forEach((k) => delete s.profile[k]);
    // Séries antigas não tinham categoria: todas eram séries de trabalho.
    const fix = (ex) => ex.sets?.forEach((x) => { x.type ||= 'valida'; });
    s.sessions.forEach((ss) => ss.exercises.forEach(fix));
    s.active?.exercises.forEach(fix);
    s.version = VERSION;
  }
  return s;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT();
    return migrate(JSON.parse(raw));
  } catch (e) {
    console.error('Falha ao carregar dados', e);
    return DEFAULT();
  }
}

export const S = () => state;

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Falha ao salvar', e);
    alert('Não foi possível salvar os dados (armazenamento do navegador cheio ou bloqueado). Exporte um backup.');
  }
  listeners.forEach((fn) => fn());
}

export const onChange = (fn) => listeners.add(fn);

export function replaceAll(data) {
  const { photos, ...rest } = data; // fotos são restauradas à parte (IndexedDB), nunca no localStorage
  void photos;
  state = migrate(rest);
  save();
  window.Morph?.apply(state.settings.theme);
}

export function resetAll() {
  state = DEFAULT();
  save();
  window.Morph?.apply(state.settings.theme);
}

/** Salva e aplica o tema (modo escuro/claro + cor de destaque). */
export function setTheme(patch) {
  state.settings.theme = window.Morph.normalize({ ...state.settings.theme, ...patch });
  save();
  window.Morph.apply(state.settings.theme);
}

/** Backup completo: dados + fotos de evolução (em base64). Retorna quantas fotos foram incluídas. */
export async function exportJSON() {
  const { exportPhotos } = await import('./photos.js');
  let photos = [];
  try { photos = await exportPhotos(); } catch (e) { console.error('Fotos não exportadas', e); throw new Error('Não foi possível ler as fotos para o backup'); }
  const blob = new Blob([JSON.stringify({ ...state, photos }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `morph-backup-${todayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return photos.length;
}

// ---------------- categorias de série ----------------
// work: conta como série válida de trabalho · volume: entra no volume (carga × reps)
// Drop set entra no volume, mas não conta como série de trabalho extra (é continuação da série anterior).

export const BUILTIN_SET_TYPES = [
  { id: 'aquecimento', name: 'Aquecimento', short: 'AQ', work: false, volume: false, color: '#60a5fa' },
  { id: 'preparacao', name: 'Preparação', short: 'PR', work: false, volume: false, color: '#a78bfa' },
  { id: 'valida', name: 'Válida', short: '', work: true, volume: true, get color() { return window.Morph?.c.accent || '#8ae21e'; } },
  { id: 'falha', name: 'Até a falha', short: 'F', work: true, volume: true, color: '#f87171' },
  { id: 'drop', name: 'Drop set', short: 'D', work: false, volume: true, drop: true, color: '#fbbf24' },
];

export const setTypes = () => [...BUILTIN_SET_TYPES, ...(state.customSetTypes || [])];
export const typeOf = (s) => setTypes().find((t) => t.id === (s.type || 'valida')) || BUILTIN_SET_TYPES[2];

export function addSetType({ name, short, work, volume }) {
  const t = { id: 'c-' + uid().slice(0, 8), name: name.trim(), short: (short || name.slice(0, 2)).trim().toUpperCase().slice(0, 3), work: !!work, volume: !!volume, color: '#2dd4bf', custom: true };
  state.customSetTypes.push(t);
  save();
  return t;
}

export function removeSetType(id) {
  // Séries que usam a categoria continuam no histórico; passam a ser lidas como "válida" só se a categoria sumir.
  const inUse = state.sessions.some((s) => s.exercises.some((e) => e.sets.some((x) => x.type === id)));
  if (inUse) return false;
  state.customSetTypes = state.customSetTypes.filter((t) => t.id !== id);
  save();
  return true;
}

// ---------------- treinos ----------------

export const setVolume = (s) => (Number(s.w) || 0) * (Number(s.r) || 0);
/** Todas as séries concluídas (qualquer categoria). */
export const doneSets = (ex) => (ex.skipped ? [] : ex.sets.filter((s) => s.done && Number(s.r) > 0));
/** Séries válidas de trabalho (exclui aquecimento, preparação e drop sets). */
export const workSets = (ex) => doneSets(ex).filter((s) => typeOf(s).work);
/** Séries que entram no volume (exclui aquecimento e preparação). */
export const volumeSets = (ex) => doneSets(ex).filter((s) => typeOf(s).volume);
export const exVolume = (ex) => volumeSets(ex).reduce((a, s) => a + setVolume(s), 0);
export const sessionVolume = (sess) => sess.exercises.reduce((a, e) => a + exVolume(e), 0);
export const sessionSets = (sess) => sess.exercises.reduce((a, e) => a + workSets(e).length, 0);
export const epley = (w, r) => (r > 0 ? w * (1 + r / 30) : 0);

export const sortedSessions = () => [...state.sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt));

export function getPlan(id) {
  return state.plans.find((p) => p.id === id);
}

export function newPlan(name, split, labels) {
  const plan = {
    id: uid(), name, split, createdAt: new Date().toISOString(),
    days: labels.map((l) => ({ id: uid(), label: l.label, name: l.name || `Treino ${l.label}`, exercises: [] })),
  };
  state.plans.push(plan);
  if (!state.activePlanId) state.activePlanId = plan.id;
  save();
  return plan;
}

/** Esquema de séries de um exercício da ficha (categorias em ordem). */
export const schemeOf = (e) => (e.scheme?.length ? e.scheme : Array.from({ length: Number(e.sets) || 3 }, () => 'valida'));

/** Próximo dia da ficha ativa: o dia seguinte ao último treino realizado dessa ficha. */
export function nextDay() {
  const plan = getPlan(state.activePlanId) || state.plans[0];
  if (!plan || !plan.days.length) return null;
  const last = sortedSessions().filter((s) => s.planId === plan.id).pop();
  if (!last) return { plan, day: plan.days[0] };
  const idx = plan.days.findIndex((d) => d.id === last.dayId);
  return { plan, day: plan.days[(idx + 1) % plan.days.length] };
}

/** Últimas sessões realizadas contendo o exercício com séries de trabalho (mais recente primeiro). */
export function recentPerformances(exId, n = 3, beforeIso) {
  const out = [];
  const list = sortedSessions().filter((s) => !beforeIso || s.startedAt < beforeIso);
  for (let i = list.length - 1; i >= 0 && out.length < n; i--) {
    const ex = list[i].exercises.find((e) => e.exId === exId && workSets(e).length);
    if (ex) out.push({ session: list[i], ex });
  }
  return out;
}

export const lastPerformance = (exId, beforeIso) => recentPerformances(exId, 1, beforeIso)[0] || null;

const newSet = (type, w = '') => ({ type, w, r: '', done: false, rpe: '', rir: '', notes: '' });

// ---------- Cargas de aquecimento/preparação calculadas pela carga máxima ----------
const RAMP = { aquecimento: [0.4, 0.6], preparacao: [0.7, 0.85] }; // faixa de % da carga máxima

const roundLoad = (x) => {
  const step = Number(state.profile.weightStep) || 2.5;
  return Math.max(0, Math.round(x / step) * step);
};

/** Carga máxima de referência: maior carga das séries válidas de hoje; se vazias, a da última vez. */
export function maxWorkLoad(e) {
  const today = e.sets.filter((s) => typeOf(s).work && Number(s.w) > 0).map((s) => Number(s.w));
  if (today.length) return Math.max(...today);
  const prev = lastPerformance(e.exId);
  const past = prev ? workSets(prev.ex).map((s) => Number(s.w)).filter((w) => w > 0) : [];
  return past.length ? Math.max(...past) : 0;
}

/** % aplicada a cada série de aquecimento/preparação (rampa linear dentro da faixa). */
export function warmupPct(e, si) {
  const s = e.sets[si];
  const r = RAMP[s.type];
  if (!r) return null;
  const same = e.sets.map((x, i) => (x.type === s.type ? i : -1)).filter((i) => i >= 0);
  const k = same.indexOf(si), n = same.length;
  return n === 1 ? (r[0] + r[1]) / 2 : r[0] + ((r[1] - r[0]) * k) / (n - 1);
}

/**
 * Preenche as cargas de aquecimento/preparação que estão em modo automático (s.auto !== false)
 * e ainda não foram concluídas. Retorna os índices alterados.
 */
export function applyWarmupLoads(e) {
  const max = maxWorkLoad(e);
  const changed = [];
  e.sets.forEach((s, i) => {
    if (!RAMP[s.type] || s.done || s.auto === false) return;
    const w = max ? roundLoad(max * warmupPct(e, i)) : '';
    s.auto = true;
    if (s.w !== w) { s.w = w; changed.push(i); }
  });
  return changed;
}

/**
 * Dica rápida pela faixa do plano (y–x reps): todas as válidas com x+ → aumentar;
 * todas com y+ → manter; alguma abaixo de y → diminuir. Só usa séries válidas concluídas.
 */
export function quickTip(e) {
  const min = Number(e.planned?.repMin), max = Number(e.planned?.repMax);
  if (!min || !max) return null;
  const done = workSets(e);
  const rule = `${max}+ reps em todas as válidas → aumentar · ${min}–${max - 1} → manter · menos de ${min} → diminuir`;
  if (!done.length) return { kind: 'none', rule, reps: [] };
  const reps = done.map((s) => Number(s.r) || 0);
  const w = Math.max(...done.map((s) => Number(s.w) || 0));
  const kind = reps.some((r) => r < min) ? 'down' : reps.every((r) => r >= max) ? 'up' : 'hold';
  const next = kind === 'up' ? roundLoad(w + (Number(state.profile.weightStep) || 2.5)) : kind === 'down' ? roundLoad(w - (Number(state.profile.weightStep) || 2.5)) : w;
  return { kind, rule, reps, w, next };
}

export function startSession(plan, day) {
  const now = new Date().toISOString();
  state.active = {
    id: uid(), planId: plan?.id ?? null, planName: plan?.name ?? 'Treino livre',
    dayId: day?.id ?? null, dayLabel: day?.label ?? 'L', dayName: day?.name ?? 'Treino livre',
    startedAt: now, endedAt: null, notes: '',
    exercises: (day?.exercises ?? []).map((e) => {
      const prev = lastPerformance(e.exId);
      const prevDone = prev ? doneSets(prev.ex) : [];
      const scheme = schemeOf(e);
      return {
        id: uid(), exId: e.exId, name: e.name, muscle: e.muscle,
        planned: { sets: scheme.filter((t) => t === 'valida' || t === 'falha').length || e.sets, repMin: e.repMin, repMax: e.repMax, rest: e.rest, notes: e.notes, scheme },
        skipped: false, notes: '', feedback: {},
        sets: scheme.map((type, i) => {
          const sameType = prevDone.filter((x) => (x.type || 'valida') === type);
          const idx = scheme.slice(0, i).filter((t) => t === type).length;
          if (RAMP[type]) return { ...newSet(type, ''), auto: true };
          return newSet(type, sameType[idx]?.w ?? sameType.at(-1)?.w ?? '');
        }),
      };
    }),
  };
  state.active.exercises.forEach(applyWarmupLoads);
  save();
  return state.active;
}

export { newSet };

export function finishSession() {
  const a = state.active;
  if (!a) return null;
  a.endedAt = new Date().toISOString();
  // Só séries marcadas como concluídas entram no histórico.
  a.exercises.forEach((e) => {
    e.sets = e.sets.filter((s) => s.done);
    if (!e.sets.length) e.skipped = true; // não realizado = registrado como pulado, sem volume inventado
  });
  state.sessions.push(a);
  state.active = null;
  save();
  return a;
}

export function discardSession() {
  state.active = null;
  save();
}

const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);

/**
 * Progressão dupla (nunca aplicada automaticamente).
 * 1) Dentro da faixa: manter a carga e buscar mais repetições.
 * 2) Todas as séries válidas no topo da faixa, com execução controlada e esforço adequado: considerar aumento.
 * 3) Abaixo da faixa: avaliar redução de carga.
 * Considera RPE, RIR, execução, amplitude, dificuldade relatada, consistência e histórico.
 */
export function progression(exId, repMin, repMax, beforeIso) {
  const hist = recentPerformances(exId, 3, beforeIso);
  if (!hist.length || !repMax) return null;
  const last = hist[0];
  const sets = workSets(last.ex);
  const topW = Math.max(...sets.map((s) => Number(s.w) || 0));
  const top = sets.filter((s) => Number(s.w) === topW);
  const reps = top.map((s) => Number(s.r));
  const minReps = Math.min(...reps);
  const allTop = reps.every((r) => r >= repMax);
  const rpe = avg(top.map((s) => Number(s.rpe)).filter((v) => v > 0));
  const rir = avg(top.filter((s) => s.rir !== '' && s.rir != null).map((s) => Number(s.rir)));
  const fb = last.ex.feedback || {};
  const step = Number(state.profile.weightStep) || 2.5;
  const when = new Date(last.session.startedAt).toLocaleDateString('pt-BR');
  const reasons = [`Última vez (${when}, dia ${last.session.dayLabel}): ${top.length}× ${topW} kg com ${reps.join(', ')} reps (faixa ${repMin}–${repMax}).`];
  if (rpe != null) reasons.push(`RPE médio ${rpe.toFixed(1)}.`);
  if (rir != null) reasons.push(`RIR médio ${rir.toFixed(1)}.`);
  if (fb.execucao) reasons.push(`Execução relatada: ${fb.execucao}.`);
  if (fb.amplitude) reasons.push(`Amplitude: ${fb.amplitude}.`);
  if (fb.dificuldade) reasons.push(`Dificuldade relatada: ${fb.dificuldade}.`);
  if (last.ex.notes) reasons.push(`Observação: “${last.ex.notes}”.`);

  // Consistência: quantas sessões seguidas no topo da faixa com a mesma carga.
  let streak = 0;
  for (const h of hist) {
    const ws = workSets(h.ex).filter((s) => Number(s.w) === topW);
    if (ws.length && ws.every((s) => Number(s.r) >= repMax)) streak++; else break;
  }
  const prevTop = hist[1] ? Math.max(...workSets(hist[1].ex).map((s) => Number(s.w) || 0)) : null;
  if (prevTop != null && prevTop < topW) reasons.push(`A carga subiu recentemente (${prevTop} → ${topW} kg).`);

  const base = { topW, minReps, rpe, rir, streak, reasons, step };
  const blockers = [];
  if (fb.execucao && fb.execucao !== 'boa') blockers.push('execução não estava boa');
  if (fb.amplitude === 'parcial') blockers.push('amplitude parcial');
  if (fb.dificuldade === 'muito difícil') blockers.push('dificuldade relatada alta');
  if (rpe != null && rpe >= 9.5) blockers.push(`RPE muito alto (${rpe.toFixed(1)})`);
  if (rir != null && rir < 0.5) blockers.push('nenhuma repetição em reserva (RIR 0)');

  if (minReps < repMin) {
    const severe = minReps < repMin - 1 || (rpe != null && rpe >= 9.5) || (rir != null && rir < 0.5);
    return severe
      ? { ...base, kind: 'down', suggestedW: Math.max(0, topW - step), title: `Avalie reduzir a carga para ~${topW - step} kg`, text: `Repetições abaixo da faixa (${minReps} < ${repMin})${blockers.length ? ' com ' + blockers.join(', ') : ''}. Reduzir um pouco a carga ajuda a voltar à faixa com boa execução.` }
      : { ...base, kind: 'hold', title: `Mantenha ${topW} kg`, text: `Ficou um pouco abaixo da faixa (${minReps} reps). Mantenha a carga e busque completar ${repMin}+ repetições com boa execução.` };
  }
  if (allTop) {
    if (blockers.length) {
      return { ...base, kind: 'hold', title: `Mantenha ${topW} kg por enquanto`, text: `Atingiu o topo da faixa, mas ${blockers.join(', ')}. Consolide a carga antes de aumentar.` };
    }
    const noData = rpe == null && rir == null && !fb.execucao;
    return {
      ...base, kind: 'up', suggestedW: topW + step,
      title: `Considere aumentar para ~${topW + step} kg`,
      text: `Todas as séries válidas atingiram ${repMax}+ reps${streak > 1 ? ` (${streak} sessões seguidas)` : ''}. Pela progressão dupla, suba a carga e volte para o início da faixa (${repMin} reps).${noData ? ' Sem RPE/RIR/execução registrados: confirme que a execução foi controlada antes de subir.' : ''}`,
    };
  }
  return { ...base, kind: 'ok', title: `Mantenha ${topW} kg e busque mais repetições`, text: `Dentro da faixa (${minReps}–${Math.max(...reps)} reps). Quando todas as séries chegarem a ${repMax} com execução controlada, considere aumentar.` };
}

// ---------------- evolução ----------------

/** Dois treinos do mesmo dia na mesma semana: S3-A e S3-A (2), sem confundir os pontos. */
const dedupeLabels = (points) => {
  const seen = {};
  points.forEach((p) => { seen[p.label] = (seen[p.label] || 0) + 1; if (seen[p.label] > 1) p.label = `${p.label} (${seen[p.label]})`; });
  return points;
};

const monday = (iso) => {
  const d = new Date(todayKey(new Date(iso)) + 'T00:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

/**
 * Série cronológica de um grupo muscular: um ponto por sessão realizada que treinou o grupo.
 * Rótulo S{semana}-{dia}. Nenhum ponto inventado para semanas sem treino.
 * dayLabel opcional: histórico individual de um dia (ex.: só Peito A).
 */
export function muscleSeries(muscle, dayLabel) {
  const sess = sortedSessions().filter((s) => s.exercises.some((e) => e.muscle === muscle && volumeSets(e).length));
  if (!sess.length) return [];
  const first = monday(sess[0].startedAt);
  const pts = sess.map((s) => {
    const exs = s.exercises.filter((e) => e.muscle === muscle);
    const week = Math.round((monday(s.startedAt) - first) / (7 * 86400000)) + 1;
    return {
      session: s, week, label: `S${week}-${s.dayLabel}`, dayLabel: s.dayLabel,
      volume: exs.reduce((a, e) => a + exVolume(e), 0),
      reps: exs.reduce((a, e) => a + workSets(e).reduce((b, x) => b + Number(x.r), 0), 0),
      sets: exs.reduce((a, e) => a + workSets(e).length, 0),
    };
  });
  return dedupeLabels(pts).filter((p) => !dayLabel || p.dayLabel === dayLabel);
}

/** Histórico individual de um exercício (cargas comparáveis só dentro do mesmo exercício). */
export function exerciseSeries(exId, dayLabel) {
  const sess = sortedSessions().filter((s) => s.exercises.some((e) => e.exId === exId && workSets(e).length));
  if (!sess.length) return [];
  const first = monday(sess[0].startedAt);
  const pts = sess.map((s) => {
    const e = s.exercises.find((x) => x.exId === exId && workSets(x).length);
    const sets = workSets(e);
    const week = Math.round((monday(s.startedAt) - first) / (7 * 86400000)) + 1;
    const rpes = sets.map((x) => Number(x.rpe)).filter((v) => v > 0);
    return {
      session: s, ex: e, week, label: `S${week}-${s.dayLabel}`, dayLabel: s.dayLabel,
      maxW: Math.max(...sets.map((x) => Number(x.w) || 0)),
      reps: sets.reduce((a, x) => a + Number(x.r), 0),
      bestReps: Math.max(...sets.map((x) => Number(x.r))),
      volume: exVolume(e),
      e1rm: Math.max(...sets.map((x) => epley(Number(x.w) || 0, Number(x.r)))),
      rpe: rpes.length ? rpes.reduce((a, b) => a + b, 0) / rpes.length : null,
      sets: doneSets(e),
    };
  });
  return dedupeLabels(pts).filter((p) => !dayLabel || p.dayLabel === dayLabel);
}

/** Sessão anterior com o mesmo rótulo de dia (Peito A atual × Peito A anterior). */
export function previousSameDay(session) {
  return sortedSessions()
    .filter((s) => s.dayLabel === session.dayLabel && s.planId === session.planId && s.startedAt < session.startedAt)
    .pop() || null;
}

/** Treinos por semana nas últimas 4 semanas (null se não houver registros). */
export function trainingFrequency(weeks = 4) {
  const since = Date.now() - weeks * 7 * 864e5;
  if (!state.sessions.length) return null;
  return state.sessions.filter((s) => new Date(s.startedAt).getTime() >= since).length / weeks;
}

// ---------------- corpo ----------------

/** Registra o IMC atual no histórico (um registro por dia; o mais recente do dia prevalece). */
export function recordBmi(date = todayKey()) {
  const { weight, height } = state.profile;
  const v = bmi(weight, height);
  if (v == null) return null;
  state.bmiHistory = state.bmiHistory.filter((h) => h.date !== date);
  state.bmiHistory.push({ id: uid(), date, weight: Number(weight), height: Number(height), bmi: Math.round(v * 10) / 10 });
  state.bmiHistory.sort((a, b) => a.date.localeCompare(b.date));
  return v;
}

// ---------------- nutrição ----------------

/** Metas ativas. Fonte: sugestão aceita, metas personalizadas ou padrão (se nada foi definido). */
export function goals() {
  const n = state.nutrition;
  if (n.active === 'custom' && n.custom) return { ...n.custom.goals, source: 'personalizada' };
  if (n.active === 'accepted' && n.accepted) return { ...n.accepted.goals, source: 'sugerida' };
  return { ...DEFAULT_GOALS, source: 'padrão' };
}

export function acceptSuggestion(plan, objective, activity) {
  const at = new Date().toISOString();
  state.nutrition.accepted = { goals: { ...plan.goals }, at, calc: { bmr: plan.bmr, tdee: plan.tdee, objective, activity } };
  state.nutrition.active = 'accepted';
  state.nutrition.history.push({ at, source: 'sugerida', goals: { ...plan.goals }, note: `Objetivo: ${objective} · atividade: ${activity}` });
  save();
}

export function saveCustomGoals(g, note = '') {
  const at = new Date().toISOString();
  state.nutrition.custom = { goals: { ...g }, at };
  state.nutrition.active = 'custom';
  state.nutrition.history.push({ at, source: 'personalizada', goals: { ...g }, note });
  save();
}

// ---------------- dieta ----------------

export const dayMeals = (date) => (state.meals[date] ||= []);

export function dayTotals(date) {
  const t = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 };
  (state.meals[date] || []).forEach((m) => m.items.forEach((i) => {
    t.kcal += i.kcal; t.p += i.p; t.c += i.c; t.f += i.f; t.fiber += i.fiber || 0;
  }));
  return t;
}
