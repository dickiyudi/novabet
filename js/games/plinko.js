import * as core from '../core.js';

const ROWS = 8;
const MULT = [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6];

export function mount(root) {
  let raf = null, dropping = false;

  root.innerHTML = `
    <div class="game-head"><div><h1>Plinko</h1><p>Jatuhkan bola dari atas. Semakin ke tepi, pengali makin besar.</p></div></div>
    <div class="game-layout">
      <div class="panel">
        <div class="plinko-canvas-wrap"><canvas id="plinko"></canvas></div>
        <div class="plinko-buckets" id="buckets">
          ${MULT.map((m,i) => `<div class="bucket ${m>=2?'hot':m>=1?'warm':''}" data-i="${i}">${m}×</div>`).join('')}
        </div>
      </div>
      <div class="side-panel"><div class="panel">
        <label class="field"><span>Jumlah taruhan</span>
          <div class="input-row"><input type="number" id="bet" value="1000" min="1" />
          <button class="chip" id="half">½</button><button class="chip" id="dbl">2×</button></div>
        </label>
        <div class="profit">Pengali terpilih: <b id="picked">—</b></div>
        <button class="btn-bet" id="drop" style="margin-top:14px">Jatuhkan bola</button>
      </div></div>
    </div>`;

  const $ = id => root.querySelector('#'+id);
  const canvas = $('plinko');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, pad = 24;

  function size() {
    const wrapW = canvas.parentElement.clientWidth - 20;
    W = Math.min(520, wrapW);
    H = W * 1.05;
    canvas.width = W * devicePixelRatio;
    canvas.height = H * devicePixelRatio;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  }
  size();

  function nodePos(row, col) {
    const usable = W - pad * 2;
    const stepX = usable / (ROWS);
    const x = pad + usable / 2 + (col - row / 2) * stepX;
    const y = pad + (row / ROWS) * (H - pad * 2 - 40);
    return { x, y };
  }

  function drawPegs() {
    ctx.clearRect(0, 0, W, H);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c <= r; c++) {
        const p = nodePos(r, c);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fill();
      }
    }
  }

  async function drop() {
    if (dropping) return;
    const bet = Math.floor(Number($('bet').value) || 0);
    if (bet < 1) return core.toast('Taruhan minimal 1', 'warn');
    if (bet > core.getBalance()) return core.toast('Saldo kurang', 'lose');
    dropping = true; $('drop').disabled = true;
    core.addBalance(-bet);

    const path = [0];
    let col = 0;
    const fs = [];
    for (let r = 0; r < ROWS; r++) fs.push(await core.nextFloat());
    const dirs = fs.map(f => f < 0.5 ? 0 : 1);
    const finalCol = dirs.reduce((a, b) => a + b, 0);
    const nodes = [{ x: nodePos(0, 0).x, y: 0 }];
    for (let r = 0; r < ROWS; r++) {
      col += dirs[r];
      const p = nodePos(r, col);
      nodes.push({ x: p.x, y: p.y });
    }
    const bucketX = nodePos(ROWS - 1, finalCol).x;
    nodes.push({ x: bucketX, y: H - 26 });

    const start = performance.now();
    const dur = 900;

    function frame(now) {
      const t = Math.min(1, Math.max(0, (now - start) / dur));
      const seg = t * (nodes.length - 1);
      const i = Math.min(nodes.length - 2, Math.floor(seg));
      const local = seg - i;
      const a = nodes[i], b = nodes[i + 1] || nodes[nodes.length - 1];
      const x = a.x + (b.x - a.x) * local;
      const y = a.y + (b.y - a.y) * local;
      drawPegs();
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#00e701';
      ctx.shadowColor = '#00e701'; ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
      if (t < 1) raf = requestAnimationFrame(frame);
      else land(finalCol, bet);
    }
    raf = requestAnimationFrame(frame);
  }

  function land(col, bet) {
    const mult = MULT[col];
    const winnings = bet * mult;
    const bucket = root.querySelector(`.bucket[data-i="${col}"]`);
    bucket.classList.add('hit');
    setTimeout(() => bucket.classList.remove('hit'), 350);
    if (mult >= 1) {
      core.addBalance(winnings);
      core.toast(`Mendarat ${mult}× · ${mult >= 1 ? '+' : ''}${core.fmt(winnings - bet)}`, mult > 1 ? 'win' : '');
    } else {
      core.toast(`Mendarat ${mult}× · -${core.fmt(bet - winnings)}`, 'lose');
    }
    $('picked').textContent = mult + '×';
    dropping = false; $('drop').disabled = false;
  }

  $('drop').onclick = drop;
  $('half').onclick = () => { $('bet').value = Math.max(1, Math.floor((Number($('bet').value)||0)/2)); };
  $('dbl').onclick = () => { $('bet').value = Math.floor((Number($('bet').value)||0)*2); };

  drawPegs();
  const onResize = () => { size(); drawPegs(); };
  window.addEventListener('resize', onResize);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
}
