const KEY = 'novabet.state.v1';

const defaults = {
  balance: 100000,
  clientSeed: randomHex(8),
  serverSeed: randomHex(32),
  prevServerSeed: '',
  nonce: 0,
  crashHistory: [],
};

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {}
  return { ...defaults };
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

export function randomHex(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function fmt(n) {
  return new Intl.NumberFormat('id-ID').format(Math.round(n));
}

export function getBalance() { return state.balance; }

export function setBalance(n) {
  state.balance = Math.max(0, n);
  save();
  document.getElementById('balance').textContent = fmt(state.balance);
  document.dispatchEvent(new CustomEvent('balance'));
}

export function addBalance(n) { setBalance(state.balance + n); }

export function syncBalance() {
  document.getElementById('balance').textContent = fmt(state.balance);
}

const enc = new TextEncoder();
async function sha256hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function serverHash() {
  return sha256hex(state.serverSeed);
}

export async function nextFloat() {
  state.nonce += 1;
  save();
  const key = await crypto.subtle.importKey('raw', enc.encode(state.serverSeed), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${state.clientSeed}:${state.nonce}`));
  const bytes = new Uint8Array(sig);
  const v = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
  return v / 4294967296;
}

export function getClientSeed() { return state.clientSeed; }
export function setClientSeed(s) { state.clientSeed = s || randomHex(8); save(); }
export function getNonce() { return state.nonce; }

export async function rotateServer() {
  state.prevServerSeed = state.serverSeed;
  state.serverSeed = randomHex(32);
  state.nonce = 0;
  save();
}

export function crashHistory() { return state.crashHistory; }
export function pushCrash(m, win) {
  state.crashHistory.unshift({ m, win });
  state.crashHistory = state.crashHistory.slice(0, 12);
  save();
}

let toastTimer;
export function toast(msg, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast ' + kind; }, 2200);
}

export function openModal(id) { document.getElementById(id).classList.add('open'); }
export function closeModal(id) { document.getElementById(id).classList.remove('open'); }

export { state };
