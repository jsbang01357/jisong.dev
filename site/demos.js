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
    start(t('같은 두 점, 다른 예측','Two points, two predictions','同じ2点、異なる予測'),
      '<p>'+t('양 끝값은 115와 15입니다. 직선 A의 중간값은 65입니다.','The endpoints are 115 and 15. Line A passes through 65 halfway.','両端は115と15。直線Aの中間値は65です。')+'</p>'+
      `<svg class="plot" viewBox="0 0 360 186" aria-hidden="true">
        <defs><linearGradient id="gap" x2="0" y2="1">
          <stop stop-color="#9d74ec" stop-opacity=".5"/><stop offset="1" stop-color="#9184e5" stop-opacity=".05"/>
        </linearGradient></defs>
        <path d="M20 35H340M20 85H340M20 135H340M100 14V150M180 14V150M260 14V150"
              stroke="currentColor" opacity=".14" fill="none"/>
        <path d="M20 12V150H340" fill="none" stroke="currentColor" opacity=".55"/>
        <path data-gap fill="url(#gap)"/>
        <path d="M20 35L340 135" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="5 4"/>
        <g fill="currentColor"><text x="29" y="27">115</text><text x="321" y="121">15</text>
          <text x="20" y="174">${t('상대 시간','Relative time','相対時間')} →</text>
          <text x="174" y="174">½</text>
          <circle cx="20" cy="35" r="4"/><circle cx="340" cy="135" r="4"/>
          <circle cx="180" cy="85" r="3.5"/></g>
        <g data-model opacity="0"><path fill="none" stroke="var(--violet)" stroke-width="3"/>
          <circle fill="var(--violet)" stroke="var(--surface)" stroke-width="1.5" r="5" cx="180"/></g>
        <g data-point opacity="0"><path d="M180 60L188 68L180 76L172 68Z" fill="#ffb546" stroke="#98490c" stroke-width="1.5"/>
          <text x="192" y="62" fill="currentColor">82</text></g>
      </svg>
      <div class="series"><span>A　65</span><span data-b hidden></span>
      <span data-observed hidden>${t('관찰','Observed','観測')}　82</span></div>`+
      button('compare',t('다른 가정 겹치기','Overlay model B','モデルBを重ねる'))+
      '<div hidden><label>'+t('실선 B 중간값','Solid B midpoint','実線Bの中間値')+' <output></output><input type="range" min="25" max="105" value="90"></label>'+
      button('reveal',t('중간 관찰값 공개','Reveal observation','観測値を見る'))+'</div>'+
      '<small>'+t('단위 없는 가상 예시입니다. 임상 자료나 EstroFrame 계산값이 아닙니다.','Unitless illustration. No clinical data or EstroFrame output.','単位のない例。臨床データやEstroFrameの計算結果ではありません。')+'</small>');
    const input=find('input');
    let first;
    function update() {
      const value=input.valueAsNumber,y=150-value;
      find('output').value=value;
      const line='M20 35 Q180 '+(2*y-85)+' 340 135';
      find('[data-model] path').setAttribute('d',line);
      find('[data-gap]').setAttribute('d',line+'Z');
      find('[data-b]').hidden=false;
      find('[data-b]').textContent='B　'+value;
      find('[data-model] circle').setAttribute('cy',y);
      say(first===undefined?t('중간값 차이 ','Midpoint gap ','中間値の差 ')+Math.abs(value-65):
        t('관찰값 82 · 절대 오차','Observed 82 · Absolute error','観測値82 · 絶対誤差')+' A 17 / B '+Math.abs(first-82)+
        t(' · 조정 후 B ',' · Adjusted B ',' · 調整後B ')+Math.abs(value-82)+
        t(' — 이 지점만 비교할 수 있습니다.',' — Evidence at this point only.',' — この点だけの比較です。'));
    }
    input.oninput=update;
    action('compare').onclick=()=>{
      action('compare').hidden=true;input.closest('div').hidden=false;
      find('[data-model]').setAttribute('opacity',1);update();input.focus();
    };
    action('reveal').onclick=()=>{
      find('[data-observed]').hidden=false;
      first=input.valueAsNumber;find('[data-point]').setAttribute('opacity',1);
      action('reveal').disabled=true;update();input.focus();
    };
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
