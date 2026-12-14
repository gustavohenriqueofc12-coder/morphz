// Roteador por hash e barra de treino ativo.
import { S, onChange } from './store.js';
import { $, $$, fmtDur } from './ui.js';
import { loadLibrary } from './exercises.js';
import home from './views/home.js';
import workouts from './views/workouts.js';
import session from './views/session.js';
import library from './views/library.js';
import diet from './views/diet.js';
import progress from './views/progress.js';
import profile from './views/profile.js';

const ROUTES = {
  inicio: home, treinos: workouts, sessao: session, biblioteca: library,
  dieta: diet, evolucao: progress, perfil: profile,
};

let cleanup = null;

async function render() {
  const [name, ...rest] = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/');
  const view = ROUTES[name] || home;
  $$('#nav a[data-route]').forEach((a) => {
    const r = a.dataset.route;
    a.classList.toggle('active', r === name || (r === 'treinos' && name === 'sessao'));
  });
  if (typeof cleanup === 'function') cleanup();
  const el = $('#view');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  el.innerHTML = '';
  window.scrollTo(0, 0);
  cleanup = await view(el, rest.map(decodeURIComponent));
  renderActiveBar(name);
}

function renderActiveBar(route) {
  const bar = $('#active-bar');
  const a = S().active;
  if (!a || route === 'sessao') { bar.classList.add('hidden'); return; }
  bar.classList.remove('hidden');
  bar.innerHTML = `<span class="ms">timer</span><span>${a.dayName} · ${fmtDur(Date.now() - new Date(a.startedAt))}</span>
    <a class="btn sm" href="#/sessao">Continuar</a>`;
}

window.addEventListener('hashchange', render);
onChange(() => {
  const name = (location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0];
  renderActiveBar(name);
});
setInterval(() => renderActiveBar((location.hash.replace(/^#\/?/, '') || 'inicio').split('/')[0]), 30000);

loadLibrary();
render();
