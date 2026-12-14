// Execução do treino: registro série a série (categoria, carga, reps, RPE, RIR, observação),
// cronômetro de descanso, pular/substituir, progressão dupla explicada e salvamento automático.
import {
  S, save, finishSession, discardSession, lastPerformance, doneSets, progression, sessionVolume,
  setTypes, typeOf, newSet, maxWorkLoad, warmupPct, applyWarmupLoads, quickTip,
} from '../store.js';
import { esc, uid, toast, confirmDialog, fmtDur, kg, num, fmtDate, modal } from '../ui.js';
import { loadLibrary, alternatives, MUSCLES } from '../exercises.js';
import { pickExercise } from './picker.js';

let restTimer = null;
const open = new Set(); // séries com detalhes (RPE/RIR/obs.) abertos
const RPE = ['', 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
const RIR = ['', 0, 1, 2, 3, 4, '5+'];
const FEEDBACK = {
  execucao: ['Execução', ['boa', 'regular', 'ruim']],
  amplitude: ['Amplitude', ['completa', 'parcial']],
  dificuldade: ['Dificuldade', ['fácil', 'adequada', 'difícil', 'muito difícil']],
};

/** Número exibido: séries de trabalho numeradas 1..n; demais pela sigla da categoria. */
function labels(sets) {
  let n = 0;
  return sets.map((s) => { const t = typeOf(s); return t.work ? String(++n) : (t.short || t.name.slice(0, 2).toUpperCase()); });
}

export default async function session(el) {
  const st = S();
  const a = st.active;
  if (!a) { location.hash = '#/treinos'; return; }
  const lib = await loadLibrary();

  const draw = () => {
    el.innerHTML = `
      <div class="page-head">
        <div>
          <div class="label green">Treino em andamento · ${esc(a.planName)}</div>
          <h1 style="margin-top:4px">${esc(a.dayName)} <span class="tag g" style="font-size:14px;vertical-align:middle">${esc(a.dayLabel)}</span></h1>
          <p class="sub"><span id="elapsed">${fmtDur(Date.now() - new Date(a.startedAt))}</span> · volume <b id="vol">${kg(sessionVolume(a))}</b> · <span class="xs">salvo automaticamente</span></p>
        </div>
        <div class="row">
          <button class="btn ghost danger" data-discard><span class="ms">delete</span>Descartar</button>
          <button class="btn primary" data-finish><span class="ms">flag</span>Finalizar</button>
        </div>
      </div>
      <div class="col" style="gap:16px">
        ${a.exercises.map((e, i) => exCard(e, i)).join('') || '<div class="card muted">Nenhum exercício. Adicione abaixo.</div>'}
        <button class="btn" data-addex style="align-self:flex-start"><span class="ms">add</span>Adicionar exercício</button>
        <label class="field card"><span>Observações do treino</span><textarea class="input" data-snotes placeholder="Como foi o treino, energia, sono...">${esc(a.notes)}</textarea></label>
      </div>`;
    bind();
  };

  const tipHtml = (e) => {
    const t = quickTip(e);
    if (!t) return '';
    const ico = { up: ['trending_up', 'green'], hold: ['pause_circle', 'amber'], down: ['trending_down', 'red'], none: ['lightbulb', 'dim'] }[t.kind];
    const verdict = {
      up: `Feito ${t.reps.join(', ')} → <b>aumentar</b> a carga na próxima (~${num(t.next)} kg)`,
      hold: `Feito ${t.reps.join(', ')} → <b>manter</b> ${num(t.w)} kg e buscar mais reps`,
      down: `Feito ${t.reps.join(', ')} → <b>diminuir</b> a carga na próxima (~${num(t.next)} kg)`,
      none: 'Dica de carga',
    }[t.kind];
    return `<span class="ms ${ico[1]}" style="font-size:16px">${ico[0]}</span><div><div>${verdict}</div><div class="dim">${esc(t.rule)}</div></div>`;
  };

  const warmInfo = (e) => {
    if (!e.sets.some((s) => s.type === 'aquecimento' || s.type === 'preparacao')) return '';
    const max = maxWorkLoad(e);
    return max ? `Aquecimento (40–60%) e preparação (70–85%) calculados pela carga máxima de <b>${num(max)} kg</b>. Edite a carga para fixar um valor seu.`
      : 'Informe a carga das séries válidas para calcular o aquecimento e a preparação.';
  };

  const typeSelect = (s) => `<select class="input type-sel" data-k="type" style="border-color:${typeOf(s).color}55;color:${typeOf(s).color}">${setTypes().map((t) => `<option value="${t.id}" ${t.id === (s.type || 'valida') ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;

  const exCard = (e, i) => {
    const x = lib.byId[e.exId];
    const prev = lastPerformance(e.exId, a.startedAt);
    const prevSets = prev ? doneSets(prev.ex) : [];
    const prog = e.planned?.repMax ? progression(e.exId, e.planned.repMin, e.planned.repMax, a.startedAt) : null;
    const dismissKey = `${a.id}:${e.exId}`;
    const lbl = labels(e.sets);
    const icon = { up: 'trending_up', hold: 'pause_circle', down: 'trending_down', ok: 'check_circle' };
    return `
      <div class="card sess-ex ${e.skipped ? 'skipped' : ''}" data-i="${i}">
        <div class="row" style="align-items:flex-start;margin-bottom:12px">
          ${x?.images[0] ? `<img class="thumb" src="${x.images[0]}" alt="" style="cursor:pointer" data-info>` : `<div class="ico"><span class="ms">fitness_center</span></div>`}
          <div class="grow" style="flex:1;min-width:0">
            <h3>${i + 1}. ${esc(e.name)}</h3>
            <div class="xs muted" style="margin-top:3px">${MUSCLES[e.muscle] || ''}${e.planned?.repMax ? ` · Planejado: ${e.planned.sets} válidas × ${e.planned.repMin}–${e.planned.repMax} · descanso ${e.planned.rest}s` : ''}</div>
            ${e.planned?.notes ? `<div class="xs amber" style="margin-top:3px">📝 ${esc(e.planned.notes)}</div>` : ''}
          </div>
          <div class="row" style="gap:2px">
            <button class="btn icon ghost" title="Substituir" data-sub><span class="ms">swap_horiz</span></button>
            <button class="btn icon ghost" title="${e.skipped ? 'Retomar' : 'Pular'}" data-skip><span class="ms">${e.skipped ? 'undo' : 'skip_next'}</span></button>
            <button class="btn icon ghost" title="Remover" data-rmex><span class="ms">close</span></button>
          </div>
        </div>
        ${prog && !e.skipped && !st.dismissed[dismissKey] ? `
          <div class="suggest ${prog.kind === 'up' ? '' : prog.kind === 'down' ? 'warn' : 'ok'}"><span class="ms">${icon[prog.kind]}</span>
            <div style="flex:1"><b>${esc(prog.title)}</b><div style="margin-top:2px">${esc(prog.text)}</div>
              <details class="xs muted" style="margin-top:6px"><summary style="cursor:pointer">Por quê?</summary><ul style="margin:6px 0 0;padding-left:16px">${prog.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details>
              <div class="row wrap" style="margin-top:8px">
                ${prog.suggestedW != null ? `<button class="btn sm" data-accept="${prog.suggestedW}">Usar ${num(prog.suggestedW)} kg nas séries válidas</button>` : ''}
              </div></div>
            <button class="btn icon ghost sm" data-dismiss="${dismissKey}" title="Ignorar"><span class="ms" style="font-size:18px">close</span></button></div>` : ''}
        ${e.skipped ? '<p class="muted small">Exercício pulado.</p>' : `
          <div class="set-row head xs muted"><span>Série</span><span>Tipo</span><span class="prev">Anterior</span><span style="text-align:center">kg</span><span style="text-align:center">Reps</span><span></span><span></span></div>
          ${e.sets.map((s, si) => {
            const key = `${e.id}:${si}`;
            const t = typeOf(s);
            const p = prevSets[si];
            const extra = [s.rpe ? `RPE ${s.rpe}` : '', s.rir !== '' && s.rir != null ? `RIR ${s.rir}` : '', s.notes ? '📝' : ''].filter(Boolean).join(' · ');
            return `
            <div class="set-row ${s.done ? 'done' : ''} ${t.work ? '' : 'nonwork'}" data-si="${si}">
              <span class="n" style="${t.work ? '' : `background:${t.color}22;color:${t.color}`}">${lbl[si]}</span>
              ${typeSelect(s)}
              <span class="prev">${p ? `${num(Number(p.w))}×${p.r}` : '—'}</span>
              <input class="input ${s.auto && !s.done ? 'auto' : ''}" type="number" inputmode="decimal" step="0.5" min="0" max="1000" value="${s.w}" data-k="w" placeholder="kg" ${s.auto ? `title="Calculado: ${Math.round((warmupPct(e, si) || 0) * 100)}% da carga máxima"` : ''}>
              <input class="input" type="number" inputmode="numeric" min="0" max="200" value="${s.r}" data-k="r" placeholder="${e.planned?.repMin && t.work ? `${e.planned.repMin}-${e.planned.repMax}` : 'reps'}">
              <button class="check" data-done title="Marcar como concluída"><span class="ms">check</span></button>
              <button class="btn icon ghost more ${extra ? 'has' : ''}" data-more title="RPE, RIR, observação, excluir"><span class="ms">${open.has(key) ? 'expand_less' : 'tune'}</span></button>
            </div>
            ${extra && !open.has(key) ? `<div class="set-extra-sum xs muted">${esc(extra)}${s.notes ? ` ${esc(s.notes)}` : ''}</div>` : ''}
            ${open.has(key) ? `<div class="set-extra" data-si="${si}">
              <label class="field"><span>RPE</span><select class="input" data-k="rpe">${RPE.map((v) => `<option value="${v}" ${String(s.rpe) === String(v) ? 'selected' : ''}>${v === '' ? '—' : v}</option>`).join('')}</select></label>
              <label class="field"><span>RIR</span><select class="input" data-k="rir">${RIR.map((v) => `<option value="${v}" ${String(s.rir) === String(v) ? 'selected' : ''}>${v === '' ? '—' : v}</option>`).join('')}</select></label>
              <label class="field" style="flex:1;min-width:160px"><span>Observação da série</span><input class="input" data-k="notes" value="${esc(s.notes || '')}" placeholder="ex.: dor no ombro, amplitude curta"></label>
              <button class="btn sm ghost danger" data-delset style="align-self:flex-end"><span class="ms">delete</span>Excluir série</button>
            </div>` : ''}`;
          }).join('')}
          ${warmInfo(e) ? `<p class="xs muted mt" data-warminfo>${warmInfo(e)}</p>` : ''}
          ${e.planned?.repMax ? `<div class="ex-tip xs" data-tip>${tipHtml(e)}</div>` : ''}
          <div class="row wrap mt">
            <button class="btn sm" data-addset="valida"><span class="ms">add</span>Série válida</button>
            <button class="btn sm ghost" data-addset="aquecimento">+ Aquecimento</button>
            <button class="btn sm ghost" data-addset="preparacao">+ Preparação</button>
            <button class="btn sm ghost" data-addset="drop">+ Drop set</button>
          </div>
          <div class="row wrap mt feedback">
            ${Object.entries(FEEDBACK).map(([k, [label, opts]]) => `<label class="row xs muted" style="gap:6px">${label}
              <select class="input" data-fb="${k}" style="width:auto;padding:6px 10px"><option value="">—</option>${opts.map((o) => `<option ${e.feedback?.[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`).join('')}
          </div>
          <input class="input mt" style="padding:8px 12px" placeholder="Observação do exercício (técnica, sensação, ajuste da máquina...)" value="${esc(e.notes)}" data-exnotes>
          ${prev ? `<p class="xs dim mt">Última vez: ${fmtDate(prev.session.startedAt)} (dia ${esc(prev.session.dayLabel)})</p>` : ''}`}
      </div>`;
  };

  // Atualiza sem redesenhar (mantém o foco no campo que está sendo digitado)
  const refreshWarmups = (card, e) => {
    applyWarmupLoads(e).forEach((i) => {
      const inp = card.querySelector(`.set-row[data-si="${i}"] [data-k=w]`);
      if (inp) inp.value = e.sets[i].w;
    });
    const info = card.querySelector('[data-warminfo]');
    if (info) info.innerHTML = warmInfo(e);
  };
  const refreshTip = (card, e) => { const t = card.querySelector('[data-tip]'); if (t) t.innerHTML = tipHtml(e); };

  const updateVol = () => { const v = el.querySelector('#vol'); if (v) v.textContent = kg(sessionVolume(a)); };

  function bind() {
    el.querySelector('[data-finish]').onclick = async () => {
      const total = a.exercises.reduce((n, e) => n + doneSets(e).length, 0);
      if (!total && !(await confirmDialog('Nenhuma série foi marcada como concluída. Finalizar mesmo assim?', 'Finalizar', false))) return;
      stopRest(); open.clear();
      const s = finishSession();
      toast('Treino salvo! 💪');
      location.hash = `#/evolucao/sessao/${s.id}`;
    };
    el.querySelector('[data-discard]').onclick = async () => {
      if (!(await confirmDialog('Descartar este treino? Nada dele será salvo no histórico.', 'Descartar'))) return;
      stopRest(); open.clear(); discardSession(); location.hash = '#/treinos';
    };
    el.querySelector('[data-addex]').onclick = async () => {
      const x = await pickExercise();
      if (!x) return;
      a.exercises.push({ id: uid(), exId: x.id, name: x.name, muscle: x.muscle, planned: null, skipped: false, notes: '', feedback: {}, sets: [newSet('valida'), newSet('valida'), newSet('valida')] });
      save(); draw();
    };
    el.querySelector('[data-snotes]').oninput = (ev) => { a.notes = ev.target.value; save(); };

    el.querySelectorAll('.sess-ex[data-i]').forEach((card) => {
      const e = a.exercises[Number(card.dataset.i)];
      card.querySelector('[data-info]')?.addEventListener('click', () => { location.hash = `#/biblioteca/${encodeURIComponent(e.exId)}`; });
      card.querySelector('[data-skip]').onclick = () => { e.skipped = !e.skipped; save(); draw(); };
      card.querySelector('[data-rmex]').onclick = async () => {
        if (!(await confirmDialog(`Remover ${esc(e.name)} deste treino?`, 'Remover'))) return;
        a.exercises.splice(Number(card.dataset.i), 1); save(); draw();
      };
      card.querySelector('[data-sub]').onclick = async () => {
        const cur = lib.byId[e.exId];
        const x = await pickExercise({ title: `Substituir ${e.name}`, muscle: e.muscle, suggestions: cur ? alternatives(lib, cur) : [] });
        if (!x) return;
        Object.assign(e, { exId: x.id, name: x.name, muscle: x.muscle, notes: (e.notes ? e.notes + ' · ' : '') + `substituiu ${cur?.name ?? ''}` });
        e.sets.forEach((s) => { s.w = ''; s.done = false; });
        save(); draw();
      };
      card.querySelector('[data-accept]')?.addEventListener('click', (ev) => {
        const w = Number(ev.currentTarget.dataset.accept);
        e.sets.forEach((s) => { if (!s.done && typeOf(s).work) s.w = w; });
        st.dismissed[`${a.id}:${e.exId}`] = 'accepted';
        save(); draw(); toast(`Carga das séries válidas ajustada para ${num(w)} kg`);
      });
      card.querySelector('[data-dismiss]')?.addEventListener('click', (ev) => { st.dismissed[ev.currentTarget.dataset.dismiss] = 'ignored'; save(); draw(); });
      card.querySelectorAll('[data-addset]').forEach((b) => b.addEventListener('click', () => {
        const type = b.dataset.addset;
        const ref = [...e.sets].reverse().find((s) => (s.type || 'valida') === (type === 'drop' ? 'valida' : type)) || e.sets.at(-1);
        const w = type === 'drop' && ref?.w ? Math.round(Number(ref.w) * 0.75 * 2) / 2 : ref?.w ?? '';
        open.clear();
        if (type === 'aquecimento' || type === 'preparacao') {
          // aquecimento antes de tudo; preparação logo antes da primeira série válida
          const firstWork = e.sets.findIndex((x) => typeOf(x).work);
          const at = type === 'aquecimento' ? e.sets.filter((x) => x.type === 'aquecimento').length : (firstWork < 0 ? e.sets.length : firstWork);
          e.sets.splice(at, 0, { ...newSet(type, ''), auto: true });
        } else e.sets.push(newSet(type, w));
        applyWarmupLoads(e);
        save(); draw();
      }));
      card.querySelectorAll('[data-fb]').forEach((sel) => sel.addEventListener('change', () => {
        e.feedback ||= {};
        if (sel.value) e.feedback[sel.dataset.fb] = sel.value; else delete e.feedback[sel.dataset.fb];
        save();
      }));
      card.querySelector('[data-exnotes]')?.addEventListener('input', (ev) => { e.notes = ev.target.value; save(); });

      card.querySelectorAll('.set-row[data-si]').forEach((row) => {
        const si = Number(row.dataset.si);
        const s = e.sets[si];
        row.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
          if (inp.dataset.k === 'type') {
            s.type = inp.value;
            if (s.type === 'aquecimento' || s.type === 'preparacao') s.auto = true; else delete s.auto;
            applyWarmupLoads(e); save(); draw(); return;
          }
          if (inp.value !== '' && (Number(inp.value) < 0 || Number(inp.value) > Number(inp.max))) { inp.classList.add('bad'); return; }
          inp.classList.remove('bad');
          s[inp.dataset.k] = inp.value === '' ? '' : Number(inp.value);
          if (inp.dataset.k === 'w') {
            if (s.auto) { s.auto = false; inp.classList.remove('auto'); inp.removeAttribute('title'); }
            if (typeOf(s).work) refreshWarmups(card, e);
          }
          save(); updateVol(); refreshTip(card, e);
        }));
        row.querySelector('[data-more]').onclick = () => {
          const key = `${e.id}:${si}`;
          if (open.has(key)) open.delete(key); else open.add(key);
          draw();
        };
        row.querySelector('[data-done]').onclick = () => {
          if (!s.done && (s.r === '' || s.r === 0)) {
            if (e.planned?.repMin && typeOf(s).work) s.r = e.planned.repMin; else { toast('Informe as repetições'); return; }
          }
          if (s.w === '') s.w = 0;
          s.done = !s.done;
          applyWarmupLoads(e);
          save(); draw();
          if (s.done && s.type !== 'drop') startRest(typeOf(s).work ? (e.planned?.rest || 90) : 45);
        };
      });
      card.querySelectorAll('.set-extra[data-si]').forEach((box) => {
        const si = Number(box.dataset.si);
        const s = e.sets[si];
        box.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
          const k = inp.dataset.k;
          s[k] = k === 'notes' ? inp.value : inp.value === '' ? '' : (inp.value === '5+' ? '5+' : Number(inp.value));
          save();
        }));
        box.querySelector('[data-delset]').onclick = () => {
          if (e.sets.length === 1) { toast('O exercício precisa de pelo menos uma série (ou use Pular)'); return; }
          e.sets.splice(si, 1);
          applyWarmupLoads(e);
          open.clear();
          save(); draw(); updateVol();
        };
      });
    });
  }

  draw();
  const tick = setInterval(() => {
    const x = el.querySelector('#elapsed');
    if (x) x.textContent = fmtDur(Date.now() - new Date(a.startedAt));
  }, 15000);
  return () => clearInterval(tick);
}


function stopRest() {
  if (restTimer) { clearInterval(restTimer.iv); restTimer.node.remove(); restTimer = null; }
}

function startRest(seconds) {
  stopRest();
  const node = document.createElement('div');
  node.className = 'timer';
  document.body.appendChild(node);
  const end = Date.now() + seconds * 1000;
  const render = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    node.innerHTML = `<div><div class="xs muted">Descanso</div><div class="t">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</div></div>
      <div class="col" style="gap:6px"><button class="btn sm" data-p15>+15s</button><button class="btn sm ghost" data-stop>Pular</button></div>`;
    node.querySelector('[data-stop]').onclick = stopRest;
    node.querySelector('[data-p15]').onclick = () => { stopRest(); startRest(left + 15); };
    if (left === 0) {
      try {
        const ctx = new AudioContext(); const o = ctx.createOscillator(); o.frequency.value = 880; o.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35);
      } catch { /* sem áudio */ }
      navigator.vibrate?.(300);
      stopRest();
      toast('Descanso finalizado — próxima série!');
    }
  };
  restTimer = { node, iv: setInterval(render, 1000) };
  render();
}
