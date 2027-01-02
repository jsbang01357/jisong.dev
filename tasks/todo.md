# 점검 리포트 수정 (2026-12-17)
- [x] 1 LinkedIn URL 통일
- [x] 2 CV 중복 정리 (ko/en/ja)
- [x] 3 홈 목적별 입구 (ko/en/ja)
- [x] 4 책 링크 정본 cnc.jisong.dev (PDF 경로 확인)
- [x] 5 Streamlit 공개 접근 확인·설명 보완
- [x] 6 _headers 보안 헤더 (사진 webp는 바이너리 push 제한으로 미적용)
- [x] 7 sitemap lastmod, RSS 확인, README 수치
- [x] 8 연락 이메일 용도 설명 (ko/en/ja)
- [x] 검사 실행, push, PR #1

# P0·P1 안정화, R2 자동 백업 및 이미지 경량화 (2026-12-17)
- [x] 1 Cloudflare Edge: `http://jisong.dev` → `https://jisong.dev` 301 리디렉션 규칙 통일 및 Workers Builds 테스트 게이트·`path_excludes` 적용
- [x] 2 Worker 보안·캐시·관측성 패치: 관리자 로그인 60-IP 전역 잠금(DoS) 수정, `timingSafeEqual` 길이 검증, 공개 이미지(`/posts/media/*`) `noindex` 해제 및 에지 캐시 적용, 공개 응답 보안 헤더 추가, `read.js` 중복 fetch 방지, `wrangler.jsonc` `observability` 활성화 및 비정규 호스트 `noindex` 보호 + 단위 테스트 추가
- [x] 3 R2 원고·이미지 자동 백업: R2 버킷(`jisong-dev-backups`) 생성·바인딩, 일일 Cron(`scheduled`) 및 관리자 즉시 백업(`/admin/api/backup-r2`) 구현 + 테스트·실증
- [x] 4 정적 이미지 경량화: 사이드바 아바타·춘식이 아이콘 썸네일 분리 및 대용량 JPG(`quiet-reflection`, `quiet-sky`) WebP 변환, 3개 언어 HTML/CSS 및 검증 스크립트 전체 통과

## 변경 요약 (2026-12-17)
- **Cloudflare Edge & Builds**: `http://jisong.dev` 및 `www.jisong.dev` 모두 `https://jisong.dev`로 쿼리 보존 `301` 리디렉션하도록 Zone Redirect Rule 통일, Workers Builds에 사전 테스트 게이트 및 문서 경로(`path_excludes`) 제외 적용.
- **Worker 보안·캐시·관측성**: 다중 IP 스캔 시 관리자 본인까지 차단되던 60-IP 전역 잠금 수정, `PASSWORD_MAC` 길이 예외 방어, 공개 글 이미지(`/posts/media/*`)의 `X-Robots-Tag: noindex` 제거 및 에지 캐시 적용(비공개·관리자 경로는 `404`/`noindex` 유지), 동적 공개 응답 보안 헤더 통일, `observability` 활성화 및 `workers_dev: false` 적용.
- **R2 자동 백업**: 비공개 R2 버킷(`jisong-dev-backups`) 연결, 일일 Cron(`0 18 * * *` UTC = 03:00 KST)·편집 즉시 백업·관리자 `R2 백업` 버튼 구현(일별 90일·매월 1일 영구 보존, 이미지 SHA-256 중복 제거).
- **정적 이미지 경량화**: `jisong-avatar.webp`(1.9 KB), `choonsik-small.webp`(2.7 KB), `quiet-reflection.webp`(198 KB) 생성 및 미사용 `quiet-sky.jpg` 정리(홈 초기 전송량 약 571 KB, 하위 페이지 약 222 KB 절감).

# P2 글 섹션 고도화 (2026-12-18)
- [x] 1 DB 무중단 마이그레이션(`pinned`, `related`, `translations`, `drafts`, `post_views`, `referrers`, `daily_views`, `auth_config`) 및 비밀번호 변경·서버 자동저장·조회수/유입 통계 백엔드 구현 + 단위 테스트
- [x] 2 연재별 독립 페이지(`/posts/series/`, `/en/posts/series/`, `/ja/posts/series/`), 대표 글 상단 고정, 관련 작업 연결, 선택적 영·일 번역 렌더링 및 `/posts/feed.json` 구현 + 단위 테스트
- [x] 3 관리자 편집기 고도화(비밀번호 변경 UI, 조회수·유입 통계 패널, 서버 자동저장 동기화, 대표 글 고정·관련 작업·영/일 번역 편집) 및 `studio.js` 번들 빌드
- [x] 4 소개(홈) 페이지 최근 글 자동 연동, 대표작·연구·저서 상세 페이지 관련 글 자동 연결, 세 언어 스타일·모바일 줄바꿈 점검 및 실서비스 배포·검증

