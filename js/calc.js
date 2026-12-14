// Cálculos corporais e nutricionais (funções puras, sem estado).
// Referências:
//  - IMC adultos: OMS (WHO, 2000). Idosos (60+): Lipschitz (1994), adotado pelo SISVAN/Ministério da Saúde.
//  - Menores de 18 anos: IMC-para-idade da OMS (WHO Growth Reference 2007) — exige curvas por sexo e idade em meses,
//    por isso o site não classifica com pontos de corte de adulto.
//  - TMB adultos: Mifflin-St Jeor (1990). Adolescentes 10–17: Schofield (FAO/OMS/UNU, 1985).
//  - Fibras: 14 g por 1000 kcal (Institute of Medicine, 2005).

export const ACTIVITY = {
  sedentario: { f: 1.2, label: 'Sedentário', desc: 'pouco ou nenhum exercício' },
  leve: { f: 1.375, label: 'Levemente ativo', desc: 'exercício leve 1–3 dias/semana' },
  moderado: { f: 1.55, label: 'Moderadamente ativo', desc: 'exercício moderado 3–5 dias/semana' },
  alto: { f: 1.725, label: 'Muito ativo', desc: 'exercício intenso 6–7 dias/semana' },
  extremo: { f: 1.9, label: 'Extremamente ativo', desc: 'treino 2×/dia ou trabalho físico pesado' },
};

export const OBJECTIVES = {
  manutencao: 'Manutenção',
  perda: 'Perda de peso',
  ganho: 'Ganho de peso',
  recomposicao: 'Recomposição corporal',
};

export const round = (v, step = 1) => Math.round(v / step) * step;

export function bmi(weight, height) {
  const w = Number(weight); const h = Number(height) / 100;
  if (!(w > 0) || !(h > 0)) return null;
  return w / (h * h);
}

/** Classificação do IMC adequada à idade. */
export function bmiClass(value, age) {
  if (value == null) return null;
  const a = Number(age);
  if (a && a < 18) {
    return {
      label: 'Classificar pela curva IMC-para-idade (OMS)', tone: 'muted', minor: true,
      note: 'Para menores de 18 anos o IMC deve ser interpretado em percentil/escore-z por sexo e idade (OMS 2007), com acompanhamento de pediatra ou nutricionista. Os pontos de corte de adultos não se aplicam.',
    };
  }
  if (a >= 60) {
    if (value < 22) return { label: 'Baixo peso', tone: 'amber', ref: 'Lipschitz (idosos)' };
    if (value <= 27) return { label: 'Eutrofia (adequado)', tone: 'green', ref: 'Lipschitz (idosos)' };
    return { label: 'Sobrepeso', tone: 'amber', ref: 'Lipschitz (idosos)' };
  }
  const ref = 'OMS (adultos)';
  if (value < 16) return { label: 'Magreza grau III', tone: 'red', ref };
  if (value < 17) return { label: 'Magreza grau II', tone: 'red', ref };
  if (value < 18.5) return { label: 'Magreza grau I', tone: 'amber', ref };
  if (value < 25) return { label: 'Peso normal', tone: 'green', ref };
  if (value < 30) return { label: 'Sobrepeso', tone: 'amber', ref };
  if (value < 35) return { label: 'Obesidade grau I', tone: 'red', ref };
  if (value < 40) return { label: 'Obesidade grau II', tone: 'red', ref };
  return { label: 'Obesidade grau III', tone: 'red', ref };
}

/** Faltam dados para os cálculos? Retorna lista de campos ausentes. */
export function missingFor(p, fields = ['age', 'sex', 'weight', 'height']) {
  const names = { age: 'idade', sex: 'sexo', weight: 'peso', height: 'altura' };
  return fields.filter((k) => !p[k]).map((k) => names[k]);
}

/** Taxa metabólica basal (kcal/dia). */
export function bmr(p) {
  const age = Number(p.age); const w = Number(p.weight); const h = Number(p.height);
  if (!age || !w || !h || !p.sex) return null;
  if (age >= 18) {
    return { value: 10 * w + 6.25 * h - 5 * age + (p.sex === 'm' ? 5 : -161), method: 'Mifflin-St Jeor' };
  }
  if (age >= 10) {
    return { value: p.sex === 'm' ? 17.686 * w + 658.2 : 13.384 * w + 692.6, method: 'Schofield (10–17 anos)' };
  }
  return null;
}

