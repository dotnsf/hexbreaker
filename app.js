// Hex Breaker 風スロット（ファンメイド・デモ）
// 単画面・古いIGTビデオ風の見た目（CSS）に合わせています。

(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);

  const state = {
    credits: 1000,
    bet: 10,
    freeSpins: 0,
    inLuckyMode: false,
    autoLeft: 0,
    spinning: false,
    grid: [],
    lastWin: 0,
    lastWinsCells: new Set(),
  };

  // 3-4-5-4-3
  const REEL_HEIGHTS = [3, 4, 5, 4, 3];
  const MAX_ROWS = 5;

  // オリジナルSVG（簡易）
  const svg = {
    cat: makeSvg('cat', '黒猫', '#111', '#b84bff'),
    crow: makeSvg('crow', 'カラス', '#111', '#39e3ff'),
    thirteen: makeSvgText('13', '13', '#111', '#ff4775'),
    mirror: makeSvg('mirror', '割れた鏡', '#111', '#9ad9ff'),
    salt: makeSvgText('SALT', '塩', '#111', '#c8c8ff'),
    voodoo: makeSvg('voodoo', '人形', '#111', '#ffcc4d'),
    umbrella: makeSvg('umbrella', '傘', '#111', '#a6a6c8'),
    penny: makeSvgText('¢', 'ペニー', '#111', '#ffcc4d'),
    crack: makeSvgText('CRACK', 'ヒビ', '#111', '#ffcc4d'),
    hex: makeSvgText('HEX', 'HEX', '#111', '#39e3ff'),
    jinx: makeSvgText('JINX', 'JINX', '#111', '#ff4775'),
    horseshoe: makeSvg('horseshoe', '馬蹄', '#111', '#ffcc4d'),
    wild: makeSvgText('WILD', 'WILD', '#111', '#39e3ff'),

    whitecat: makeSvg('whitecat', '白猫', '#f5f7ff', '#ffcc4d'),
    seven: makeSvgText('7', '7', '#f5f7ff', '#39e3ff'),
    clover: makeSvg('clover', '四つ葉', '#f5f7ff', '#57ff9a'),
    ladybug: makeSvg('ladybug', 'てんとう虫', '#f5f7ff', '#ff4775'),
    luck: makeSvgText('LUCK', 'LUCK', '#f5f7ff', '#ffcc4d'),
  };

  const weightsBase = [
    ['cat', 6], ['thirteen', 6], ['crow', 7], ['mirror', 7],
    ['salt', 8], ['voodoo', 8], ['umbrella', 8], ['penny', 9], ['crack', 9],
    ['hex', 5], ['wild', 4], ['jinx', 3], ['horseshoe', 2],
  ];

  const weightsLucky = [
    ['whitecat', 7], ['seven', 7], ['clover', 8], ['ladybug', 8],
    ['luck', 6], ['wild', 4], ['jinx', 3], ['horseshoe', 2],
    ['mirror', 4], ['crow', 4], ['thirteen', 4]
  ];

  // 簡易配当
  const pay = {
    hex:   {3: 15, 4: 150, 5: 2000},
    cat:   {3: 25, 4: 75,  5: 500},
    thirteen:{3:20,4:50,  5: 300},
    crow:  {3: 15, 4: 30,  5: 125},
    mirror:{3: 10, 4: 25,  5: 100},
    salt:  {3: 5,  4: 10,  5: 50},
    voodoo:{3: 5,  4: 10,  5: 50},
    umbrella:{3:5, 4:10,  5: 50},
    penny: {3: 5,  4: 10,  5: 40},
    crack: {3: 5,  4: 10,  5: 40},

    whitecat:{3: 20, 4: 60, 5: 300},
    seven: {3: 15, 4: 45, 5: 200},
    clover:{3: 10, 4: 30, 5: 125},
    ladybug:{3:10, 4:30, 5: 125},
    luck:  {3: 12, 4: 40, 5: 180},
  };

  const el = {
    credits: $('credits'),
    bet: $('bet'),
    fs: $('fs'),
    lastWin: $('lastWin'),
    message: $('message'),
    reels: $('reels'),
    log: $('log'),
    modeBadge: $('modeBadge'),
    spin: $('spin'),
    betDown: $('betDown'),
    betUp: $('betUp'),
    maxBet: $('maxBet'),
    auto10: $('auto10'),
    reset: $('reset'),
    paytable: $('paytable'),
    payDialog: $('payDialog'),
    payBody: $('payBody'),
  };

  const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
  const sleep = (ms)=>new Promise(r=>setTimeout(r,ms));
  const setMessage = (s)=>{ el.message.textContent=s; };

  function log(line){
    const t = new Date();
    const hh = String(t.getHours()).padStart(2,'0');
    const mm = String(t.getMinutes()).padStart(2,'0');
    const ss = String(t.getSeconds()).padStart(2,'0');
    el.log.textContent = `[${hh}:${mm}:${ss}] ${line}
` + el.log.textContent;
  }

  function renderStatus(){
    el.credits.textContent = state.credits;
    el.bet.textContent = state.bet;
    el.fs.textContent = state.freeSpins;
    el.lastWin.textContent = state.lastWin;
    el.modeBadge.textContent = state.inLuckyMode ? 'LUCKY' : 'NORMAL';
  }

  function buildReelsDom(){
    el.reels.innerHTML='';
    for(let r=0;r<5;r++){
      const reel=document.createElement('div');
      reel.className='reel';
      const cells=document.createElement('div');
      cells.className='cells';

      const visible=REEL_HEIGHTS[r];
      const hiddenTop=Math.floor((MAX_ROWS-visible)/2);
      const hiddenBottom=MAX_ROWS-visible-hiddenTop;

      for(let row=0;row<MAX_ROWS;row++){
        const cell=document.createElement('div');
        cell.className='cell';
        const isHidden=(row<hiddenTop)||(row>=MAX_ROWS-hiddenBottom);
        if(isHidden) cell.classList.add('hidden');
        cell.id=`c-${r}-${row}`;
        cells.appendChild(cell);
      }

      reel.appendChild(cells);
      el.reels.appendChild(reel);
    }
  }

  function pickWeighted(list){
    let total=0; for(const [,w] of list) total+=w;
    let x=Math.random()*total;
    for(const [id,w] of list){ x-=w; if(x<=0) return id; }
    return list[list.length-1][0];
  }

  function generateGrid(){
    const w = state.inLuckyMode ? weightsLucky : weightsBase;
    const grid=[];
    for(let r=0;r<5;r++){
      const visible=REEL_HEIGHTS[r];
      const hiddenTop=Math.floor((MAX_ROWS-visible)/2);
      const hiddenBottom=MAX_ROWS-visible-hiddenTop;
      const col=new Array(MAX_ROWS).fill(null);
      for(let row=0;row<MAX_ROWS;row++){
        const isHidden=(row<hiddenTop)||(row>=MAX_ROWS-hiddenBottom);
        col[row]= isHidden ? null : pickWeighted(w);
      }
      grid.push(col);
    }
    return grid;
  }

  function drawGrid(grid){
    state.lastWinsCells.clear();
    for(let r=0;r<5;r++){
      for(let row=0;row<MAX_ROWS;row++){
        const cell=$( `c-${r}-${row}` );
        cell.classList.remove('win');
        const id=grid[r][row];
        cell.innerHTML = id ? (svg[id] || `<span>${id}</span>`) : '';
      }
    }
  }

  function cellCountOnReel(reelIndex, sym){
    let c=0;
    for(let row=0;row<MAX_ROWS;row++){
      const id=state.grid[reelIndex][row];
      if(id===sym || id==='wild') c++;
    }
    return c;
  }

  function markCellsForSymbol(sym, length){
    for(let r=0;r<length;r++){
      for(let row=0;row<MAX_ROWS;row++){
        const id=state.grid[r][row];
        if(id===sym || id==='wild') state.lastWinsCells.add(`c-${r}-${row}`);
      }
    }
  }

  function applyWinHighlights(){
    for(const cid of state.lastWinsCells){
      const cell=$(cid);
      if(cell) cell.classList.add('win');
    }
  }

  function label(id){
    const map={
      cat:'黒猫', crow:'カラス', thirteen:'13', mirror:'割れた鏡', salt:'塩', voodoo:'人形', umbrella:'傘', penny:'ペニー', crack:'ヒビ',
      hex:'HEX', jinx:'JINX', horseshoe:'馬蹄', wild:'WILD',
      whitecat:'白猫', seven:'7', clover:'四つ葉', ladybug:'てんとう虫', luck:'LUCK'
    };
    return map[id]||id;
  }

  function evaluateWins(){
    const grid=state.grid;
    let jinxCount=0, horseshoeCount=0;
    for(let r=0;r<5;r++) for(let row=0;row<MAX_ROWS;row++){
      if(grid[r][row]==='jinx') jinxCount++;
      if(grid[r][row]==='horseshoe') horseshoeCount++;
    }

    let scatterWin=0;
    if(jinxCount>=3){
      const mult = (jinxCount===3)?3:(jinxCount===4)?20:100;
      scatterWin = state.bet * mult;
    }

    let waysWin=0;
    const breakdown=[];
    for(const sym of Object.keys(pay)){
      const c1=cellCountOnReel(0,sym);
      const c2=cellCountOnReel(1,sym);
      const c3=cellCountOnReel(2,sym);
      const c4=cellCountOnReel(3,sym);
      const c5=cellCountOnReel(4,sym);

      if(c1&&c2&&c3&&c4&&c5){
        const ways=c1*c2*c3*c4*c5;
        const win=ways*pay[sym][5]*state.bet;
        waysWin+=win;
        breakdown.push(`${label(sym)} 5R: ways=${ways} × ${pay[sym][5]} × bet(${state.bet}) = ${win}`);
        markCellsForSymbol(sym,5);
        continue;
      }
      if(c1&&c2&&c3&&c4){
        const ways=c1*c2*c3*c4;
        const win=ways*pay[sym][4]*state.bet;
        waysWin+=win;
        breakdown.push(`${label(sym)} 4R: ways=${ways} × ${pay[sym][4]} × bet(${state.bet}) = ${win}`);
        markCellsForSymbol(sym,4);
        continue;
      }
      if(c1&&c2&&c3){
        const ways=c1*c2*c3;
        const win=ways*pay[sym][3]*state.bet;
        waysWin+=win;
        breakdown.push(`${label(sym)} 3R: ways=${ways} × ${pay[sym][3]} × bet(${state.bet}) = ${win}`);
        markCellsForSymbol(sym,3);
      }
    }

    const fsAward = (horseshoeCount>=5) ? 10 : 0;
    const totalWin = scatterWin + waysWin;

    return { totalWin, scatterWin, waysWin, jinxCount, horseshoeCount, fsAward, breakdown };
  }

  function renderPayTable(){
    const rows=[
      ['HEX', pay.hex],
      ['黒猫', pay.cat],
      ['13', pay.thirteen],
      ['カラス', pay.crow],
      ['割れた鏡', pay.mirror],
      ['白猫', pay.whitecat],
      ['7', pay.seven],
      ['四つ葉', pay.clover],
      ['てんとう虫', pay.ladybug],
      ['LUCK', pay.luck],
    ];
    let html=`<table class="table"><thead><tr><th>SYMBOL</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>`;
    for(const [name,obj] of rows){
      html+=`<tr><td>${name}</td><td>${obj[3]}</td><td>${obj[4]}</td><td>${obj[5]}</td></tr>`;
    }
    html+=`</tbody></table>`;
    html+=`<div class="note">`+
      `・JINX（Scatter）は画面内に3/4/5個で「ベット×3/20/100」を加算（位置不問）。<br>`+
      `・馬蹄が5個以上でフリースピン10回（当デモは簡易ロジック）。<br>`+
      `・WAYSは簡易計算で、実機の内部テーブル/確率とは一致しません。`+
    `</div>`;
    return html;
  }

  async function spinOnce(){
    if(state.spinning) return;
    state.spinning=true;

    const isFree = state.freeSpins>0;
    if(!isFree){
      if(state.credits < state.bet){
        setMessage('クレジット不足です');
        log('クレジット不足でスピンできません');
        state.spinning=false;
        return;
      }
      state.credits -= state.bet;
    } else {
      state.freeSpins -= 1;
    }

    state.inLuckyMode = (state.freeSpins>0);
    renderStatus();

    setMessage(isFree ? 'FREE SPIN…' : 'SPIN…');

    for(let i=0;i<10;i++){
      const g=generateGrid();
      state.grid=g;
      drawGrid(g);
      await sleep(35);
    }

    state.grid=generateGrid();
    drawGrid(state.grid);

    const res=evaluateWins();
    state.lastWin=res.totalWin;
    state.credits += res.totalWin;

    if(res.fsAward){
      state.freeSpins += res.fsAward;
      state.inLuckyMode = true;
    }

    applyWinHighlights();
    renderStatus();

    const parts=[];
    if(res.scatterWin>0) parts.push(`JINX(${res.jinxCount})=${res.scatterWin}`);
    if(res.waysWin>0) parts.push(`WAYS=${res.waysWin}`);
    if(res.fsAward>0) parts.push(`FREE+${res.fsAward}`);

    if(res.totalWin>0){
      setMessage(`WIN ${res.totalWin}  |  ${parts.join('  /  ')}`);
      log(`WIN=${res.totalWin}（${parts.join(' / ')}）`);
      for(const b of res.breakdown.slice(0,6)) log(`  - ${b}`);
      if(res.breakdown.length>6) log(`  …ほか ${res.breakdown.length-6} 件`);
    } else {
      setMessage('NO WIN');
      log(isFree ? 'FREE SPIN: NO WIN' : 'SPIN: NO WIN');
    }

    if(state.freeSpins===0){
      state.inLuckyMode=false;
      renderStatus();
    }

    state.spinning=false;
  }

  function updateButtons(){
    const d=state.spinning;
    el.betDown.disabled=d; el.betUp.disabled=d; el.maxBet.disabled=d;
    el.auto10.disabled=d; el.spin.disabled=d; el.reset.disabled=d;
  }

  // events
  el.betDown.addEventListener('click', ()=>{ state.bet=clamp(state.bet-1,1,100); renderStatus(); });
  el.betUp.addEventListener('click', ()=>{ state.bet=clamp(state.bet+1,1,100); renderStatus(); });
  el.maxBet.addEventListener('click', ()=>{ state.bet=100; renderStatus(); });

  el.spin.addEventListener('click', async ()=>{ updateButtons(); await spinOnce(); updateButtons(); });
  el.auto10.addEventListener('click', async ()=>{
    if(state.spinning) return;
    state.autoLeft=10;
    log('AUTO 10 START');
    updateButtons();
    while(state.autoLeft>0){
      await spinOnce();
      state.autoLeft -= 1;
      await sleep(80);
      if(state.credits < state.bet && state.freeSpins===0) break;
    }
    log('AUTO END');
    updateButtons();
  });

  el.reset.addEventListener('click', ()=>{
    state.credits=1000; state.bet=10; state.freeSpins=0; state.inLuckyMode=false; state.lastWin=0;
    state.grid=generateGrid();
    drawGrid(state.grid);
    renderStatus();
    setMessage('RESET');
    log('RESET');
  });

  el.paytable.addEventListener('click', ()=>{
    el.payBody.innerHTML = renderPayTable();
    el.payDialog.showModal();
  });

  window.addEventListener('keydown', async (e)=>{
    if(e.key===' '||e.key==='Enter'){
      if(document.activeElement && document.activeElement.tagName==='BUTTON') return;
      e.preventDefault();
      updateButtons();
      await spinOnce();
      updateButtons();
    }
  });

  // --- SVG helpers ---
  function makeSvg(kind, title, fg, accent){
    const common = `viewBox="0 0 64 64" class="sym" role="img" aria-label="${title}">`;

    if(kind==='cat'){
      return `<svg ${common}<title>${title}</title>
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="${accent}" stop-opacity=".9"/>
            <stop offset="1" stop-color="#000" stop-opacity=".0"/>
          </linearGradient>
        </defs>
        <path d="M18 22 L14 12 L24 18 L32 12 L40 18 L50 12 L46 22" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M16 28 C16 18 48 18 48 28 V46 C48 55 16 55 16 46 Z" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <circle cx="26" cy="36" r="3" fill="${accent}"/>
        <circle cx="38" cy="36" r="3" fill="${accent}"/>
        <path d="M28 44 Q32 48 36 44" stroke="${accent}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M10 30 C14 28 16 28 20 30" stroke="url(#g1)" stroke-width="3" fill="none"/>
        <path d="M44 30 C48 28 50 28 54 30" stroke="url(#g1)" stroke-width="3" fill="none"/>
      </svg>`;
    }

    if(kind==='whitecat'){
      return `<svg ${common}<title>${title}</title>
        <path d="M18 22 L14 12 L24 18 L32 12 L40 18 L50 12 L46 22" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M16 28 C16 18 48 18 48 28 V46 C48 55 16 55 16 46 Z" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <circle cx="26" cy="36" r="3" fill="#111"/>
        <circle cx="38" cy="36" r="3" fill="#111"/>
        <path d="M28 44 Q32 48 36 44" stroke="#111" stroke-width="2" fill="none" stroke-linecap="round"/>
        <circle cx="32" cy="28" r="18" fill="${accent}" opacity=".12"/>
      </svg>`;
    }

    if(kind==='crow'){
      return `<svg ${common}<title>${title}</title>
        <path d="M14 40 Q24 18 44 24 Q52 26 50 34 Q48 46 34 48 Q22 50 14 40 Z" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M44 26 L58 22 L46 34" fill="${accent}" opacity=".9"/>
        <circle cx="40" cy="30" r="2.6" fill="${accent}"/>
        <path d="M22 44 Q28 40 34 44" stroke="${accent}" stroke-width="2" fill="none"/>
      </svg>`;
    }

    if(kind==='mirror'){
      return `<svg ${common}<title>${title}</title>
        <rect x="18" y="10" width="28" height="40" rx="10" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M22 18 L40 44" stroke="${accent}" stroke-width="2"/>
        <path d="M40 16 L26 34" stroke="${accent}" stroke-width="2"/>
        <path d="M28 14 L34 28" stroke="${accent}" stroke-width="2"/>
        <rect x="26" y="50" width="12" height="6" rx="3" fill="${accent}" opacity=".85"/>
      </svg>`;
    }

    if(kind==='voodoo'){
      return `<svg ${common}<title>${title}</title>
        <path d="M26 12 Q32 6 38 12 Q44 18 38 24 Q32 30 26 24 Q20 18 26 12 Z" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M22 26 Q32 20 42 26 V48 Q32 58 22 48 Z" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <circle cx="30" cy="18" r="2" fill="${accent}"/>
        <circle cx="36" cy="18" r="2" fill="${accent}"/>
        <path d="M28 38 L40 32" stroke="${accent}" stroke-width="2"/>
        <path d="M26 32 L38 40" stroke="${accent}" stroke-width="2"/>
      </svg>`;
    }

    if(kind==='umbrella'){
      return `<svg ${common}<title>${title}</title>
        <path d="M12 30 Q32 10 52 30" fill="${fg}" stroke="${accent}" stroke-width="2"/>
        <path d="M12 30 Q20 38 28 30 Q32 38 36 30 Q44 38 52 30" fill="none" stroke="${accent}" stroke-width="2"/>
        <path d="M32 30 V50" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
        <path d="M32 50 Q32 56 26 56" stroke="${accent}" stroke-width="3" fill="none" stroke-linecap="round"/>
      </svg>`;
    }

    if(kind==='horseshoe'){
      return `<svg ${common}<title>${title}</title>
        <path d="M22 12 Q32 6 42 12 Q50 18 50 30 V40 Q50 54 32 56 Q14 54 14 40 V30 Q14 18 22 12 Z"
              fill="${fg}" stroke="${accent}" stroke-width="3"/>
        <path d="M22 18 Q32 12 42 18 Q46 22 46 30 V40 Q46 48 32 50 Q18 48 18 40 V30 Q18 22 22 18 Z"
              fill="rgba(0,0,0,.35)" stroke="${accent}" stroke-width="2"/>
        <circle cx="20" cy="30" r="2" fill="${accent}"/>
        <circle cx="44" cy="30" r="2" fill="${accent}"/>
        <circle cx="22" cy="44" r="2" fill="${accent}"/>
        <circle cx="42" cy="44" r="2" fill="${accent}"/>
      </svg>`;
    }

    if(kind==='clover'){
      return `<svg ${common}<title>${title}</title>
        <path d="M24 18 C24 10 34 10 34 18 C34 10 44 10 44 18 C44 28 34 28 34 28 C34 36 24 36 24 28 C24 28 14 28 14 18 C14 10 24 10 24 18 Z"
              fill="#0b2" stroke="${accent}" stroke-width="2" opacity=".95"/>
        <path d="M32 28 V54" stroke="#0b2" stroke-width="4" stroke-linecap="round"/>
      </svg>`;
    }

    if(kind==='ladybug'){
      return `<svg ${common}<title>${title}</title>
        <circle cx="32" cy="34" r="18" fill="#d11" stroke="${accent}" stroke-width="2"/>
        <path d="M32 16 V52" stroke="#111" stroke-width="3"/>
        <circle cx="32" cy="20" r="8" fill="#111"/>
        <circle cx="24" cy="32" r="3" fill="#111"/>
        <circle cx="40" cy="32" r="3" fill="#111"/>
        <circle cx="26" cy="42" r="3" fill="#111"/>
        <circle cx="38" cy="42" r="3" fill="#111"/>
      </svg>`;
    }

    return `<svg ${common}<title>${title}</title>
      <rect x="14" y="14" width="36" height="36" rx="12" fill="${fg}" stroke="${accent}" stroke-width="2"/>
      <path d="M22 32 H42" stroke="${accent}" stroke-width="3"/>
    </svg>`;
  }

  function makeSvgText(text, title, fg, accent){
    const common = `viewBox="0 0 64 64" class="sym" role="img" aria-label="${title}"`;
    return `<svg ${common}>
      <title>${title}</title>
      <rect x="10" y="10" width="44" height="44" rx="14" fill="${fg}" stroke="${accent}" stroke-width="2"/>
      <text x="32" y="39" text-anchor="middle" font-size="18" font-family="ui-monospace,monospace" fill="${accent}" font-weight="900" letter-spacing="1">${escapeXml(text)}</text>
      <circle cx="20" cy="20" r="2" fill="${accent}" opacity=".85"/>
      <circle cx="44" cy="44" r="2" fill="${accent}" opacity=".55"/>
    </svg>`;
  }

  function escapeXml(s){
    return String(s).replace(/[<>&"']/g, (c)=>({
      '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'
    }[c]));
  }

  // init
  buildReelsDom();
  state.grid = generateGrid();
  drawGrid(state.grid);
  renderStatus();
  setMessage('SPIN（Space/EnterでもOK）');
  log('BOOT: Hex Breaker style (fan-made)');
})();