## P2 변경 요약 (2026-12-18)
- **연재 독립 페이지 (`/posts/series/`, `/en/posts/series/`, `/ja/posts/series/`)**: 공개 글이 있는 연재만 자동 집계해 목차·1화부터 읽기·관련 작업·`CollectionPage`+`BreadcrumbList`+`ItemList` JSON-LD 및 사이트맵·4종 `hreflang` 제공.
- **대표 글 상단 고정 & 선택적 영·일 번역**: `pinned` 설정 시 글 목록 상단 카드 및 피드 최우선 노출, 편집기에서 영어(`en`)·일본어(`ja`) 번역 입력 시에만 `/en/posts/번호/`·`/ja/posts/번호/`와 양방향 `hreflang`·사이트맵 공개(미번역 언어는 가짜 주소 없이 `404` 유지).
- **포트폴리오 유기적 연결**: `/posts/feed.json`(에지 캐시 5분)을 통해 3개 언어 홈(`/`·`/en/`·`/ja/`)에 최근 글을 자동 표시하고, 대표작·연구·저서 상세 페이지(24곳)와 글 상세 본문 양방향으로 관련 작업·글을 연결.
- **조회수·유입 통계, 서버 자동저장, 브라우저 비밀번호 변경**: 세션당 1회 비차단 `sendBeacon` 조회·유입 경로 집계 및 관리자 통계 패널, 기기 간 이어쓰기용 `drafts` 서버 자동저장 동기화, 터미널 없이 즉시 적용되는 `/admin/` 내 비밀번호 변경 화면 추가.

# 지송 책방 (2026-12-19)
- [x] GitHub main 최신화 및 첨부 시안, 디자인 규칙 확인
- [x] 책·가제·브런치 매거진의 실제 제목과 링크, 기존 표지 대조
- [x] 표지 보완 후 /books/ 세 언어 3열 서가와 홈·집필·검색·사이트맵 연결
- [x] 공통 메뉴를 지송 책방으로 변경, 강의 문의 연결 및 의공학 동화를 서가 끝으로 이동
- [x] 링크, 필터, 테마, 모바일 및 회귀 검사
- [x] main 커밋·푸시 후 자동 배포와 운영 주소 검증

6f186ef · 지송 책방에 책·기획 9종, 브런치 매거진 5종, 강의 문의를 연결했다. 기존 책 소개와 PDF 주소를 유지했다. Worker 테스트 14개, 로컬 화면 252건, 운영 페이지 118개와 두 호스트의 세 언어 책방을 확인했다.

# 책과 지식 프로젝트 카드 (2026-12-19)
- [x] 원격 main과 책방 9종, 기존 도서 카드 3종 및 학습 도구 2개 확인
- [x] 세 언어의 책 카드를 표지와 함께 갱신하고 매거진 제외
- [x] 검색·집계·정렬·GitHub 필터와 모바일 화면 검증
- [x] GitHub와 운영 반영 확인

d765a5f · 책과 지식에 표지 카드 9장과 학습 도구 2개를 배치하고 매거진은 책방에만 남겼다. 로컬 화면 252건과 카드 배치 21건, GitHub 검사와 Cloudflare 배포를 확인했다. 운영 두 도메인의 세 언어 페이지, 검색의 프로젝트 35개, 외부 링크 12개와 모바일·데스크톱 동작을 검증했다.

# 운영 점검 후속 P0~P2 및 SEO·GEO·AEO (2026-12-20)
- [x] P0-1 편집기 업로드 이미지 WebP 변환·축소, 해시 이미지 1년 immutable 캐시, 기존 글 이미지 일괄 최적화 버튼(`api/replace-media`)
- [x] P0-2 모바일 메뉴 CLS: head에서 js 클래스, 프로젝트 필터·체험 데모 공간 예약
- [x] P0-3 공개 글 HTML·피드·사이트맵 에지 캐시(120초)와 저장 시 무효화
- [x] P1 홈 첫 화면 현재 역할, 문의 링크 한 줄, 조회수 100회 미만 비공개, 프로젝트 모바일 분야별 3개 미리보기, 모바일 테마 아이콘
- [x] P2 스크립트와 무관한 CSP 지시어, 책 표지 300px 썸네일과 srcset
- [x] SEO·GEO·AEO: 글 설명문 문장 단위 자르기, 이미지 대체 텍스트 입력 안내, 재인코딩 시 dateModified 유지
- [x] 검사(lint, test 18, build, seo, check, search_check, seo_audit, 60쪽×2폭, CSP 118쪽, CLS 9쪽×4폭)

