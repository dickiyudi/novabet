import * as core from '../core.js';

export function mount(root) {
  let raf = null, running = false, cashed = false, bet = 0, crashAt = 0, cashedAt = 0, startT = 0;

  root.innerHTML = `
    <div class="game-head"><div><h1>Crash</h1><p>Multiplier naik terus. Tekan Cash Out sebelum grafik crash.</p></div></div>
    <div class="game-layout">
      <div class="panel">
        <div class="crash-history" id="hist"></div>
        <div class="crash-stage">
          <canvas class="crash-graph" id="graph"></canvas>
          <div class="crash-mult" id="mult">1.00×</div>
        </div>
      </div>
      <div class="side-panel"><div class="panel">
        <label class="field"><span>Jumlah taruhan</span>
          <div class="input-row"><input type="number" id="bet" value="1000" min="1" />
          <button class="chip" id="half">½</button><button class="chip" id="dbl">2×</button></div>
        </label>
        <label class="field"><span>Auto cash out (×, opsional)</span><input type="number" id="auto" placeholder="mis. 2.00" min="1.01" step="0.01" /></label>
        <button class="btn-bet" id="betBtn">Bet</button>
        <button class="btn-cash" id="cashBtn" style="margin-top:10px;display:none">Cash Out</button>
      </div></div>
    </div>`;

  const $ = id => root.querySelector('#'+id);
  const canvas = $('graph');
  const ctx = canvas.getContext('2d');
  let points = [];

  function sizeCanvas() {
    canvas.width = canvas.clientWidth * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
  }
  sizeCanvas();

  function renderHistory() {
    $('hist').innerHTML = core.crashHistory().map(h =>
      `<span class="crash-pill ${h.win ? 'win' : 'lose'}">${h.m.toFixed(2)}×</span>`).join('');
  }
  renderHistory();

  function draw(mult) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const w = canvas.width, h = canvas.height;
    const maxM = Math.max(2, mult);
    const n = points.length;
    ctx.lineWidth = 3 * devicePixelRatio;
    ctx.strokeStyle = cashed ? '#ffd24a' : '#00e701';
    ctx.beginPath();
    points.forEach((m, i) => {
      const x = (i / Math.max(1, n - 1)) * w * 0.92 + w * 0.04;
      const y = h - ((m - 1) / (maxM - 1)) * h * 0.82 - h * 0.06;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, cashed ? 'rgba(255,210,74,.25)' : 'rgba(0,231,1,.25)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    if (points.length > 1) {
      ctx.lineTo(w * 0.96, h); ctx.lineTo(w * 0.04, h); ctx.closePath();
      ctx.fillStyle = grad; ctx.fill();
    }
  }

  function multAt(elapsed) {
    return 1 + Math.pow(elapsed / 1000, 1.4) * 0.35;
  }

  function finish(crash) {
    running = false;
    cancelAnimationFrame(raf);
    const mult = $('mult');
    if (!cashed) {
      mult.classList.add('crashed');
      mult.textContent = 'CRASH ' + crashAt.toFixed(2) + '×';
      core.pushCrash(crashAt, false);
      renderHistory();
      core.toast('Crash di ' + crashAt.toFixed(2) + '×', 'lose');
    }
    $('cashBtn').style.display = 'none';
    const bb = $('betBtn');
    bb.disabled = false; bb.textContent = 'Bet';
  }

  function cashOut() {
    if (!running || cashed) return;
    cashed = true;
    cashedAt = multAt(performance.now() - startT);
    const winnings = bet * cashedAt;
    core.addBalance(winnings);
    core.pushCrash(cashedAt, true);
    renderHistory();
    const mult = $('mult');
    mult.classList.add('win');
    mult.textContent = 'CASH ' + cashedAt.toFixed(2) + '×';
    core.toast('Cash out ' + cashedAt.toFixed(2) + '× +' + core.fmt(winnings - bet), 'win');
    const cb = $('cashBtn');
    cb.style.display = 'none';
  }

  function loop() {
    if (!running) return;
    const elapsed = performance.now() - startT;
    let mult = multAt(elapsed);
    const auto = Number($('auto').value);
    if (auto >= 1.01 && mult >= auto) cashOut();
    if (mult >= crashAt) { mult = crashAt; $('mult').textContent = mult.toFixed(2) + '×'; draw(mult); return finish(true); }
    if (!cashed) {
      const m = $('mult');
      m.className = 'crash-mult';
      m.textContent = mult.toFixed(2) + '×';
      points.push(mult);
      draw(mult);
    }
    raf = requestAnimationFrame(loop);
  }

  $('betBtn').onclick = async () => {
    if (running) return;
    bet = Math.floor(Number($('bet').value) || 0);
    if (bet < 1) return core.toast('Taruhan minimal 1', 'warn');
    if (bet > core.getBalance()) return core.toast('Saldo kurang', 'lose');
    core.addBalance(-bet);

    const r = await core.nextFloat();
    crashAt = Math.max(1.01, Math.floor((0.99 / (1 - r)) * 100) / 100);
    running = true; cashed = false; points = [1];
    startT = performance.now();
    sizeCanvas();
    const m = $('mult'); m.className = 'crash-mult'; m.textContent = '1.00×';
    draw(1);
    const bb = $('betBtn'); bb.disabled = true; bb.textContent = 'Berjalan…';
    $('cashBtn').style.display = 'block';
    raf = requestAnimationFrame(loop);
  };
  $('cashBtn').onclick = cashOut;
  $('half').onclick = () => { $('bet').value = Math.max(1, Math.floor((Number($('bet').value)||0)/2)); };
  $('dbl').onclick = () => { $('bet').value = Math.floor((Number($('bet').value)||0)*2); };

  return () => { running = false; cancelAnimationFrame(raf); };
}
