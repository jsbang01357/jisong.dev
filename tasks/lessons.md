# Lessons Learned

- 운영 검색 JSON에는 Worker가 저널 글을 덧붙인다. 파일 전체를 바이트 단위로 비교하면 정상 배포도 실패로 판정하므로 JSON을 읽고 정적 항목과 프로젝트 순서를 대조한다.

- 필터 이름과 본문 앵커가 같은 경우 해시를 직접 바꾸면 필터 적용 전 위치로 이동한다. 주소만 갱신하고 목록을 그린 뒤, 실제 첫 항목과 필터가 보이는지 모바일에서 확인한다.

- **Safari Form POST & `Referrer-Policy: no-referrer`**: WebKit/Safari serializes `Origin: null` on `<form method="post">` submissions when the login page was served with `Referrer-Policy: no-referrer`. Use `Referrer-Policy: same-origin` on authenticated/login pages (which still sends zero referrer cross-origin) and accept `Sec-Fetch-Site: same-origin` when `Origin` is `"null"` or omitted during CSRF checks.

- styles.css의 `[hidden] { display:none !important }` 때문에 JS가 나중에 여는 요소의 자리를 CSS로 예약하려면 `.js 선택자[hidden] { display:… !important }`가 필요하다. 예약 후 실제 CLS를 다시 측정한다.
- Cloudflare는 정적·동적 HTML 모두에 inline 봇 탐지 스크립트와 style 속성 링크를 주입한다. 로컬 파일만 보고 `script-src 'self'` 같은 CSP를 정하지 말고 운영 HTML로 위반을 확인한다.
- 글 표를 바꾸는 관리 API는 `history` 트리거가 (id, revision)을 기록하므로 revision을 올려야 한다. 브런치 가져오기 글은 revision 1일 때만 published를 수정일로 쓰므로, 비편집성 변경 전에는 updated를 published로 고정한다.
- `npm test` 출력은 tail만 보지 말고 `# pass`/`# fail`을 확인한다. 의존성 미설치 상태에서는 파일 단위로 실패한다.
- 디자인 시안은 색·폰트만 바꾼 템플릿 변주로 내지 않는다. 사이트 주인의 실제 문장과 이력에서 출발한 개념을 먼저 정하고, 외부 레퍼런스를 찾아 근거를 붙인 뒤, 그 개념을 체감하게 하는 상호작용 한 장면을 중심에 둔다. 시안마다 휴대폰 폭에서도 한 번 확인한다.
- 가리키기나 초점으로 바뀌는 안내 카드는 내용마다 높이가 달라 아래 섹션을 민다. 후보를 한 grid 칸에 겹쳐 두고 활성 항목만 `visibility:visible`로 두면 높이가 최댓값으로 고정되고 설명도 실제 텍스트로 남는다. 바꿀 때마다 높이를 재서 확인한다.
- `#main`의 `overflow-wrap:anywhere`는 좁은 상자 속 짧은 라벨(예: '명함')을 글자 단위로 쪼갠다. 지도나 배지 라벨은 `overflow-wrap:normal`로 되돌리고, 들어가지 않는 폭에서는 줄이거나 화면 낭독용으로만 남긴다.
- GitHub Actions 같은 데이터센터 주소는 Cloudflare 봇 확인(403, `cf-mitigated: challenge`)을 받는다. 운영 검사에서 챌린지는 '검사 불가'로 보고 경고로 남기며, 404·5xx 같은 실제 오류만 실패로 처리한다.
