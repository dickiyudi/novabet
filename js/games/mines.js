import * as core from '../core.js';

export function mount(root) {
  let active = false, bet = 0, mines = 3, revealed = 0, picks = [];
  let bombs = new Set();

  root.innerHTML = `
    <div class="game-head"><div><h1>Mines</h1><p>Buka kotak aman untuk menaikkan multiplier. Hindari bom — cash out kapan saja.</p></div></div>
    <div class="game-layout">
      <div class="panel">
        <div class="mines-grid" id="grid"></div>
        <div class="profit" style="margin-top:16px">Multiplier saat ini: <b id="curMult">1.00×</b></div>
      </div>
      <div class="side-panel"><div class="panel">
        <label class="field"><span>Jumlah taruhan</span>
          <div class="input-row"><input type="number" id="bet" value="1000" min="1" />
          <button class="chip" id="half">½</button><button class="chip" id="dbl">2×</button></div>
        </label>
        <label class="field"><span>Jumlah bom</span>
          <select id="minesSel">${Array.from({length:24},(_,i)=>i+1).map(n=>`<option value="${n}" ${n===3?'selected':''}>${n} bom</option>`).join('')}</select>
        </label>
        <div class="profit">Pembayaran bila cash out: <b id="payout">0</b></div>
        <button class="btn-bet" id="start" style="margin-top:14px">Mulai</button>
        <button class="btn-cash" id="cash" style="margin-top:10px;display:none">Cash Out</button>
      </div></div>
    </div>`;

  const $ = id => root.querySelector('#'+id);
  const grid = $('grid');

  function buildTiles() {
    grid.innerHTML = '';
    for (let i = 0; i < 25; i++) {
      const b = document.createElement('button');
      b.className = 'mine-tile';
      b.dataset.i = i;
      b.disabled = true;
      b.onclick = () => pick(i, b);
      grid.appendChild(b);
    }
  }
  buildTiles();

  function multiplier() {
    let p = 1;
    for (let i = 0; i < revealed; i++) p *= (25 - mines - i) / (25 - i);
    return 0.99 / p;
  }
  function update() {
    $('curMult').textContent = (active ? multiplier() : 1).toFixed(2) + '×';
    $('payout').textContent = core.fmt(active ? bet * multiplier() : 0);
  }

  async function start() {
    bet = Math.floor(Number($('bet').value) || 0);
    mines = Number($('minesSel').value);
    if (bet < 1) return core.toast('Taruhan minimal 1', 'warn');
    if (bet > core.getBalance()) return core.toast('Saldo kurang', 'lose');
    core.addBalance(-bet);

    revealed = 0; picks = []; active = true;
    bombs = new Set();
    while (bombs.size < mines) bombs.add(Math.floor((await core.nextFloat()) * 25));
    grid.querySelectorAll('.mine-tile').forEach(t => {
      t.className = 'mine-tile'; t.textContent = ''; t.disabled = false;
    });
    $('start').disabled = true; $('start').style.display = 'none';
    $('cash').style.display = 'block';
    $('cash').disabled = true;
    update();
  }

  function pick(i, el) {
    if (!active || picks.includes(i)) return;
    picks.push(i);
    el.disabled = true;
    if (bombs.has(i)) {
      el.classList.add('bomb'); el.textContent = '💣';
      active = false;
      grid.querySelectorAll('.mine-tile').forEach((t, idx) => {
        t.disabled = true;
        if (bombs.has(idx) && idx !== i) { t.classList.add('hidden-peek'); t.textContent = '💣'; }
      });
      $('cash').style.display = 'none';
      $('start').disabled = false; $('start').style.display = 'block'; $('start').textContent = 'Main lagi';
      core.toast('Kena bom! Kalah ' + core.fmt(bet), 'lose');
      update();
      return;
    }
    el.classList.add('revealed'); el.textContent = '💎';
    revealed++;
    update();
    $('cash').disabled = revealed === 0;
    if (revealed === 25 - mines) cashOut();
  }

  function cashOut() {
    if (!active || revealed === 0) return;
    const mult = multiplier();
    const winnings = bet * mult;
    core.addBalance(winnings);
    active = false;
    grid.querySelectorAll('.mine-tile').forEach((t, idx) => {
      t.disabled = true;
      if (bombs.has(idx)) { t.classList.add('hidden-peek'); t.textContent = '💣'; }
    });
    $('cash').style.display = 'none';
    $('start').disabled = false; $('start').style.display = 'block'; $('start').textContent = 'Main lagi';
    core.toast('Cash out ' + mult.toFixed(2) + '× +' + core.fmt(winnings - bet), 'win');
    update();
  }

  $('start').onclick = start;
  $('cash').onclick = cashOut;
  $('half').onclick = () => { $('bet').value = Math.max(1, Math.floor((Number($('bet').value)||0)/2)); };
  $('dbl').onclick = () => { $('bet').value = Math.floor((Number($('bet').value)||0)*2); };

  update();
  return () => {};
}