## 변경 요약 (2026-12-20)
- 운영 측정(390px): CLS 0.12~0.49 → 로컬 0.00~0.05, 글 페이지 응답 1.1~1.5초(Durable Object 매 요청) → 에지 캐시 적중 시 정적 수준 예상.
- 글 이미지 105개 35.1MB 중 PNG 74개 25.5MB. 배포 후 관리 화면의 `이미지 최적화`를 실행해야 기존 이미지가 바뀐다. 원본 이미지는 삭제하지 않는다.
- Cloudflare가 모든 HTML에 inline 봇 탐지 스크립트를 넣으므로 script-src/style-src는 제한하지 않았다.
- 표지 이미지 전송량(1440px): 프로젝트 약 620KB → 115KB, 책방 약 900KB → 290KB.

# 홈 첫 화면 안내도 (2026-12-21)
- [x] 1 시안 D 구조와 홈 검사 조건(check.py·seo.py·search_check.py) 대조
- [x] 2 KO 홈 첫 화면을 안내판 + 1층 평면도로 교체, 기존 파란 계열 토큰과 다크 모드
- [x] 3 방 링크 hover·focus 시 경로 미리보기 스크립트, 모션 감소 대응
- [x] 4 EN·JA 홈 같은 구조로 번역
- [x] 5 아래 섹션과 문장 중복 정리
- [x] 6 DESIGN.md 도면 선 예외 갱신
- [x] 7 검사 전체 + 320·390·768·1440 라이트·다크·키보드 화면 확인
- [x] 8 작업 브랜치 커밋·푸시, 사용자 확인 후 main 병합

## 요약
- 홈 #about을 파란 안내판(이름·소속·질문·이력서/문의) + 1층 평면도 + 목적지 카드로 교체했다. 방 10개는 메뉴 순서의 일반 링크이고, floor.js는 가리킨 방까지 경로를 그리고 목적지 카드만 바꾼다.
- 평면도·방·목적지 문구는 scripts/floor-plan.py가 세 언어 홈과 home.css 방 위치를 함께 생성한다.
- 목적지 카드 10개를 한 칸에 겹쳐 가리킬 때 높이 변화(레이아웃 이동)를 없앴다. 좁은 화면에서 명함대 라벨은 화면 낭독용, 영어 방은 메뉴 이름만 표시한다.
- #story 머리말을 피난안내도 문장으로 바꾸고, 글과 작업 행에 방 이름표, 페이지 끝에 건축물 개요 판을 더했다.
- 안내판 위쪽 인물 사진은 남는 세로를 채우고(넓은 화면), 그 아래에 인사와 소속을 둔다. jisong-hero-480.webp·jisong-hero.webp를 srcset으로 쓴다.

# 주간 운영 검사 Cloudflare 챌린지 (2026-12-21)
- [x] seo_audit.py: `cf-mitigated: challenge`를 실제 응답 오류와 구분하고, `--warn-on-challenge`이면 경고를 남기고 운영 감사를 건너뜀
- [x] seo.yml 주간·수동 실행 단계에만 옵션 적용, 외부 링크 검사는 계속 실행
- [x] 가짜 서버로 챌린지(옵션 유무)·404·로컬·운영 경로 확인, 브랜치 수동 실행에서 성공과 경고 표시 확인
- 참고: GitHub 주소에서는 *.jisong.dev 하위 사이트도 403으로 보여 외부 링크 검사에 '확인 필요'로만 남는다.

# KMLE 정리본 추가 (2026-12-22)
- [x] 표지·PDF는 kmle.jisong.dev에 두고 여기에는 표지 이미지만 추가
- [x] /writing/kmle/ 소개 페이지, 책 자료, 지송 책방, 프로젝트를 KO·EN·JA로 추가
- [x] 개수·사이트맵·검색 색인·공유 이미지 갱신
- 참고: 본문이 바뀌면 40_Study/Anki/공개용_HTML/제작에서 다시 만들고, 쪽수가 바뀌면 소개 문구(139쪽, 순환기 3쪽)도 고친다.

