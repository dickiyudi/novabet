import * as core from '../core.js';

const EDGE = 0.99;

export function mount(root) {
  let mode = 'under';
  let target = 50;
  let rolling = false;

  root.innerHTML = `
    <div class="game-head">
      <div><h1>Dice</h1><p>Tebak apakah angka hasil akan berada di bawah atau di atas target. Pembayaran menyesuaikan peluang.</p></div>
    </div>
    <div class="game-layout">
      <div class="panel">
        <div class="dice-stage">
          <div class="dice-range"><span class="under" id="underVal">0.00</span><span class="over" id="overVal">100.00</span></div>
          <div class="dice-slider-wrap">
            <div class="dice-track"><div class="dice-fill" id="fill"></div></div>
            <input type="range" min="2" max="98" step="1" value="50" class="dice-slider" id="slider" />
          </div>
          <div class="dice-result" id="result"><span class="muted">Atur target lalu tekan Roll</span></div>
          <div class="roll-summary"><span>Nonce: <b id="nonce">1</b></span><span>House edge: <b>1%</b></span></div>
        </div>
      </div>
      <div class="side-panel">
        <div class="panel">
          <label class="field"><span>Jumlah taruhan</span>
            <div class="input-row">
              <input type="number" id="bet" value="1000" min="1" />
              <button class="chip" id="half">½</button>
              <button class="chip" id="dbl">2×</button>
            </div>
          </label>
          <label class="field"><span>Mode</span>
            <button class="btn btn-secondary" id="modeBtn">Under</button>
          </label>
          <div class="profit">Profit bila menang: <b id="profit">0</b></div>
          <button class="btn-bet" id="roll" style="margin-top:14px">Roll</button>
        </div>
      </div>
    </div>`;

  const $ = id => root.querySelector('#'+id);
  const slider = $('slider');

  function multiplier() {
    const chance = mode === 'under' ? target : 100 - target;
    return EDGE / (chance / 100);
  }
  function profit() {
    const bet = Number($('bet').value) || 0;
    return bet * (multiplier() - 1);
  }
  function render() {
    $('fill').style.width = target + '%';
    $('underVal').textContent = mode === 'under' ? target.toFixed(2) : target.toFixed(2);
    $('overVal').textContent = '100.00';
    $('modeBtn').textContent = mode === 'under' ? 'Under' : 'Over';
    $('profit').textContent = core.fmt(profit());
    $('nonce').textContent = core.getNonce() + 1;
  }

  slider.oninput = () => { target = Number(slider.value); render(); };
  $('modeBtn').onclick = () => { mode = mode === 'under' ? 'over' : 'under'; render(); };
  $('half').onclick = () => { $('bet').value = Math.max(1, Math.floor((Number($('bet').value)||0)/2)); render(); };
  $('dbl').onclick = () => { $('bet').value = Math.floor((Number($('bet').value)||0)*2); render(); };
  $('bet').oninput = render;

  $('roll').onclick = async () => {
    if (rolling) return;
    const bet = Math.floor(Number($('bet').value) || 0);
    if (bet < 1) return core.toast('Taruhan minimal 1', 'warn');
    if (bet > core.getBalance()) return core.toast('Saldo kurang', 'lose');
    rolling = true; $('roll').disabled = true;
    core.addBalance(-bet);

    const r = (await core.nextFloat()) * 100;
    const win = mode === 'under' ? r < target : r > target;
    const mult = multiplier();
    const result = $('result');
    if (win) {
      const winnings = bet * mult;
      core.addBalance(winnings);
      result.className = 'dice-result win';
      result.innerHTML = `<span>Menang</span><span class="num">${r.toFixed(2)}</span><span class="muted">+${core.fmt(winnings - bet)}</span>`;
      core.toast('Menang ' + core.fmt(winnings - bet), 'win');
    } else {
      result.className = 'dice-result lose';
      result.innerHTML = `<span>Kalah</span><span class="num">${r.toFixed(2)}</span><span class="muted">-${core.fmt(bet)}</span>`;
    }
    render();
    rolling = false; $('roll').disabled = false;
  };

  render();
  return () => {};
}
