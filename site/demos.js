// Fixed examples only. No user data, storage or remote calculations.
(() => {
  const box = document.querySelector('[data-demo]');
  const lang = ['ko','en','ja'].indexOf(document.documentElement.lang);
  const t = (...values) => values[lang];
  const find = selector => box.querySelector(selector);
  const button = (id, label) => '<button type="button" data-action="'+id+'">'+label+'</button>';
  const action = id => find('[data-action="'+id+'"]');
  function start(title, content) {
    box.innerHTML = '<div class="lab-head"><b>'+t('가상 체험','Interactive example','体験デモ')+'</b>'+
      button('reset',t('↺ 처음부터','↺ Reset','↺ リセット'))+'</div><h2>'+title+'</h2>'+content+
      '<p class="feedback" role="status"></p>';
    action('reset').onclick = () => { init(); action('reset').focus(); };
  }
  function say(text) { find('.feedback').textContent = text; }

  function clinic() {
    const labels = t(['대기실','진료실','수납','출구'],['Waiting','Exam','Billing','Exit'],['待合室','診察','会計','出口']);
    start(t('한 명이 진료를 마칠 때까지','Follow one visit','一人の患者を追う'),
      '<div class="stations">'+labels.map(x=>'<div>'+x+'<b></b></div>').join('')+'</div>'+
      '<div class="choices">'+button('next',t('환자 부르기','Call patient','患者を呼ぶ'))+'</div>'+
      '<div class="choices" hidden>'+button('base',t('현재 상태','Baseline','現状'))+button('room',t('진료실 증설','Add rooms','診察室を増やす'))+button('bill',t('수납 창구 추가','Add checkout','窓口を増やす'))+'</div>'+
      '<p class="limits"></p>');
    const cells = [...box.querySelectorAll('.stations div')];
    const next = action('next');
    let step = 0;
    const stages=t(['환자 한 명이 대기 중입니다.','진료 중입니다. 아직 완료 건수는 0건입니다.','수납이 끝나야 완료로 집계됩니다.','첫 진료 완료! 이제 10명이 기다리는 한 시간을 비교해 보세요.'],
      ['One person is waiting.','In consultation. No completed visits yet.','Checkout is still pending.','One visit complete! Compare one hour with ten people waiting.'],
      ['一人が待っています。','診察中。完了はまだ0件です。','会計が終わると完了です。','1件完了。10人が待つ1時間を比べます。']);
    function visit() {
      cells.forEach((cell,i)=>{cell.classList.toggle('here',step===i);cell.querySelector('b').textContent=step===i?'●':'·';});
      if(step) next.textContent=[null,t('수납으로','To billing','会計へ'),t('수납 마치기','Complete','会計を終える'),t('바쁜 오후로 →','Busy afternoon →','午後へ →')][step];
      say(stages[step]);
    }
    function compare(id) {
      const rooms=id==='room'?12:8, billing=id==='bill'?8:4;
      const seen=Math.min(10,rooms), done=Math.min(seen,billing);
      const counts=[10-seen,0,seen-done,done];
      cells.forEach((cell,i)=>{cell.classList.toggle('here',i===3);cell.querySelector('b').textContent=counts[i];});
      for(const key of ['base','room','bill'])action(key).setAttribute('aria-pressed',String(key===id));
      find('.limits').textContent=t('가상 1시간 · 진료 한도 ','One hour · Exam capacity ','1時間 · 診察上限 ')+rooms+' / '+labels[2]+' '+billing;
      say(t('10명 중 '+done+'명 완료. 수납 대기 '+counts[2]+'명. ',done+' of 10 completed. '+counts[2]+' waiting at billing. ','10人中'+done+'人完了。会計待ち'+counts[2]+'人。')+
        ({base:t('어디를 늘릴까요?','Where would you invest?','どこを増やしますか？'),room:t('진료실을 늘려도 수납이 밀립니다.','Extra rooms move the queue to billing.','会計に列が移ります。'),bill:t('수납 창구를 늘리니 4명이 더 나갔어요.','Four more people leave after checkout expands.','会計を増やすと4人多く完了します。')})[id]);
    }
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
      '<svg viewBox="0 0 360 180" aria-hidden="true"><path d="M20 10V150H340 M20 35L340 135" fill="none" stroke="currentColor" stroke-dasharray="4 4"/><text x="9" y="23">115</text><text x="327" y="122">15</text><text x="15" y="170">'+t('상대 시간','Relative time','相対時間')+' →</text><circle cx="20" cy="35" r="4"/><circle cx="340" cy="135" r="4"/><g data-model opacity="0"><path fill="none" stroke="var(--blue)" stroke-width="3"/><circle r="5" cx="180"/></g><g data-point opacity="0"><path d="M180 60L188 68L180 76L172 68Z" fill="#d97706"/><text x="192" y="62">82</text></g></svg>'+
      button('compare',t('다른 가정 겹치기','Overlay model B','モデルBを重ねる'))+
      '<div hidden><label>'+t('실선 B 중간값','Solid B midpoint','実線Bの中間値')+' <output></output><input type="range" min="25" max="105" value="90"></label>'+
      button('reveal',t('중간 관찰값 공개','Reveal observation','観測値を見る'))+'</div>'+
      '<small>'+t('단위 없는 가상 예시입니다. 임상 자료나 EstroFrame 계산값이 아닙니다.','Unitless illustration. No clinical data or EstroFrame output.','単位のない例。臨床データやEstroFrameの計算結果ではありません。')+'</small>');
    const input=find('input');
    let first;
    function update() {
      const value=input.valueAsNumber,y=150-value;
      find('output').value=value;
      find('[data-model] path').setAttribute('d','M20 35 Q180 '+(2*y-85)+' 340 135');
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
      first=input.valueAsNumber;find('[data-point]').setAttribute('opacity',1);
      action('reveal').disabled=true;update();input.focus();
    };
  }

  function clean() {
    start(t('표로 옮기며 달라진 곳은?','What shifted in the table?','変換で何がずれた？'),
      '<pre>2026-01-01\nTest A　3.2　mg\nTest B　Positive\nNote　 No change</pre>'+
      button('parse',t('분석하기','Parse sample','解析する'))+
      '<div hidden><table><caption>'+t('정량 · 미파싱 0줄','Numeric · 0 unparsed','定量 · 未解析0行')+'</caption><thead><tr>'+
      t(['항목','결과','단위','참고치'],['Test','Result','Unit','Range'],['項目','結果','単位','基準']).map(x=>'<th>'+x+'</th>').join('')+
      '</tr></thead><tbody><tr><td>Test A</td><td>3.2</td><td>–</td><td>mg</td></tr><tr><td>Note</td><td>No change</td><td>–</td><td>–</td></tr></tbody></table><p>'+
      t('정성','Qualitative','定性')+' · Test B → Positive</p>'+button('check',t('원문 대조','Check against source','原文と照合'))+'</div>');
    action('parse').onclick=()=>{
      action('parse').hidden=true;action('check').parentElement.hidden=false;action('check').focus();
      say(t('모든 줄이 들어왔습니다. 칸도 맞을까요?','All lines accounted for. Are the columns correct?','全行を解析。列も合っていますか？'));
    };
    action('check').onclick=()=>{
      find('table').classList.add('checked');
      say(t('mg가 참고치 칸에 들어갔고, No change는 정량 표에 들어갔어요. 미파싱 0줄이어도 원문 대조가 필요합니다.','mg landed under Range and No change in a numeric table. Zero skipped lines can still hide errors.','mgは基準欄、No changeは定量表に入りました。未解析0行でも原文との照合が必要です。'));
    };
  }

  function review() {
    const hold=t('예약일 확인 필요','Confirm appointment date','予約日を要確認');
    start(t('원문에 없는 정보를 골라보세요','Which detail was added?','原文にない情報は？'),
      '<blockquote>'+t('“기록 사본은 챙겼어요. 예약은 다음 주쯤이었던 것 같아요.”','“I brought my records. I think my appointment is sometime next week.”','「記録のコピーは持ってきました。予約は来週あたりだったと思います。」')+'</blockquote><div class="choices">'+
      button('copy',t('기록 사본 지참','Brought records','記録のコピーを持参'))+
      button('date',t('다음 주 월요일','Next Monday','来週の月曜日'))+'</div>');
    action('copy').onclick=()=>say(t('사본은 원문에 있어요. 요일을 확인해 보세요.','The records are mentioned. Check the weekday.','コピーは原文にあります。曜日を見てください。'));
    action('date').onclick=()=>{
      action('date').textContent=hold;
      action('copy').disabled=action('date').disabled=true;
      say(t('‘쯤’만으로는 월요일을 확정할 수 없어 날짜를 보류했습니다.','“Sometime” does not establish Monday. The date stays unconfirmed.','「あたり」では月曜と断定できないため日付を保留しました。'));
    };
  }

  function reader() {
    const verse=t('요한 복음서 3장 16절','John 3:16','ヨハネによる福音書 3章16節');
    start(t('한 절에서 앞뒤 문맥으로','From verse to context','一節から前後の文脈へ'),
      '<p>'+t('추천 검색어','Suggested search','検索例')+'</p>'+button('find',t('요 3:16','Jn 3:16','ヨハ 3:16'))+
      '<div hidden><h3>'+verse+'</h3><small>'+t('WEB-C 바탕의 내용 요약 · 실제 번역은 원문 링크에서 확인하세요.','Summaries based on WEB-C. Open the reader for the Korean translation.','WEB-Cに基づく要約。韓国語訳は本文リンクでご確認ください。')+'</small>'+
      '<ol start="15"><li hidden>'+t('믿는 이와 영원한 생명에 관한 이야기','Belief and eternal life','信じる人と永遠の命')+'</li><li value="16"><b>'+
      t('세상을 사랑해 외아들을 주신 하느님','God’s love for the world and the gift of his Son','世を愛し、独り子を与えた神')+'</b></li><li hidden>'+
      t('아들을 보내신 목적은 세상을 구원하는 것','The Son was sent to save the world','御子を遣わした目的は世の救い')+'</li></ol>'+
      button('context',t('앞뒤 구절 보기','Show context','前後の節を表示'))+
      '<p><a href="https://bibleframe.jisong.dev/?view=reader&amp;book=JHN&amp;chapter=3&amp;verse=16">'+t('본문 읽기 · 장 전체 듣기','Read or listen in Korean','韓国語で読む・聴く')+' ↗</a></p></div>');
    action('find').onclick=()=>{
      action('find').hidden=true;action('context').parentElement.hidden=false;action('context').focus();say(verse);
    };
    action('context').onclick=()=>{
      box.querySelectorAll('li').forEach(el=>el.hidden=false);
      action('context').disabled=true;say(t('요한 복음서 3장 15–17절','John 3:15–17','ヨハネ 3章15–17節'));
    };
  }

  const init={clinic,curve,clean,review,reader}[box.dataset.demo];
  init();
  box.hidden=false;
})();
