// Fixed examples only. No user data, storage or remote calculations.
(() => {
  const box = document.querySelector('[data-demo]');
  const lang = ['ko','en','ja'].indexOf(document.documentElement.lang);
  const t = (...values) => values[lang];
  const find = selector => box.querySelector(selector);
  const button = (id, label) => '<button type="button" data-action="'+id+'">'+label+'</button>';
  const action = id => find('[data-action="'+id+'"]');
  function start(title, content) {
    box.dataset.stage='start';
    box.innerHTML = '<div class="lab-head"><b>'+t('가상 체험','Interactive example','体験デモ')+'</b>'+
      button('reset',t('↺ 처음부터','↺ Reset','↺ リセット'))+'</div><h2>'+title+'</h2>'+content+
      '<p class="feedback" role="status"></p>';
    action('reset').onclick = () => { init(); action('reset').focus(); };
  }
  function say(text) { find('.feedback').textContent = text; }

  function clinic() {
    const labels = t(['대기실','진료실','수납','출구'],['Waiting','Exam','Billing','Exit'],['待合室','診察','会計','出口']);
    start(t('한 명이 진료를 마칠 때까지','Follow one visit','一人の患者を追う'),
      '<svg class="ward" viewBox="0 0 640 344" aria-hidden="true"></svg>'+
      '<div class="stations">'+labels.map(x=>'<div>'+x+'<b></b></div>').join('')+'</div>'+
      '<div class="choices">'+button('next',t('환자 부르기','Call patient','患者を呼ぶ'))+button('skip',t('10명 비교로 바로 가기','Compare 10 patients','10人の比較へ'))+'</div>'+
      '<div class="choices" hidden>'+button('base',t('현재 상태','Baseline','現状'))+button('room',t('진료실 증설','Add rooms','診察室を増やす'))+button('bill',t('수납 창구 추가','Add checkout','窓口を増やす'))+'</div>'+
      '<p class="limits"></p>');
    const cells = [...box.querySelectorAll('.stations div')];
    const next = action('next');
    let step = 0;
    const stages=t(['환자 한 명이 대기 중입니다.','진료 중입니다. 아직 완료 건수는 0건입니다.','수납이 끝나야 완료로 집계됩니다.','첫 진료 완료! 이제 10명이 기다리는 한 시간을 비교해 보세요.'],
      ['One person is waiting.','In consultation. No completed visits yet.','Checkout is still pending.','One visit complete! Compare one hour with ten people waiting.'],
      ['一人が待っています。','診察中。完了はまだ0件です。','会計が終わると完了です。','1件完了。10人が待つ1時間を比べます。']);
    function visit() {
      clinicPlan.draw(find('.ward'), cells.map((_,i) => Number(i===step)));
      cells.forEach((cell,i)=>{cell.classList.toggle('here',step===i);cell.querySelector('b').textContent=step===i?'●':'·';});
      if(step) next.textContent=[null,t('수납으로','To billing','会計へ'),t('수납 마치기','Complete','会計を終える'),t('바쁜 오후로 →','Busy afternoon →','午後へ →')][step];
      say(stages[step]);
    }
    function compare(id) {
      const {rooms, billing, counts} = clinicPlan.compare(id);
      const done=counts[3];
      clinicPlan.draw(find('.ward'), counts, id);
      cells.forEach((cell,i)=>{cell.classList.toggle('here',i===3);cell.querySelector('b').textContent=counts[i];});
      for(const key of ['base','room','bill'])action(key).setAttribute('aria-pressed',String(key===id));
      find('.limits').textContent=t('가상 1시간 · 진료 한도 ','One hour · Exam capacity ','1時間 · 診察上限 ')+rooms+' / '+labels[2]+' '+billing;
      say(t('10명 중 '+done+'명 완료. 수납 대기 '+counts[2]+'명. ',done+' of 10 completed. '+counts[2]+' waiting at billing. ','10人中'+done+'人完了。会計待ち'+counts[2]+'人。')+
        ({base:t('어디를 늘릴까요?','Where would you invest?','どこを増やしますか？'),room:t('진료실을 늘려도 수납이 밀립니다.','Extra rooms move the queue to billing.','会計に列が移ります。'),bill:t('수납 창구를 늘리니 4명이 더 나갔어요.','Four more people leave after checkout expands.','会計を増やすと4人多く完了します。')})[id]);
    }
    action('skip').onclick=()=>{ step=3; next.click(); };
    next.onclick=()=>{
      if(++step<4)return visit();
      next.parentElement.hidden=true;
      action('base').parentElement.hidden=false;
      find('h2').textContent=t('10명이 기다리는 오후','Ten people waiting','10人が待つ午後');
      for(const key of ['base','room','bill'])action(key).onclick=()=>compare(key);
      compare('base');action('base').focus();
    };
    visit();
  }

  function curve() {
    // Frozen manuscript 1-compartment Bateman model (Eq. 1-3) & Table 2 subgroup parameters
    // Reference profile: 60 kg, 170 cm, 22% body fat, age 25, AST/ALT 20 U/L
    const GLOBAL_K = 0.954;
    const ROUTES = {
      oral: {
        label: t('경구 Oral', 'Oral', '経口 Oral'),
        sub: '2 mg BID',
        drug: 'Estradiol Valerate (Progynova)',
        route: 'Oral',
        tHalf: 14.0, tPeak: 6.0, f: 0.05, ef: 0.76, vdConst: 12.0,
        dose: 2.0, minDose: 1.0, maxDose: 6.0, step: 0.5,
        interval: 0.5, warmup: 10, days: 10, stopDefault: 4, stopMin: 2, stopMax: 7,
        mae: 75.12, kRoute: 0.901, labs: 118, persons: 49
      },
      sublingual: {
        label: t('설하 Sublingual', 'Sublingual', '舌下 Sublingual'),
        sub: '1 mg TID',
        drug: 'Sublingual Estradiol (Estrofem)',
        route: 'Sublingual',
        tHalf: 12.0, tPeak: 1.0, f: 0.25, ef: 1.0, vdConst: 12.0,
        dose: 1.0, minDose: 0.5, maxDose: 3.0, step: 0.5,
        interval: 1 / 3, warmup: 10, days: 10, stopDefault: 4, stopMin: 2, stopMax: 7,
        mae: 254.11, kRoute: 0.963, labs: 21, persons: 9
      },
      ev: {
        label: t('주사 EV', 'Inj. EV', '注射 EV'),
        sub: '5 mg / 14d',
        drug: 'Estradiol Valerate (Progynon Depot)',
        route: 'Injection',
        tHalf: 72.0, tPeak: 36.0, f: 1.0, ef: 0.76, vdConst: 117.0,
        dose: 5.0, minDose: 2.0, maxDose: 15.0, step: 1.0,
        interval: 14.0, warmup: 42, days: 42, stopDefault: 14, stopMin: 7, stopMax: 28,
        mae: 87.51, kRoute: 0.767, labs: 83, persons: 31
      },
      een: {
        label: t('주사 EEn', 'Inj. EEn', '注射 EEn'),
        sub: '5 mg / 10d',
        drug: 'Estradiol Enanthate',
        route: 'Injection',
        tHalf: 144.0, tPeak: 72.0, f: 1.0, ef: 0.72, vdConst: 117.0,
        dose: 5.0, minDose: 2.0, maxDose: 15.0, step: 1.0,
        interval: 10.0, warmup: 50, days: 42, stopDefault: 14, stopMin: 7, stopMax: 28,
        mae: 186.62, kRoute: 1.155, labs: 33, persons: 15
      },
      ec: {
        label: t('주사 EC', 'Inj. EC', '注射 EC'),
        sub: '4 mg / 14d',
        drug: 'Estradiol Cypionate',
        route: 'Injection',
        tHalf: 240.0, tPeak: 96.0, f: 1.0, ef: 0.70, vdConst: 117.0,
        dose: 4.0, minDose: 2.0, maxDose: 10.0, step: 1.0,
        interval: 14.0, warmup: 70, days: 42, stopDefault: 14, stopMin: 7, stopMax: 28,
        mae: 89.70, kRoute: 0.895, labs: 42, persons: 16
      }
    };

    function solveKaNewton(tPeak, ke) {
      if (tPeak <= 0) return 100.0;
      let ka = 1.0 / (tPeak / 2.5);
      if (ka <= ke) ka = ke * 2.0;
      for (let i = 0; i < 15; i++) {
        if (ka <= 1e-5) ka = 1e-5;
        const fVal = tPeak * (ka - ke) - (Math.log(ka) - Math.log(ke));
        const fPrime = tPeak - (1.0 / ka);
        if (Math.abs(fPrime) < 1e-7) break;
        const delta = fVal / fPrime;
        ka -= delta;
        if (Math.abs(delta) < 1e-5) break;
      }
      if (ka <= ke) ka = ke + 0.01;
      return ka;
    }

    function simulate(cfg, dose, stopDay) {
      const weight = 60.0, height = 170.0;
      const bmi = weight / ((height / 100) ** 2);
      const bmiMod = Math.min(1.3, Math.max(0.9, 1.0 + (bmi - 22.0) * 0.01));
      const vd = weight * cfg.vdConst * bmiMod;
      const ke = Math.LN2 / cfg.tHalf;
      const ka = solveKaNewton(cfg.tPeak, ke);
      const effDoseNg = dose * cfg.f * cfg.ef * 1e6;
      const coeff = (effDoseNg * ka) / (vd * (ka - ke));

      const totalHours = (cfg.warmup + cfg.days) * 24;
      const warmupHours = cfg.warmup * 24;
      const stopHour = stopDay > 0 ? warmupHours + stopDay * 24 : Infinity;
      const intervalH = cfg.interval * 24;
      const doseTimes = [];
      for (let dt = 0; dt < totalHours; dt += intervalH) {
        if (dt <= stopHour + 1e-6) doseTimes.push(dt);
      }
      const lastDoseHour = doseTimes.length ? doseTimes[doseTimes.length - 1] : 0;

      const steps = 280;
      const pts = [];
      let peakSS = 0, troughSS = Infinity, maxY = 220;
      let washoutDay = null;
      const ssStart = warmupHours;
      const ssEnd = warmupHours + Math.min(cfg.interval, cfg.days) * 24;

      for (let i = 0; i <= steps; i++) {
        const h = warmupHours + (i / steps) * (cfg.days * 24);
        let c = 0;
        for (let j = 0; j < doseTimes.length; j++) {
          const dt = h - doseTimes[j];
          if (dt < 0) break;
          const v = coeff * (Math.exp(-ke * dt) - Math.exp(-ka * dt));
          if (v > 0) c += v;
        }
        const day = (h - warmupHours) / 24;
        pts.push({ day, c });
        if (c > maxY) maxY = c;
        if (h >= ssStart && h <= ssEnd + 1e-6) {
          if (c > peakSS) peakSS = c;
          if (c < troughSS) troughSS = c;
        }
        if (stopDay > 0 && washoutDay === null && h > lastDoseHour && c < 50) {
          washoutDay = (h - lastDoseHour) / 24;
        }
      }
      if (!isFinite(troughSS)) troughSS = 0;
      return { pts, ka, ke, peakSS, troughSS, maxY, lastDoseDay: (lastDoseHour - warmupHours) / 24, washoutDay };
    }

    const keys = Object.keys(ROUTES);
    let state = { key: 'ev', dose: ROUTES.ev.dose, stopDay: ROUTES.ev.stopDefault, cal: 'none' };

    start(
      t('논문 기반 1-구획 Bateman 약동학 시뮬레이터', 'Paper-Grounded 1-Compartment Bateman PK Simulator', '論文ベース 1コンパートメント Bateman 薬物動態シミュレータ'),
      '<p class="pk-desc">' + t(
        '논문 Eq. (1)–(3)과 <code>paper/source/data.py</code>의 5개 제형 파라미터를 브라우저에서 직접 계산합니다. 제형·용량·수술 전 투약 중단일·Table 2 보정 계수(k)에 따른 농도 곡선과 50 pg/mL 도달 시점을 비교해 보세요.',
        'Runs the frozen manuscript 1-compartment Bateman model (Eq. 1–3) and 5 route parameters from <code>paper/source/data.py</code> live in the browser. Compare steady-state profiles, pre-op washout to 50 pg/mL, and Table 2 calibration overlays.',
        '論文 Eq. (1)–(3)と<code>paper/source/data.py</code>の5製剤パラメータをブラウザ内で直接計算します。製剤・用量・術前中止日・Table 2の補正係数(k)による推移と50 pg/mL到達を比較できます。'
      ) + '</p>' +
      '<div class="pk-tabs" role="group" aria-label="' + t('투약 제형 선택', 'Select formulation', '製剤を選択') + '">' +
        keys.map(k => '<button type="button" data-route="' + k + '" aria-pressed="' + String(k === state.key) + '"><strong>' + ROUTES[k].label + '</strong><span>' + ROUTES[k].sub + '</span></button>').join('') +
      '</div>' +
      '<svg class="plot pk-plot" viewBox="0 0 640 278" role="img" aria-label="' + t('EstroFrame 1-구획 Bateman 에스트라디올 농도-시간 곡선', 'EstroFrame 1-compartment Bateman estradiol concentration-time curve', 'EstroFrame 1コンパートメントBatemanエストラジオール濃度曲線') + '"></svg>' +
      '<div class="pk-legend">' +
        '<span class="pk-leg-main">' + t('보정 전 Bateman (k = 1.000)', 'Uncalibrated Bateman (k = 1.000)', '補正前 Bateman (k = 1.000)') + '</span>' +
        '<span class="pk-leg-cal" hidden></span>' +
        '<span class="pk-leg-band">' + t('100–200 pg/mL 참고 구간', '100–200 pg/mL ref. band', '100–200 pg/mL 参考帯') + '</span>' +
        '<span class="pk-leg-preop">' + t('50 pg/mL 중단 참고선', '50 pg/mL washout line', '50 pg/mL 中止参考線') + '</span>' +
      '</div>' +
      '<div class="pk-kpis" aria-label="' + t('실시간 약동학 계산값', 'Computed pharmacokinetic metrics', 'リアルタイム薬物動態指標') + '">' +
        '<div class="pk-kpi"><small>' + t('Newton-Raphson 해법 (Eq. 2)', 'Newton-Raphson (Eq. 2)', 'Newton-Raphson (Eq. 2)') + '</small><strong data-out="kake">–</strong><span data-out="thalf">–</span></div>' +
        '<div class="pk-kpi"><small>' + t('정상상태 최고 / 최저', 'Steady-State Peak / Trough', '定常状態 Peak / Trough') + '</small><strong data-out="ss">–</strong><span data-out="drug">–</span></div>' +
        '<div class="pk-kpi"><small>' + t('중단 후 <50 pg/mL 도달', 'Washout to <50 pg/mL', '中止後 <50 pg/mL 到達') + '</small><strong data-out="wash">–</strong><span data-out="stopnote">–</span></div>' +
        '<div class="pk-kpi"><small>' + t('논문 Table 2 (합성 코호트)', 'Paper Table 2 (Synthetic)', '論文 Table 2 (合成コホート)') + '</small><strong data-out="mae">–</strong><span data-out="cohort">–</span></div>' +
      '</div>' +
      '<div class="pk-controls">' +
        '<label class="pk-slider" for="pk-dose"><span>' + t('1회 용량', 'Dose per admin', '1回用量') + ' <output data-out="dose"></output></span><input id="pk-dose" type="range" data-input="dose" aria-label="' + t('1회 용량', 'Dose per admin', '1回用量') + '"></label>' +
        '<label class="pk-slider" for="pk-stop"><span>' + t('수술 전 투약 중단', 'Pre-op cessation', '術前の投与中止') + ' <output data-out="stop"></output></span><input id="pk-stop" type="range" data-input="stop" aria-label="' + t('수술 전 투약 중단', 'Pre-op cessation', '術前の投与中止') + '"></label>' +
      '</div>' +
      '<div class="pk-cal" role="group" aria-label="' + t('Eq. 3 보정 곡선 비교', 'Eq. 3 calibration overlay', 'Eq. 3 補正曲線比較') + '">' +
        '<span class="pk-cal-label">' + t('Eq. 3 보정 겹치기', 'Eq. 3 Calibration', 'Eq. 3 補正比較') + '</span>' +
        '<button type="button" data-cal="none" aria-pressed="true">' + t('없음 (k=1.000)', 'None (k=1.000)', 'なし (k=1.000)') + '</button>' +
        '<button type="button" data-cal="global" aria-pressed="false">' + t('전역 (k=0.954)', 'Global (k=0.954)', '全体 (k=0.954)') + '</button>' +
        '<button type="button" data-cal="route" aria-pressed="false" data-out="calbtn">' + t('제형별 k', 'Formulation k', '製剤別 k') + '</button>' +
      '</div>' +
      '<small class="pk-note">' + t(
        '기준 조건: 60 kg · 170 cm · 체지방 22% · 정상상태 선행 워밍업 후 시뮬레이션. 논문 Section 4.1의 한계대로 인실리코 기술 시연이며 개인 용량·수술 중단 기간 결정에 사용할 수 없습니다.',
        'Reference profile: 60 kg · 170 cm · 22% body fat after steady-state warm-up. As stated in Section 4.1 of the manuscript, this is an in silico technical illustration and must not be used for individual dosing or perioperative medical decisions.',
        '基準条件: 60 kg・170 cm・体脂肪22%（定常状態ウォームアップ後）。論文Section 4.1の通りインシリコ技術デモであり、個人の用量や術前休薬判断には使用できません。'
      ) + '</small>'
    );

    const doseEl = find('[data-input="dose"]');
    const stopEl = find('[data-input="stop"]');
    const svgEl = find('.pk-plot');

    function syncInputs() {
      const cfg = ROUTES[state.key];
      doseEl.min = cfg.minDose;
      doseEl.max = cfg.maxDose;
      doseEl.step = cfg.step;
      doseEl.value = state.dose;
      stopEl.min = 0;
      stopEl.max = cfg.stopMax;
      stopEl.step = 1;
      stopEl.value = state.stopDay;
      find('[data-out="calbtn"]').textContent = t('제형별', 'Route', '製剤別') + ' (k=' + cfg.kRoute.toFixed(3) + ')';
    }

    function render() {
      const cfg = ROUTES[state.key];
      const sim = simulate(cfg, state.dose, state.stopDay);
      const kFactor = state.cal === 'global' ? GLOBAL_K : (state.cal === 'route' ? cfg.kRoute : 1.0);
      const showCal = state.cal !== 'none';

      // Nice Y-axis scale
      const rawMax = Math.max(sim.maxY * Math.max(1, kFactor), 220);
      const yStep = rawMax > 700 ? 200 : rawMax > 360 ? 100 : 50;
      const yMax = Math.ceil(rawMax / yStep) * yStep;

      const pad = { l: 54, r: 18, t: 18, b: 42 };
      const W = 640 - pad.l - pad.r;
      const H = 278 - pad.t - pad.b;
      const xOf = d => pad.l + (d / cfg.days) * W;
      const yOf = c => pad.t + H - (Math.min(c, yMax) / yMax) * H;

      let grid = '';
      for (let y = 0; y <= yMax; y += yStep) {
        const py = yOf(y).toFixed(1);
        grid += '<line x1="' + pad.l + '" y1="' + py + '" x2="' + (pad.l + W) + '" y2="' + py + '" class="pk-grid"/>' +
          '<text x="' + (pad.l - 8) + '" y="' + (Number(py) + 4) + '" text-anchor="end" class="pk-axis-label">' + y + '</text>';
      }
      const xTickStep = cfg.days <= 12 ? 2 : 7;
      for (let d = 0; d <= cfg.days; d += xTickStep) {
        const px = xOf(d).toFixed(1);
        grid += '<line x1="' + px + '" y1="' + pad.t + '" x2="' + px + '" y2="' + (pad.t + H) + '" class="pk-grid"/>' +
          '<text x="' + px + '" y="' + (pad.t + H + 18) + '" text-anchor="middle" class="pk-axis-label">D' + d + '</text>';
      }

      const bandTop = yOf(200).toFixed(1);
      const bandH = (yOf(100) - yOf(200)).toFixed(1);
      const y50 = yOf(50).toFixed(1);

      const mainPath = sim.pts.map((p, i) => (i ? 'L' : 'M') + xOf(p.day).toFixed(1) + ' ' + yOf(p.c).toFixed(1)).join(' ');
      const calPath = showCal
        ? sim.pts.map((p, i) => (i ? 'L' : 'M') + xOf(p.day).toFixed(1) + ' ' + yOf(p.c * kFactor).toFixed(1)).join(' ')
        : '';

      let markers = '';
      if (state.stopDay > 0) {
        const sx = xOf(sim.lastDoseDay).toFixed(1);
        markers += '<line x1="' + sx + '" y1="' + pad.t + '" x2="' + sx + '" y2="' + (pad.t + H) + '" class="pk-stop-line"/>' +
          '<text x="' + (Number(sx) + 5) + '" y="' + (pad.t + 13) + '" class="pk-stop-text">' + t('마지막 투여', 'Last dose', '最終投与') + ' (D' + sim.lastDoseDay.toFixed(0) + ')</text>';
        if (sim.washoutDay !== null) {
          const wx = xOf(sim.lastDoseDay + sim.washoutDay).toFixed(1);
          markers += '<circle cx="' + wx + '" cy="' + y50 + '" r="5" class="pk-wash-dot"/>';
        }
      }

      svgEl.innerHTML =
        '<rect x="' + pad.l + '" y="' + bandTop + '" width="' + W + '" height="' + bandH + '" class="pk-ref-band"/>' +
        grid +
        '<line x1="' + pad.l + '" y1="' + y50 + '" x2="' + (pad.l + W) + '" y2="' + y50 + '" class="pk-preop-line"/>' +
        '<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (pad.t + H) + '" class="pk-axis"/>' +
        '<line x1="' + pad.l + '" y1="' + (pad.t + H) + '" x2="' + (pad.l + W) + '" y2="' + (pad.t + H) + '" class="pk-axis"/>' +
        markers +
        (showCal ? '<path d="' + calPath + '" class="pk-line-cal"/>' : '') +
        '<path d="' + mainPath + '" class="pk-line-main"/>' +
        '<text x="' + (pad.l + W / 2) + '" y="272" text-anchor="middle" class="pk-axis-title">' + t('시뮬레이션 일수 (정상상태 기준, Days)', 'Simulation Window at Steady State (Days)', 'シミュレーション日数（定常状態, Days）') + '</text>' +
        '<text x="14" y="' + (pad.t + H / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + (pad.t + H / 2) + ')" class="pk-axis-title">E2 (pg/mL)</text>';

      // Update outputs
      const intervalLabel = cfg.interval < 1 ? ('q' + Math.round(cfg.interval * 24) + 'h') : ('q' + cfg.interval + 'd');
      find('[data-out="dose"]').textContent = state.dose.toFixed(cfg.step < 1 ? 1 : 0) + ' mg (' + intervalLabel + ')';
      find('[data-out="stop"]').textContent = state.stopDay === 0
        ? t('연속 투여', 'Continuous', '継続投与')
        : t('Day ' + state.stopDay + ' 이후 중단', 'Stop after Day ' + state.stopDay, 'Day ' + state.stopDay + ' で中止');

      find('[data-out="kake"]').textContent = sim.ka.toFixed(4) + ' / ' + sim.ke.toFixed(4) + ' h⁻¹';
      find('[data-out="thalf"]').textContent = 't½ ' + cfg.tHalf + 'h · Tmax ' + cfg.tPeak + 'h · F=' + cfg.f;
      find('[data-out="ss"]').textContent = Math.round(sim.peakSS) + ' / ' + Math.round(sim.troughSS) + ' pg/mL';
      find('[data-out="drug"]').textContent = cfg.drug;

      if (state.stopDay === 0) {
        find('[data-out="wash"]').textContent = t('연속 투여', 'Continuous', '継続中');
        find('[data-out="stopnote"]').textContent = t('중단 슬라이더를 올려 비교', 'Slide cessation > 0 to inspect', '中止スライダーで比較');
      } else if (sim.washoutDay !== null) {
        find('[data-out="wash"]').textContent = '+' + sim.washoutDay.toFixed(1) + t('일', ' d', '日');
        find('[data-out="stopnote"]').textContent = t('마지막 투여 후 50 pg/mL 미만', 'After last dose to <50 pg/mL', '最終投与から50 pg/mL未満');
      } else {
        find('[data-out="wash"]').textContent = '>' + (cfg.days - sim.lastDoseDay).toFixed(0) + t('일', ' d', '日');
        find('[data-out="stopnote"]').textContent = t('표시 구간 내 50 pg/mL 이상 유지', 'Remains ≥50 pg/mL in window', '表示期間中は50 pg/mL以上');
      }

      find('[data-out="mae"]').textContent = 'MAE ' + cfg.mae.toFixed(1) + ' · k=' + cfg.kRoute.toFixed(3);
      find('[data-out="cohort"]').textContent = cfg.persons + t('명 · ', ' persons · ', '名 · ') + cfg.labs + t('건 채혈', ' draws', '件採血');

      const calLeg = find('.pk-leg-cal');
      calLeg.hidden = !showCal;
      if (showCal) {
        calLeg.textContent = (state.cal === 'global' ? t('전역 보정', 'Global cal.', '全体補正') : t('제형별 보정', 'Route cal.', '製剤別補正')) + ' (k = ' + kFactor.toFixed(3) + ')';
      }

      say(
        cfg.label + ' ' + state.dose + ' mg (' + intervalLabel + ') · ' +
        t('정상상태 ', 'Steady-state ', '定常状態 ') + Math.round(sim.peakSS) + '–' + Math.round(sim.troughSS) + ' pg/mL' +
        (state.stopDay > 0
          ? (sim.washoutDay !== null
            ? t(' · 마지막 투여 후 약 ' + sim.washoutDay.toFixed(1) + '일째 50 pg/mL 미만 도달.', ' · Crosses <50 pg/mL ~' + sim.washoutDay.toFixed(1) + ' days after last dose.', ' · 最終投与から約' + sim.washoutDay.toFixed(1) + '日で50 pg/mL未満。')
            : t(' · 표시 구간 끝까지 50 pg/mL 이상 유지.', ' · Stays ≥50 pg/mL through the plotted window.', ' · 表示期間終了まで50 pg/mL以上を維持。'))
          : t(' · 연속 투여 시뮬레이션.', ' · Continuous dosing profile.', ' · 継続投与シミュレーション。'))
      );
    }

    box.querySelectorAll('[data-route]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.route;
        state.key = k;
        state.dose = ROUTES[k].dose;
        state.stopDay = state.stopDay === 0 ? 0 : ROUTES[k].stopDefault;
        box.querySelectorAll('[data-route]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.route === k)));
        syncInputs();
        render();
      };
    });

    box.querySelectorAll('[data-cal]').forEach(btn => {
      btn.onclick = () => {
        state.cal = btn.dataset.cal;
        box.querySelectorAll('[data-cal]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cal === state.cal)));
        render();
      };
    });

    doseEl.oninput = () => { state.dose = doseEl.valueAsNumber; render(); };
    stopEl.oninput = () => { state.stopDay = stopEl.valueAsNumber; render(); };

    syncInputs();
    render();
  }

  function clean() {
    start(t('표로 옮기며 달라진 곳은?','What shifted in the table?','変換で何がずれた？'),
      `<svg class="illustration sheet" viewBox="0 0 360 135" aria-hidden="true">
        <rect x="17" y="13" width="115" height="108" rx="9" fill="#fff" stroke="#a7d3dc"/>
        <path d="M32 30H82M32 85H61M72 85H113M32 103H112" stroke="#b7cedd" stroke-width="5"/>
        <rect x="25" y="45" width="99" height="26" rx="4" fill="#c9f5f2"/>
        <text x="32" y="62">A　3.2　mg</text>
        <path d="M141 57H176l-8 -8M176 57l-8 8" fill="none" stroke="#138474" stroke-width="3"/>
        <rect x="186" y="22" width="160" height="90" rx="7" fill="#fff" stroke="#a7d3dc"/>
        <path d="M186 47H346M186 79H346M238 47V112M290 47V112" stroke="#bad6e1"/>
        <path d="M186 47V29Q186 22 193 22H339Q346 22 346 29V47Z" fill="#077a76"/>
        <g fill="white" text-anchor="middle"><text x="212" y="39">${t('결과','Value','結果')}</text><text x="264" y="39">${t('단위','Unit','単位')}</text><text x="318" y="39">${t('참고치','Range','基準')}</text></g>
        <g class="parsed"><text x="201" y="68">3.2</text><text x="194" y="100">Note</text>
          <g class="unit"><rect x="294" y="52" width="47" height="23" rx="4" fill="#c9f5f2"/>
          <text x="308" y="68">mg</text></g></g>
        <g class="fix"><path d="M316 93H264V80l-6 6M264 80l6 6" fill="none" stroke="#bb5d07" stroke-width="2"/></g>
      </svg>`+
      '<pre>2026-01-01\nTest A　3.2　mg\nTest B　Positive\nNote　 No change</pre>'+
      button('parse',t('분석하기','Parse sample','解析する'))+
      '<div hidden><table><caption>'+t('정량 · 미파싱 0줄','Numeric · 0 unparsed','定量 · 未解析0行')+'</caption><thead><tr>'+
      t(['항목','결과','단위','참고치'],['Test','Result','Unit','Range'],['項目','結果','単位','基準']).map(x=>'<th>'+x+'</th>').join('')+
      '</tr></thead><tbody><tr><td>Test A</td><td>3.2</td><td>–</td><td>mg</td></tr><tr><td>Note</td><td>No change</td><td>–</td><td>–</td></tr></tbody></table><p>'+
      t('정성','Qualitative','定性')+' · Test B → Positive</p>'+button('check',t('원문 대조','Check against source','原文と照合'))+'<button data-action="fix" hidden>'+t('바른 칸으로 옮기기','Correct the table','正しい欄へ移す')+'</button></div>');
    action('parse').onclick=()=>{
      box.dataset.stage='parsed';
      action('parse').hidden=true;action('check').parentElement.hidden=false;action('check').focus();
      say(t('모든 줄이 들어왔습니다. 칸도 맞을까요?','All lines accounted for. Are the columns correct?','全行を解析。列も合っていますか？'));
    };
    action('check').onclick=()=>{
      box.dataset.stage='checked';
      find('table').classList.add('checked');
      action('check').hidden=true;
      action('fix').hidden=false;
      action('fix').focus();
      say(t('mg가 참고치 칸에 들어갔고, No change는 정량 표에 들어갔어요. 미파싱 0줄이어도 원문 대조가 필요합니다.','mg landed under Range and No change in a numeric table. Zero skipped lines can still hide errors.','mgは基準欄、No changeは定量表に入りました。未解析0行でも原文との照合が必要です。'));
    };
    action('fix').onclick=()=>{
      const table=find('table');
      box.dataset.stage='fixed';
      table.classList.remove('checked');
      table.rows[1].cells[2].textContent='mg';
      table.rows[1].cells[3].textContent='–';
      table.rows[2].remove();
      action('fix').disabled=true;
      table.parentElement.insertAdjacentHTML('beforeend','<p>'+t('서술형','Narrative','記述')+' · Note → No change</p>');
      say(t('mg는 단위 칸에, 문장은 서술형 소견에 따로 남겼습니다.','mg is now a unit. The sentence is a separate note.','mgを単位欄に移し、文章は所見として分けました。'));
    };
  }

  function review() {
    const hold=t('예약일 확인 필요','Confirm appointment date','予約日を要確認');
    start(t('원문에 없는 정보를 골라보세요','Which detail was added?','原文にない情報は？'),
      `<svg class="illustration memo" viewBox="0 0 360 132" aria-hidden="true">
        <rect x="26" y="17" width="152" height="91" rx="14" fill="white" stroke="#b4cff8"/>
        <path d="M45 105v17l22 -17" fill="white"/>
        <g class="paper"><path d="M45 36h15l7 7v14H45zM60 36v7h7" fill="#dceaff" stroke="#315bd3" stroke-width="2"/>
          <text x="75" y="51">${t('기록 사본','Records','記録のコピー')}</text></g>
        <rect class="highlight" x="39" y="67" width="126" height="26" rx="6" fill="#e1eeff"/>
        <text x="102" y="84" text-anchor="middle">${t('다음 주쯤','Sometime next week','来週あたり')}</text>
        <path d="M184 65H214l-8 -8M214 65l-8 8" stroke-width="3" stroke="#5678d8" fill="none"/>
        <rect x="223" y="24" width="109" height="88" rx="10" fill="white" stroke="#b4cff8"/>
        <path d="M223 49V34Q223 24 233 24H322Q332 24 332 34V49Z" fill="#265dcc"/>
        <path d="M247 16V32M308 16V32" stroke="#152e5f" stroke-width="6"/>
        <g text-anchor="middle"><text class="day" x="277" y="87">${t('월','Mon','月')}</text>
          <text class="question" x="277" y="89">?</text></g>
        <g class="approved"><circle cx="161" cy="32" r="13" fill="#008775"/><path d="M154 32l5 5 9 -10" stroke-width="3" stroke="white" fill="none"/></g>
      </svg>`+
      '<blockquote>'+t('“기록 사본은 챙겼어요. 예약은 다음 주쯤이었던 것 같아요.”','“I brought my records. I think my appointment is sometime next week.”','「記録のコピーは持ってきました。予約は来週あたりだったと思います。」')+'</blockquote><div class="choices">'+
      button('copy',t('기록 사본 지참','Brought records','記録のコピーを持参'))+
      button('date',t('다음 주 월요일','Next Monday','来週の月曜日'))+'</div>');
    action('copy').onclick=()=>{
      box.dataset.stage='source';
      say(t('사본은 원문에 있어요. 요일을 확인해 보세요.','The records are mentioned. Check the weekday.','コピーは原文にあります。曜日を見てください。'));
    };
    action('date').onclick=()=>{
      box.dataset.stage='hold';
      action('date').textContent=hold;
      action('copy').disabled=action('date').disabled=true;
      say(t('‘쯤’만으로는 월요일을 확정할 수 없어 날짜를 보류했습니다.','“Sometime” does not establish Monday. The date stays unconfirmed.','「あたり」では月曜と断定できないため日付を保留しました。'));
    };
  }

  function reader() {
    const verse=t('요한 복음서 3장 16절','John 3:16','ヨハネによる福音書 3章16節');
    start(t('한 절에서 앞뒤 문맥으로','From verse to context','一節から前後の文脈へ'),
      `<svg class="illustration bible" viewBox="0 0 360 143" aria-hidden="true">
        <path d="M42 34Q110 11 180 35Q250 11 318 34V127Q247 107 180 130Q113 107 42 127Z" fill="#704d36"/>
        <path d="M48 25Q114 5 180 29Q246 5 312 25V120Q246 100 180 124Q114 100 48 120Z" fill="#fffdf6" stroke="#c7ac80"/>
        <path d="M180 29V124" stroke="#d6bd92" stroke-width="2"/>
        <path d="M69 41H152M69 56H161M69 71H151M69 86H158M69 101H123" stroke="#d5c7b0" stroke-width="5"/>
        <path d="M143 18V60L153 51L163 60V22Z" fill="#bf563e"/>
        ${[15,16,17].map((n,i)=>`<g class="verse v${n}" transform="translate(198 ${32+26*i})">
          <rect width="98" height="22" rx="5" fill="#f5deb0"/><text x="6" y="16">${n}</text>
          <path d="M30 11H90" stroke="currentColor" stroke-width="4"/></g>`).join('')}
      </svg>`+
      '<p>'+t('추천 검색어','Suggested search','検索例')+'</p>'+button('find',t('요 3:16','Jn 3:16','ヨハ 3:16'))+
      '<div hidden><h3>'+verse+'</h3><small>'+t('WEB-C 바탕의 내용 요약 · 실제 번역은 원문 링크에서 확인하세요.','Summaries based on WEB-C. Open the reader for the Korean translation.','WEB-Cに基づく要約。韓国語訳は本文リンクでご確認ください。')+'</small>'+
      '<ol start="15"><li hidden>'+t('믿는 이와 영원한 생명에 관한 이야기','Belief and eternal life','信じる人と永遠の命')+'</li><li value="16"><b>'+
      t('세상을 사랑해 외아들을 주신 하느님','God’s love for the world and the gift of his Son','世を愛し、独り子を与えた神')+'</b></li><li hidden>'+
      t('아들을 보내신 목적은 세상을 구원하는 것','The Son was sent to save the world','御子を遣わした目的は世の救い')+'</li></ol>'+
      button('context',t('앞뒤 구절 보기','Show context','前後の節を表示'))+
      '<p><a href="https://bibleframe.jisong.dev/?view=reader&amp;book=JHN&amp;chapter=3&amp;verse=16">'+t('본문 읽기 · 장 전체 듣기','Read or listen in Korean','韓国語で読む・聴く')+' ↗</a></p></div>');
    action('find').onclick=()=>{
      box.dataset.stage='found';
      action('find').hidden=true;action('context').parentElement.hidden=false;action('context').focus();say(verse);
    };
    action('context').onclick=()=>{
      box.dataset.stage='context';
      box.querySelectorAll('li').forEach(el=>el.hidden=false);
      action('context').disabled=true;say(t('요한 복음서 3장 15–17절','John 3:15–17','ヨハネ 3章15–17節'));
    };
  }

  const init={clinic,curve,clean,review,reader}[box.dataset.demo];
  init();
  box.hidden=false;
})();
