import { S, nextDay, sortedSessions, sessionVolume, sessionSets, dayTotals, save, goals } from '../store.js';
import { esc, todayKey, fmtDateLong, kg, num, relDay, fmtDur, empty } from '../ui.js';
import { MUSCLES } from '../exercises.js';

const HERO = 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=70';

// Frases motivacionais (uma por dia, a mesma durante o dia todo).
const PHRASES = [
  'Constância vence intensidade. Aparece hoje, mesmo que seja um treino curto.',
  'Cada série registrada é uma prova de que você está evoluindo.',
  'O corpo que você quer é construído nos dias em que dá preguiça.',
  'Não precisa ser perfeito, precisa ser feito.',
  'Uma repetição a mais hoje é progresso amanhã.',
  'Disciplina é lembrar o que você quer quando a vontade some.',
  'Você não chegou até aqui para parar agora.',
  'Treino bom é treino feito. Treino ótimo é treino feito com técnica.',
  'Pequenos ajustes, repetidos toda semana, viram grandes resultados.',
  'O peso de hoje vai ser o aquecimento de daqui a alguns meses.',
  'Descanso também é parte do treino. Durma bem e volte mais forte.',
  'Compare-se só com quem você era na semana passada.',
  'Foco na execução: a carga vem como consequência.',
  'Motivação começa o treino; hábito termina.',
  'Seu único adversário está no espelho, e ele está ficando mais forte.',
  'Dia difícil? Faça o básico bem feito. Já conta.',
  'Evolução não é linear. Continue registrando e confie no processo.',
  'Comer bem é treinar fora da academia.',
  'Quem registra, enxerga. Quem enxerga, ajusta. Quem ajusta, evolui.',
  'Hoje é um ótimo dia para bater um recorde, nem que seja de constância.',
  'A dor do esforço passa; o orgulho de ter ido fica.',
  'Força não é só o que você levanta, é o que você não desiste de fazer.',
  'Mais uma semana na conta. É assim que se transforma.',
  'Água, proteína, sono e treino: o básico feito todo dia é imbatível.',
  'Não espere vontade. Crie o hábito e a vontade aparece.',
  'Você já fez o mais difícil: começou. Agora é manter.',
  'Respeite seu ritmo, mas não negocie com a desculpa.',
  'Cada treino é um voto no tipo de pessoa que você quer ser.',
  'Progresso lento ainda é progresso.',
  'Transforme o “eu deveria” em “eu fiz”.',
];
const phraseOfDay = () => {
  const d = new Date();
  const day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  return PHRASES[day % PHRASES.length];
};