# 겹친 요소 재배치 (2026-12-23)
- [x] 소개문, 골라 읽기, 책 소개, 강의안, 이력서 연구 경험, 사이트 바로가기를 세 언어에서 한 곳으로 정리
- [x] `/writing/` 리디렉션과 옛 `#teaching`·`#selected-posts` 앵커 이동
- [x] 검색 색인, 사이트맵, 검사 조건 갱신 및 화면 확인
- 참고: 이력서 PDF는 이전부터 웹 이력서보다 항목이 적다. 다시 만들지는 별도로 정한다.

# 페이지 안의 순서 (2026-12-23)
- [x] 홈 최근 글·근황, 이력서 연혁, 연구, 프로젝트, 연락, MedicalFrame 순서 정리와 `/now/` 리디렉션
- [x] 코니춘 PDF 쪽수, 대표작 번호, 줄바꿈 수정
- [x] 1시간·2시간 바이브코딩 강의안 추가

# 시니어 엔지니어 포트폴리오 고도화 · 4대 플래그십 케이스 스터디 (2026-12-27)
- [x] `ui-ux-pro-max` 스킬 전역 설치(`~/.gemini/config/skills/ui-ux-pro-max`) 및 `DESIGN.md` 가드레일 기반 스위스 에디토리얼 컴포넌트 CSS 추가
- [x] Phase 1: `/en/posts/series/` `"Series 목차 →"` 한글 누출 수정, `feed.json` `seriesLocalized`·`recentByLocale` 추가, 관련 글 오매핑 교정(`work/clinic/`, `work/bibleframe/`), `/cv/`·`/now/` 팩트·기술 스택 동기화 및 PDF 3종 재생성, `sitemap.xml` `kmle` `<lastmod>` 보완, `llms.txt`·`profile.json` 동기화
- [x] Phase 2: `/projects/` 구조 유지, `/work/`(KO/EN/JA) 4대 플래그십(`MedicalFrame`, `EstroFrame`, `CleanText`, `jisong.dev`) 재편 및 실제 코드베이스·합성 검증·아키텍처 SVG·보안 경계·포스트모텀 기반 상세 페이지 12종 고도화/신설 (`/work/jisong-dev/` KO/EN/JA + OG 공유 이미지 + 검색 인덱스)
- [x] Phase 3: R2 사전 전체 백업 후 라이브 DO 대표 엔지니어링 글 4편(`#16`, `#18`, `#22`, `#23`) 상단 고정 + 영문·일문 전문 번역 등록 + 오탈자 4건(`#7`, `#11`, `#16`, `#31`) 수정
- [x] Phase 4: `320·390·768·1440px` 48개 뷰포트·SVG 텍스트 클리핑·라이트/다크 전수 검증, 로컬 테스트/SEO/링크/검색 통과, 배포 및 라이브 검증 완료

# EstroFrame 논문 업데이트 · UI/UX Pro Max 디자인 개선 · Bateman 시뮬레이터 재구축 (2026-12-27)
- [x] EstroFrame 13쪽 인실리코 타당성 논문 PDF(`site/research/estroframe/estroframe-in-silico-manuscript.pdf`) 및 Figure 1–3 WebP·Eq. (1)–(3)·Table 1–2·Section 4.1 6대 한계 KO/EN/JA 반영 (`fded306`)
- [x] `site/demos.js`·`site/demos.css`: 기존 단순 2점 곡선 가설 체험을 폐기하고, 논문 동결 소스(`paper/source/data.py`·`analysis.py`) 기반 1-구획 Bateman + Newton-Raphson(`k_a`) + 5개 투약 경로(Oral·Sublingual·EV·EEn·EC) + 수술 전 투약 중단 `<50 pg/mL` 도달 시점 + Eq. (3) 전역/제형별 보정(`k`) 인터랙티브 시뮬레이터로 전면 재구축 (KO/EN/JA + `/research/` 티저 카드 연동)
- [x] UI/UX Pro Max P1–P4 적용: 모바일 언어 전환기 `44×44px` 정렬·평면도 `명함대` 히트 영역 확장·사이드바 하단 링크 여유·전역 포커스/앵커 오프셋(`scroll-padding-top: 84px`), 장문 행폭 `44em` 및 최소 폰트 `>= 12px`, 홈 다크 모드 `.sign` 코발트 네이비 조율·연구 영역 보라 시맨틱 토큰(`--area-accent`), `/work/` 4번 카드(`jisong.dev`) 16:9 엣지 아키텍처 SVG 추가·모바일 3열 `.spec-strip`·4대 케이스 스터디 상단 빠른 점프 바(`.case-toc`)·`/cv/` 섹션 리듬 및 PDF 3종 재생성
- [x] Playwright 54개 조합(9개 페이지 × 라이트/다크 × `1440/390/320px`) 재계측 `0 issues`, Bateman 시뮬레이터 5개 경로 동작 및 라이트/다크 육안 검증, 로컬/라이브 전체 게이트 통과 및 배포 완료

