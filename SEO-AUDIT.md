# jisong.dev 검색·인용·배포 점검

기준은 정상 운영본 `84057c1`, 이후 자동 배포된 `01710f6`, 이를 통합한 로컬 Worker다. 공개 글 수는 검사 시각의 스냅샷이다. 검색 순위, 조회 수, 인용 수의 상승률을 추정하지 않았다.

## 1. 운영 장애와 복구 기준

첫 운영 조사에서는 98개 주소가 열렸다. 이후 main 자동 배포에서 /posts/는 200이지만 빈 HTML 주석만 남고 /posts/1/, /admin/, /rss.xml은 404가 됐다. 당시 배포에는 저장소 연결과 로그인 Secrets가 없었다. 이전 버전의 Journal 네임스페이스가 계정에 남은 것을 확인했다. 코드 충돌과 원고 삭제를 같은 문제로 취급하면 안 된다.

- 자동 빌드가 읽는 `wrangler.jsonc`에 진입점, ASSETS, 동적 경로, JOURNAL, 기존 journal-v1 마이그레이션, SQL 로더를 통합했다. [Cloudflare Builds 설정](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)의 기본 배포 명령으로 패키징을 검사했다.
- `posts/config.cjs`는 이 설정에서 로컬 전용 예외를 분리한다. 원고·세션·이미지는 저장소에 커밋하지 않는다. 같은 클래스와 키를 유지한다. 복구 시 먼저 로그인·목록·RSS·상세·백업을 대조한다. 빈 화면만 보고 재수입하지 않는다.
- 최신 main의 CV, 연락 입구, 로그인 안내, 보안 헤더, LinkedIn 주소, cnc.jisong.dev와 별도 PDF 주소, 사이트맵 수정일을 유지했다. 동기화 충돌 사본은 정적 배포 대상에서 제외한다.

## 2. 스킬 조사와 적용

GitHub API의 stars, pushed_at(UTC 원자료), 기본 브랜치 커밋과 README 비교다. 숫자는 저장소 기준이며 개별 스킬의 품질이나 설치 수가 아니다. API의 일부 시각은 작업 기준일보다 앞서 있어 상대적인 최신성은 단정하지 않는다. 여섯 곳 모두 archived=false였다.

