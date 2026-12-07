import * as core from './core.js';

const games = [
  { path: '/dice', name: 'Dice', icon: '🎲', desc: 'Tebak under atau over, atur target & menangkan payout.' },
  { path: '/limbo', name: 'Limbo', icon: '🚀', desc: 'Tentukan target multiplier. Naik setinggi apa pun.' },
  { path: '/crash', name: 'Crash', icon: '📈', desc: 'Multiplier naik terus. Cash out sebelum crash!' },
  { path: '/mines', name: 'Mines', icon: '💣', desc: 'Buka kotak aman, hindari bom, cash out kapan saja.' },
  { path: '/plinko', name: 'Plinko', icon: '🟢', desc: 'Jatuhkan bola dan lihat mendarat di pengali mana.' },
];

const loaders = {
  '/dice': () => import('./games/dice.js'),
  '/limbo': () => import('./games/limbo.js'),
  '/crash': () => import('./games/crash.js'),
  '/mines': () => import('./games/mines.js'),
  '/plinko': () => import('./games/plinko.js'),
};

const content = document.getElementById('content');
let cleanup = null;

function setActive(path) {
  document.querySelectorAll('.nav-link').forEach(a => {
    a.classList.toggle('active', a.dataset.route === path);
  });
}

function home() {
  const stats = [
    ['5', 'Game provably fair'],
    ['1%', 'House edge'],
    ['SHA-256', 'Verifikasi adil'],
  ];
  content.innerHTML = `
    <section class="hero">
      <h1>Main. Menang. Buktikan adil.</h1>
      <p>NovaBet adalah casino demo bergaya modern dengan sistem provably fair. Semua hasil bisa kamu verifikasi sendiri lewat hash.</p>
      <a class="btn btn-primary" href="#/dice">Mulai bermain</a>
      <button class="btn btn-secondary" id="heroDeposit">Isi saldo</button>
      <div class="hero-stats">${stats.map(([a,b]) => `<div class="stat"><b>${a}</b><span>${b}</span></div>`).join('')}</div>
    </section>
    <div class="section-title"><h2>Semua game</h2><span class="muted small">Virtual · Provably Fair</span></div>
    <div class="game-grid">
      ${games.map(g => `
        <a class="game-card" href="#${g.path}">
          <div class="game-thumb">${g.icon}</div>
          <div class="game-meta"><b>${g.name}</b><span class="tag">Main</span></div>
        </a>`).join('')}
    </div>`;
  document.getElementById('heroDeposit').onclick = () => core.openModal('depositModal');
}

async function route() {
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  const path = (location.hash.replace('#', '') || '/');
  setActive(path);
  content.innerHTML = '<p class="muted">Memuat…</p>';
  if (path === '/') return home();
  const loader = loaders[path];
  if (!loader) { content.innerHTML = '<h1>404</h1><p class="muted">Halaman tidak ada.</p>'; return; }
  try {
    const mod = await loader();
    content.innerHTML = '';
    cleanup = mod.mount(content) || null;
  } catch (e) {
    console.error(e);
    content.innerHTML = '<p class="muted">Gagal memuat game.</p>';
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', () => { core.syncBalance(); route(); });

const sidebar = document.getElementById('sidebar');
document.getElementById('menuBtn').onclick = () => sidebar.classList.toggle('open');
document.querySelectorAll('.nav-link').forEach(a => a.addEventListener('click', () => sidebar.classList.remove('open')));

document.getElementById('depositBtn').onclick = () => core.openModal('depositModal');
document.getElementById('depositClose').onclick = () => core.closeModal('depositModal');
document.querySelectorAll('[data-amount]').forEach(b => b.onclick = () => {
  core.addBalance(Number(b.dataset.amount));
  core.toast('Saldo ditambah ' + core.fmt(Number(b.dataset.amount)));
  core.closeModal('depositModal');
});
document.getElementById('resetBalance').onclick = () => { core.setBalance(0); core.toast('Saldo direset'); };

const fairOpen = () => { fillFair(); core.openModal('fairModal'); };
document.getElementById('fairBtn').onclick = fairOpen;
document.getElementById('fairBtn2').onclick = fairOpen;
document.getElementById('fairClose').onclick = () => core.closeModal('fairModal');
document.getElementById('clientSeed').value = core.getClientSeed();
document.getElementById('clientSeed').oninput = e => core.setClientSeed(e.target.value);
document.getElementById('randomSeed').onclick = () => {
  core.setClientSeed(core.randomHex(8));
  document.getElementById('clientSeed').value = core.getClientSeed();
};
document.getElementById('newServer').onclick = async () => {
  await core.rotateServer();
  core.toast('Server seed diganti');
  fillFair();
};
async function fillFair() {
  document.getElementById('serverHash').textContent = await core.serverHash();
  document.getElementById('prevServer').textContent = core.state.prevServerSeed || '—';
}
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => {
  if (e.target === m) m.classList.remove('open');
}));