export function tdee(p, activity) {
  const b = bmr(p);
  const a = ACTIVITY[activity] || ACTIVITY.moderado;
  return b ? { bmr: b.value, value: b.value * a.f, factor: a.f, method: b.method } : null;
}

/** Sugere nível de atividade a partir da frequência real de treinos registrados. */
export function activityFromFrequency(perWeek) {
  if (perWeek == null) return null;
  if (perWeek < 0.5) return 'sedentario';
  if (perWeek <= 2.5) return 'leve';
  if (perWeek <= 5) return 'moderado';
  return 'alto';
}

/**
 * Sugestão de metas nutricionais.
 * Menores de 18: nunca gera déficit nem restrição — apenas estimativa de manutenção e recomendação profissional.
 */
export function nutritionPlan(p, objective, activity, trainingPerWeek = 0) {
  const missing = missingFor(p);
  if (missing.length) return { ok: false, missing };
  const age = Number(p.age);
  if (age < 10) return { ok: false, missing: [], blocked: 'Cálculo não disponível para menores de 10 anos. Procure um pediatra ou nutricionista.' };
  const t = tdee(p, activity);
  const w = Number(p.weight);
  const minor = age < 18;
  const notes = []; const warnings = [];
  let kcal = t.value;

  if (minor) {
    warnings.push('Menor de 18 anos: as metas são apenas uma estimativa de manutenção para crescimento e treino. Não são aplicados déficits nem dietas restritivas. Procure um nutricionista ou pediatra.');
    if (objective === 'perda') warnings.push('O objetivo “perda de peso” não gera déficit calórico automático para menores de idade.');
    if (objective === 'ganho') notes.push('Para ganho de peso na adolescência, ajustes devem ser feitos com acompanhamento profissional.');
  } else if (objective === 'perda') {
    kcal = Math.max(t.value * 0.8, t.value - 750);
    notes.push('Déficit moderado (~20%, no máximo 750 kcal) para preservar massa muscular.');
  } else if (objective === 'ganho') {
    kcal = Math.min(t.value * 1.1, t.value + 500);
    notes.push('Superávit moderado (~10%) para limitar ganho de gordura.');
  } else if (objective === 'recomposicao') {
    kcal = t.value * 0.95;
    notes.push('Leve déficit (~5%) com proteína alta e treino de força consistente.');
  } else {
    notes.push('Calorias de manutenção (TDEE).');
  }

  if (!minor) {
    const floor = Math.max(t.bmr, p.sex === 'm' ? 1500 : 1200);
    if (kcal < floor) { kcal = floor; warnings.push('As calorias foram limitadas para não ficarem abaixo da sua TMB.'); }
  }
  kcal = round(kcal, 10);

  // Proteína em g/kg. Com IMC ≥ 30, usa peso de referência (IMC 25) para não superestimar.
  const b = bmi(p.weight, p.height);
  const refW = b >= 30 ? 25 * (Number(p.height) / 100) ** 2 : w;
  if (b >= 30) notes.push(`Proteína calculada sobre peso de referência (${round(refW)} kg), por IMC ≥ 30.`);
  const gkg = minor ? 1.3 : { manutencao: 1.6, perda: 2.0, ganho: 1.8, recomposicao: 2.0 }[objective] || 1.6;
  const prot = round(refW * gkg);
  const fat = round(Math.max((kcal * (minor ? 0.3 : 0.27)) / 9, w * 0.6));
  let carbs = round((kcal - prot * 4 - fat * 9) / 4);
  if (carbs < 100) warnings.push('Carboidratos ficaram baixos; considere aumentar as calorias.');
  carbs = Math.max(0, carbs);
  const fiber = round((kcal / 1000) * 14);
  const water = round(w * 35 + (trainingPerWeek >= 3 ? 500 : 0), 250);
  notes.push(`Proteína ${gkg} g/kg · gordura ${minor ? 30 : 27}% das calorias · fibras 14 g/1000 kcal · água 35 ml/kg${trainingPerWeek >= 3 ? ' + 500 ml (dias de treino)' : ''}.`);

  return {
    ok: true, minor, bmr: round(t.bmr), tdee: round(t.value), method: t.method, factor: t.factor,
    goals: { kcal, p: prot, c: carbs, f: fat, fiber, water },
    notes, warnings,
  };
}