| 저장소 | stars · 마지막 push · 커밋 | 라이선스 | 용도, Codex 및 검토 결과 |
|---|---|---|---|
| [AgriciDaniel](https://github.com/AgriciDaniel/claude-seo) | 36,067 · 2026-12-16 · f599db7b1f | MIT | 기술 감사·E-E-A-T. Codex 제한적, 미시험 표기. 다수 하위 에이전트와 설치 스크립트 제외 |
| [coreyhaines31](https://github.com/coreyhaines31/marketingskills) | 66,780 · 2026-12-16 · 913b9028f3 | MIT | Codex 지원. 검색 의도·AI 검색·전환 마케팅 범위가 넓어 중복 설치 제외 |
| [Illyism](https://github.com/Illyism/seo-skills) | 2,617 · 2026-12-15 · 2a9cbc690e | MIT | Codex용 감사·검색 데이터. 선택형 외부 MCP나 GSC 위임 없이 검사 |
| [zhuyansen](https://github.com/zhuyansen/geo-seo-skills/tree/8005d1454e5cbb754eea8b210fea69ae3f183615) | 17 · 2026-12-15 · 8005d1454e | MIT | Codex CLI 지원. 문서형 geo-entity-gap-audit 1.1.0만 설치해 활용 |
| [B12Labs](https://github.com/B12Labs/skills) | 0 · 2026-04-15 · dba5858480 | MIT | 범용 재배포 모음. 상대적으로 갱신 간격이 길고 하위 코드의 출처·Codex 호환성 개별 검증 필요 |
| [RankSpotAI](https://github.com/RankSpotAI/awesome-seo-agent-skills) | 30 · 2026-12-14 · f1a9f62814 | CC0-1.0 | Codex 후보를 찾는 목록. 연결된 외부 도구의 라이선스와 권한은 별개 |

[skills.sh SEO Audit](https://www.skills.sh/coreyhaines31/marketingskills/seo-audit), [AI SEO](https://www.skills.sh/coreyhaines31/marketingskills/ai-seo)와 [다른 GEO 후보](https://www.skills.sh/thibaultbm/claude-seo-geo/geo-visibility)도 비교했다. 프로젝트 로컬 .private/skills에서 선택한 문서를 읽어 전역 ID 충돌, sameAs, 역링크, 크롤러별 응답을 대조했다. 외부 저장소의 실행 코드·MCP를 설치하거나 검색 계정을 연결하지 않았다. 임의 점수와 무조건적인 외부 링크 확대는 채택하지 않았다.

## 3. 실제 측정

| 항목 | 기존 정상 운영 | 통합 로컬 검증 |
|---|---:|---:|
| 사이트맵 HTML 주소 / 자가 대표 주소 / 단일 H1 | 98 / 98 / 98 | 98 / 98 / 98 |
| 번역 대응 주소 / 한국어 단일 원문 | 60 / 38 | 60 / 38 |
| BreadcrumbList | 0 | 95 (언어 홈 3곳 제외) |
| 별도 Book ID / SoftwareApplication ID | 0 / 0 | 3 / 4 |
| 글 목록 언어별 공개 ItemList / 프로젝트 카드 ItemList | 0 / 0 | 3 / 3 |
| 고정 ID가 있는 BlogPosting 상세 | 0 | 38 |
| 크기 지정 이미지 등장 횟수 | 365 / 500 | 500 / 500 |
| 추가된 공개 JSON-LD 프로필 | 0 | 1 |
| 홈페이지에서 도달하지 못하는 주소 | 0 | 0 |

- 초기 운영 사이트맵에서 98건 모두 직접 200. 헤더와 본문에 noindex 없음. 모든 문서에 title, 설명, OG 이미지, JSON-LD가 있었다. curl 5개 동시 요청의 응답 시작 시간 중앙값 약 295ms, 75백분위 약 370ms. 실제 방문자의 속도와 구별한다.
- HTTPS www와 HTTP www는 HTTPS 기본 주소로 301, /work는 /work/로 307, /posts/1은 301, 잘못된 경로는 404였다. HTTP 기본 도메인이 200인 문제는 남았다. 다른 서브도메인에 영향을 주지 않도록 Cloudflare에서 호스트가 jisong.dev인 HTTP 요청만 쿼리·경로 보존 301로 보내는 규칙을 권장한다. 계정 규칙은 변경하지 않았다.
- 로컬에서 248개 타입 지정 ID를 순회해 미해결 참조와 타입 충돌 0건을 확인했다. 이는 자체 구조 검사이며 리치 결과 노출 보장이 아니다. 발행된 원고 38편과 예약 12편, 공개 이미지 97개와 전용 이미지 28개의 접근 차이 및 원본 SHA-256을 검증했다. 실제 발행 시점에 수치는 바뀐다.
- 기존 60페이지×4폭(320·390·768·1440px), 메뉴·테마·체험·검색·PDF 연결 검사 통과. 추가로 Chrome 390px에서 목록 3개와 본문 38개, 이미지 135곳을 디코딩했다. 회전 JPEG 한 곳의 폭과 높이가 반대여서 EXIF 방향을 반영한 뒤 불일치와 가로 넘침이 모두 0이었다. 표지 우선 로딩과 명시적 이미지 공간을 사용한다. 지원하지 않는 포맷이나 헤더 16KiB 안에 크기가 없는 경우, 페이지당 100개 초과 고유 이미지에는 크기를 추정하지 않는다.
- 운영 Chrome 단회 실험(390×844)에서 홈·글·첫 글·프로젝트의 LCP는 692·616·472·1244ms, CLS는 모두 0이었다. PageSpeed 요청은 429였다. 실제 사용자 28일 CWV, INP, Lighthouse 점수, 스크린리더 사용성은 미확인이다. [Web Vitals 측정 기준](https://web.dev/articles/vitals)에 따라 실제 사용자 측정과 실험 결과를 분리한다.

## 4. 검색 의도와 데이터 모델

- `scripts/entities.py`에서 방지송과 Jisong Bang은 같은 Person으로, MedicalFrame은 별도 Organization으로 두고 worksFor와 founder를 서로 연결했다. 건국대 재학과 고려대 졸업을 구분했다. 의사 면허·임상 효능·허위 출판일·ISBN·평점은 추가하지 않았다. 일본어 표기는 기존 バン・ジソン과 Jisong Bang을 병기했다.
- `scripts/seo.py`가 HTML의 제목·설명·링크·카드에서 OG와 JSON-LD, 정규 주소, hreflang, 상위 경로, 사이트맵, [공개 프로필](https://jisong.dev/profile.json)을 재생성한다. 책 번역 제목은 동일한 한국어 책의 별칭이다. EstroFrame은 학회 초록 CreativeWork와 시뮬레이터를 구분했다. 심사 논문 식별 근거가 없어 ScholarlyArticle로 표시하지 않았다.
- 의료 AI 문서화, EMR 반복 입력과 검토 책임은 [MedicalFrame](https://jisong.dev/work/medicalframe/), 수치와 서술형 소견 분리는 [CleanText](https://jisong.dev/work/cleantext/), 병원 대기열은 [외래 게임](https://jisong.dev/work/clinic/), 의대생 개발자의 모델링 과정은 [EstroFrame](https://jisong.dev/research/estroframe/)과 [책](https://jisong.dev/writing/mes/)에서 설명한다. 세 언어의 질문에 실제 예시와 검증 경로를 연결했다. 소개의 말투와 기존 메뉴는 유지했다.
- `posts/public.js`는 첫 이관 시각을 발행 후 수정일로 쓰지 않는다. 글의 날짜·출처·대표 이미지·목록과의 관계가 HTML, RSS, OG, JSON-LD, 사이트맵에 일관되게 반영된다. 관리 화면과 예약 글은 공개 목록에서 제외한다.
- [Google 프로필](https://developers.google.com/search/docs/appearance/structured-data/profile-page), [Article](https://developers.google.com/search/docs/appearance/structured-data/article), [탐색 경로](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb), [구조화 데이터 정책](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)을 기준으로 실제 보이는 정보만 사용한다. [다국어 가이드](https://developers.google.com/search/docs/specialty/international/localized-versions)상 HTML과 사이트맵 대체 링크 방식은 동등하다. 3개 언어와 x-default를 HTML에서 상호 검증하고 [통합 사이트맵](https://jisong.dev/sitemap.xml)을 유지한다. 한국어 글에 가짜 번역 주소를 추가하지 않았다.

## 5. AI 검색과 외부 근거

- 홈에 Googlebot, Bingbot, Yeti, OAI-SearchBot, ChatGPT-User, GPTBot, PerplexityBot, Claude-SearchBot 이름으로 요청해 모두 200과 한국어 본문을 확인했다. UA 문자열 실험만으로 실제 크롤러 IP, WAF 처리, 색인·답변 인용 여부를 판단할 수 없다.
- [OpenAI](https://developers.openai.com/api/docs/bots/)의 검색 수집과 사용자 요청·학습 수집, [Perplexity](https://docs.perplexity.ai/docs/resources/perplexity-crawlers)의 검색과 사용자 요청, [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)의 검색·학습, [Google-Extended](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)의 별도 제어를 구별했다. 기존 robots.txt와 AI 학습 정책은 유지했다.
- [Google 생성형 검색 지침](https://developers.google.com/search/docs/appearance/ai-features)에 따라 공개 HTML과 명확한 근거를 우선했다. llms.txt와 profile.json은 실험적 탐색 보조다. 중복과 예약 글 노출 위험을 줄이기 위해 llms-full.txt 복사본은 만들지 않았다.
- [GitHub](https://github.com/jsbang01357), [ORCID](https://orcid.org/0009-0001-5671-3814), [LinkedIn](https://www.linkedin.com/in/jisongbang/)은 본인 관리 프로필이다. 초기 공개 조사에서 홈페이지 연결을 확인했다. 최신 LinkedIn 단축 주소는 자동 요청에 999를 반환해 로그인 환경에서 재확인이 필요하다. [NICE 기업정보](https://www.nicebizinfo.com/ep/EP0100M002GE.nice?kiscode=SP9068)는 대표 관계에 대한 독립 자료다. [AsiaPATH 일정](https://asiapath2026.org/datacontent/program)만으로 저자나 논문 게재까지 입증되지 않는다.
- 우선순위 1은 [회사](https://medicalframe.ai/)와 [브런치](https://brunch.co.kr/@jisongbang)의 공개 소개에 홈페이지 역링크가 있는지 확인하고 공식 저자 소개를 연결하는 일이다. 2는 학회 초록집의 영구 URL과 ORCID 연구 기록, 대학·행사 공식 발표자 소개 확보다. 3은 출간 확정 후 대광서림·서점 저자 페이지와 ISBN 대조다. 언론·학술 DB 추가 등재나 전체 백링크 수는 검증하지 못했다. 외부 계정 변경과 메시지 발송은 하지 않았다.

## 6. 회귀 검사와 운영

1. 새 페이지는 세 언어의 대응 경로에 제목·설명·경로명과 실제 내용을 작성한다. 기존 도서 상세 구조와 프로젝트 카드는 자동 추출된다. 새로운 앱 주소나 연구 유형은 근거를 확인하고 `scripts/entities.py`에 등록한다. 본문이 실질적으로 바뀐 URL만 사이트맵의 lastmod를 갱신한다. [Google 사이트맵 지침](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)을 따른다.
2. `python3 scripts/seo.py`로 생성하고 `SEARCH_ONLY=1 node scripts/render.cjs`로 내부 검색을 갱신한다. Chrome과 Playwright가 필요하다. `npm run lint`, `npm test`, `npm run build`, `python3 scripts/seo.py --check`, `python3 scripts/check.py`, `python3 scripts/search_check.py`, `python3 scripts/seo_audit.py`를 실행한다. 외부 링크 54개 중 LinkedIn 2개와 Streamlit 2개는 자동 로그인 제한이 있다.
3. `.github/workflows/seo.yml`은 PR·main·매주 검사한다. 배포는 Cloudflare만 수행한다. 정기 검사에서는 실제 사이트맵과 RSS를 대조한다. `python3 scripts/seo_audit.py --base https://jisong.dev/`는 빈 글 목록과 정적 배포 회귀를 감지한다. 실서비스 글이 모두 비공개가 되는 정책으로 바뀌면 목록 비어 있음 조건도 명시적으로 수정한다.
4. [Google Search Console](https://search.google.com/search-console/)과 [네이버 서치어드바이저](https://searchadvisor.naver.com/guide/seo-basic-create)에 대표 사이트맵을 확인한다. 홈, 대표작, 연구, 글 상세 표본의 수집·대표 URL·색인 상태를 별도로 기록한다. [Bing AI Performance](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/)에서 인용 페이지와 질의를 점검한다. 4주 단위로 브랜드·비브랜드 쿼리 및 언어별 노출, 클릭, 인용을 대조한다. 유료 도구 결제와 색인 제출은 진행하지 않았다.