# Option C2 Flagship Tech Founder 디자인 시스템 통일 (2026-12-27)
- [x] Stitch Design으로 A/B/C → C1/C2 시안 탐색 후 채택된 **Option C2** 비주얼 언어를 `site/styles.css`·`site/home.css`·`site/demos.css` 전체에 통일 적용 (`Pretendard Variable` + `JetBrains Mono` 웹폰트 로드, 슬레이트 화이트 `#F8FAFC`/`#FFFFFF` + 먹색 `#0F172A` + 딥 코발트 `#1E40AF`, `220px` 슬림 사이드바, 12px/8px/6px 절제 반경, 카드 중첩·그림자 제거)
- [x] 기존 핵심 자산 보존: `/projects/` 39개 프로젝트 카드(`gallery.css`), 춘식이 홈 마크, 홈 정밀 1층 평면도 SVG·`floor.js` 경로 미리보기, 인물 사진, 10개 메뉴, EstroFrame Zenodo DOI(`10.5281/zenodo.25673703`) 및 Bateman 시뮬레이터 유지
- [x] 홈 히어로를 C2 좌측 오픈 에디토리얼 컬럼 + 우측 코발트 `목적지` 도킹 헤더 + 1층 평면도 통합 모듈로 개편, `/work/` 4대 플래그십을 12컬럼 비대칭 벤토(7+5 / 6+6) 및 프로젝트별 시맨틱 액센트(코발트·바이올렛·틸·잉크)로 정돈
- [x] Playwright 54개 조합 전수 검증 `0 issues`, 이력서 PDF 3종 재생성, 로컬·실서비스 전체 게이트 통과 및 배포 완료

# 디자인 점검 1단계 (2027-01-02)
- [x] 데스크톱 첫 화면에 검색·테마·언어 선택 표시 (ko/en/ja)
- [x] 홈 "최근 발행한 글"을 고정 글이 아니라 발행일 순으로 변경 + 단위 테스트
- [x] 대표작 단독 링크 누르는 영역, 가로 스크롤 표·수식·코드의 키보드 접근
- [x] 한국어·일본어 페이지의 영어 라벨, 터치 안내 문구, 폰 평면도 "지송 책방" 줄바꿈, 기준일
- [x] floor-plan.py가 실제 홈 문구와 같은 결과를 내도록 동기화
- [x] 대표작 첫 이미지(hyperframe-public-demo.webp) 다시 캡처: 창 너비 960px에서 촬영. 데모 사이트는 1040px 이상에서 제목이 단어 중간에 끊긴다

# 디자인 점검 2단계: 홈과 대표작 문구 (2027-01-02)
- [x] 대표작 카드 4개를 "무엇을 풀었나 · 제 역할 · 확인한 것 · 아직 모르는 것"으로 다시 쓰기 (ko/en/ja). 기술 수치는 상세 페이지에 유지
- [x] 홈 소개 문장 정리, 왼쪽 주 버튼을 문의로 변경해 "대표작 보기" 중복 제거
- [x] 홈과 대표작의 책 소개를 《어떻게 딸깍할 것인가》로 변경, 책 수를 공개 4 · 준비 중 2로 표기

# 디자인 점검 3단계: 상세 페이지와 프로젝트 목록 (2027-01-02)
- [x] 상세 페이지 4개를 이야기 → 체험 → 기술 순으로 재배치 (ko/en/ja). 기술 본문은 유지하고 위치만 이동
- [x] 구조도 4개에 좁은 화면용 세로 흐름 추가
- [x] 프로젝트 전체 위에 추천 네 가지 추가
- [x] 한국어 MedicalFrame·EstroFrame 상세의 중복 영어 소개 제거, "4대 엔지니어링 사례" 표현 정리
- [x] jisong.dev 장애 기록 3건을 비개발자도 읽을 수 있게 풀어 쓰기
- [x] jisong.dev 상세의 `isSameOriginPost` 발췌를 실제 `posts/auth.js`와 일치시키기
