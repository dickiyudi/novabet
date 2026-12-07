import * as core from '../core.js';

export function mount(root) {
  let playing = false;
  root.innerHTML = `
    <div class="game-head"><div><h1>Limbo</h1><p>Pilih target multiplier. Hasil acak harus mencapai target agar kamu menang.</p></div></div>
    <div class="game-layout">
      <div class="panel"><div class="limbo-stage">
        <div class="multiplier-display" id="display">1.00×</div>
        <div class="multiplier-sub" id="sub">Tentukan target dan tekan Play</div>
      </div></div>
      <div class="side-panel"><div class="panel">
        <label class="field"><span>Jumlah taruhan</span>
          <div class="input-row"><input type="number" id="bet" value="1000" min="1" />
          <button class="chip" id="half">½</button><button class="chip" id="dbl">2×</button></div>
        </label>
        <label class="field"><span>Target multiplier</span><input type="number" id="target" value="2.00" min="1.01" step="0.01" /></label>
        <div class="profit">Profit bila menang: <b id="profit">1.000</b></div>
        <button class="btn-bet" id="play" style="margin-top:14px">Play</button>
      </div></div>
    </div>`;

  const $ = id => root.querySelector('#'+id);
  const profit = () => (Number($('bet').value)||0) * ((Number($('target').value)||1) - 1);
  const render = () => { $('profit').textContent = core.fmt(profit()); };
  $('bet').oninput = render; $('target').oninput = render;
  $('half').onclick = () => { $('bet').value = Math.max(1, Math.floor((Number($('bet').value)||0)/2)); render(); };
  $('dbl').onclick = () => { $('bet').value = Math.floor((Number($('bet').value)||0)*2); render(); };

  $('play').onclick = async () => {
    if (playing) return;
    const bet = Math.floor(Number($('bet').value)||0);
    const target = Number($('target').value);
    if (bet < 1) return core.toast('Taruhan minimal 1', 'warn');
    if (target < 1.01) return core.toast('Target minimal 1.01×', 'warn');
    if (bet > core.getBalance()) return core.toast('Saldo kurang', 'lose');
    playing = true; $('play').disabled = true;
    core.addBalance(-bet);

    const r = await core.nextFloat();
    const result = Math.floor((0.99 / (1 - r)) * 100) / 100;
    const display = $('display');
    display.className = 'multiplier-display';
    const start = performance.now();
    const dur = 600;
    const tick = now => {
      const t = Math.min(1, (now - start) / dur);
      const val = 1 + (result - 1) * t;
      display.textContent = Math.max(1, val).toFixed(2) + '×';
      if (t < 1) requestAnimationFrame(tick);
      else finish();
    };
    requestAnimationFrame(tick);

    function finish() {
      const win = result >= target;
      if (win) {
        const winnings = bet * target;
        core.addBalance(winnings);
        display.classList.add('win');
        $('sub').textContent = `Menang! +${core.fmt(winnings - bet)} (target ${target.toFixed(2)}×)`;
        core.toast('Menang ' + core.fmt(winnings - bet), 'win');
      } else {
        display.classList.add('lose');
        $('sub').textContent = `Crash di ${result.toFixed(2)}× (target ${target.toFixed(2)}×)`;
      }
      playing = false; $('play').disabled = false;
    }
  };

  render();
  return () => {};
}