export default function home(el) {
  const st = S();
  const p = st.profile;
  const g = goals();
  const hour = new Date().getHours();
  const hello = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const nd = nextDay();
  const today = todayKey();
  const tot = dayTotals(today);
  const water = st.water[today] || 0;
  const sess = sortedSessions();
  const last = sess.slice(-5).reverse();

  // Desempenho: últimos 7 dias × 7 dias anteriores (só com dados registrados).
  const now = Date.now();
  const inRange = (s, a, b) => { const t = new Date(s.startedAt).getTime(); return t > now - b * 864e5 && t <= now - a * 864e5; };
  const w1 = sess.filter((s) => inRange(s, 0, 7));
  const w0 = sess.filter((s) => inRange(s, 7, 14));
  const vol1 = w1.reduce((a, s) => a + sessionVolume(s), 0);
  const vol0 = w0.reduce((a, s) => a + sessionVolume(s), 0);
  const delta = vol0 ? ((vol1 - vol0) / vol0) * 100 : null;

  // Sequência de semanas consecutivas com pelo menos 1 treino.
  const weeksWith = new Set(sess.map((s) => Math.floor((now - new Date(s.startedAt)) / (7 * 864e5))));
  let streak = 0;
  while (weeksWith.has(streak)) streak++;

  const pct = (v, g) => Math.min(100, g ? (v / g) * 100 : 0);
  const nextMuscles = nd ? [...new Set(nd.day.exercises.map((e) => MUSCLES[e.muscle]))].slice(0, 4) : [];

  el.innerHTML = `
    <section class="hero" style="--hero-img:url('${HERO}')">
      <svg class="hero-mark" viewBox="0 0 340 145" aria-hidden="true"><path d="M0 125 L132 0 L208 70 L282 0 L340 0 L208 125 L132 54 L62 125 Z" fill="var(--green)"/><path d="M230 143 L338 38 L338 100 L295 143 Z" fill="var(--green)"/></svg>
      <a href="#/perfil" class="btn icon ghost" style="position:absolute;top:18px;right:18px;z-index:2"><span class="ms">account_circle</span></a>
      <div class="date">${fmtDateLong(new Date())}</div>
      <h1>${hello}${p.name ? `, ${esc(p.name.split(' ')[0])}` : ''} 👊</h1>
      ${sess.length
        ? `<p class="motd">${esc(phraseOfDay())}</p>
           <p class="xs muted" style="margin-top:8px">${sess.length} treino${sess.length > 1 ? 's' : ''} registrado${sess.length > 1 ? 's' : ''}${streak > 1 ? ` · sequência de <b class="green">${streak} semanas</b>` : ''}</p>`
        : '<p class="muted" style="margin-top:6px;max-width:520px">Comece criando sua ficha de treino e registre sua primeira sessão.</p>'}
    </section>

    <div class="grid g3 mt">
      <div class="card span2">
        <div class="card-title"><h3><span class="ms">event_available</span>Treino de hoje</h3>
          ${nd ? `<span class="tag g">${esc(nd.plan.name)}</span>` : ''}</div>
        ${st.active ? `
          <p class="muted">Você tem um treino em andamento: <b style="color:var(--text)">${esc(st.active.dayName)}</b></p>
          <a href="#/sessao" class="btn primary mt"><span class="ms">play_arrow</span>Continuar treino</a>`
        : nd ? `
          <div class="row between wrap">
            <div>
              <h2>Treino ${esc(nd.day.label)} · ${esc(nd.day.name)}</h2>
              <p class="muted small" style="margin-top:4px">${nd.day.exercises.length} exercícios${nextMuscles.length ? ' · ' + nextMuscles.join(', ') : ''}</p>
            </div>
            <button class="btn primary" data-start><span class="ms">play_arrow</span>Iniciar treino</button>
          </div>
          <div class="chips mt">${nd.day.exercises.slice(0, 6).map((e) => `<span class="tag">${esc(e.name)}</span>`).join('')}${nd.day.exercises.length > 6 ? `<span class="tag">+${nd.day.exercises.length - 6}</span>` : ''}</div>`
        : empty('fitness_center', 'Nenhuma ficha criada ainda.', '<a href="#/treinos" class="btn primary mt">Criar ficha</a>')}
      </div>

      <div class="card">
        <div class="card-title"><h3><span class="ms">trending_up</span>Desempenho (7 dias)</h3></div>
        ${sess.length ? `
          <div class="stat">${num(vol1)}<small>kg volume</small></div>
          <p class="small mt ${delta == null ? 'muted' : delta >= 0 ? 'green' : 'red'}">${delta == null ? 'Sem semana anterior para comparar' : `${delta >= 0 ? '▲' : '▼'} ${num(Math.abs(delta))}% vs. 7 dias anteriores`}</p>
          <div class="row mt small muted"><span>${w1.length} treino${w1.length === 1 ? '' : 's'}</span>·<span>${w1.reduce((a, s) => a + sessionSets(s), 0)} séries</span></div>`
        : '<p class="muted small">Sem treinos registrados ainda.</p>'}
      </div>

      <a class="card click" href="#/dieta">
        <div class="card-title"><h3><span class="ms">restaurant</span>Alimentação hoje</h3><span class="ms dim">chevron_right</span></div>
        <div class="row" style="gap:18px">
          <div class="ring" style="--p:${pct(tot.kcal, g.kcal)}"><div><div class="bold" style="font-size:20px">${Math.round(tot.kcal)}</div><div class="xs muted">/ ${g.kcal} kcal</div></div></div>
          <div class="col" style="flex:1;gap:8px">
            ${[['Proteína', tot.p, g.p, ''], ['Carbo', tot.c, g.c, 'amber'], ['Gordura', tot.f, g.f, 'blue']].map(([n, v, gg, c]) => `
              <div><div class="row between xs"><span class="muted">${n}</span><span>${Math.round(v)}/${gg}g</span></div><div class="bar ${c}"><i style="width:${pct(v, gg)}%"></i></div></div>`).join('')}
          </div>
        </div>
      </a>

      <div class="card">
        <div class="card-title"><h3><span class="ms">water_drop</span>Água</h3><span class="small muted">${(water / 1000).toFixed(2).replace('.', ',')} / ${(g.water / 1000).toFixed(1).replace('.', ',')} L</span></div>
        <div class="bar blue"><i style="width:${pct(water, g.water)}%"></i></div>
        <div class="row mt">
          <button class="btn sm" data-water="250">+250 ml</button>
          <button class="btn sm" data-water="500">+500 ml</button>
          <button class="btn sm ghost" data-water="-250">−250</button>
        </div>
      </div>

      <a class="card click brand-card" href="#/perfil/nutricao">
        <div class="card-title"><h3><span class="ms">target</span>Metas e planejamento</h3><span class="ms dim">chevron_right</span></div>
        <p class="muted small">IMC, TMB, gasto diário e metas de calorias, macros, fibras e água calculadas pelos seus dados.</p>
        <svg class="brand-card-mark" viewBox="0 0 340 145" aria-hidden="true"><path d="M0 125 L132 0 L208 70 L282 0 L340 0 L208 125 L132 54 L62 125 Z" fill="var(--green)"/><path d="M230 143 L338 38 L338 100 L295 143 Z" fill="var(--green)"/></svg>
      </a>

      <div class="card span2">
        <div class="card-title"><h3><span class="ms">history</span>Últimas atividades</h3><a href="#/treinos/historico" class="small green">Ver tudo</a></div>
        ${last.length ? `<div class="list">${last.map((s) => `
          <a class="li" href="#/evolucao/sessao/${s.id}">
            <div class="ico"><span class="ms">fitness_center</span></div>
            <div class="grow"><div class="title">${esc(s.dayName)} <span class="tag">${esc(s.dayLabel)}</span></div>
              <div class="xs muted">${relDay(s.startedAt)} · ${fmtDur(new Date(s.endedAt) - new Date(s.startedAt))} · ${sessionSets(s)} séries</div></div>
            <div class="right"><div class="bold">${kg(sessionVolume(s))}</div><div class="xs muted">volume</div></div>
          </a>`).join('')}</div>` : empty('history', 'Nenhuma atividade registrada.')}
      </div>
    </div>`;

  el.querySelector('[data-start]')?.addEventListener('click', async () => {
    const { startSession } = await import('../store.js');
    startSession(nd.plan, nd.day);
    location.hash = '#/sessao';
  });
  el.querySelectorAll('[data-water]').forEach((b) => b.addEventListener('click', () => {
    st.water[today] = Math.max(0, (st.water[today] || 0) + Number(b.dataset.water));
    save();
    home(el);
  }));
}
