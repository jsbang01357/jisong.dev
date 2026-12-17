# jisong.dev 운영

Cloudflare가 GitHub main 변경을 감지해 기본 wrangler.jsonc로 배포한다. 별도의 배포 워크플로를 켜지 않는다. GitHub Actions의 seo.yml은 배포 권한 없이 검사만 한다.

현재 배포 브랜치는 `main`이며 공개 파일은 `site/` 안에 둔다. 두 예시는 비활성 상태다. 기존 Pages 원본과 다른 서브도메인은 건드리지 않는다.

## 로컬 검사

- 저장소 루트에서 `python3 scripts/check.py`와 `node --check site/site.js`를 실행한다. Python 3.10 이상이 필요하다.
- `python3 scripts/check.py --external`은 외부 페이지에 HTTPS로 접근한다. 404·410은 실패로 보고한다. 로그인이나 자동 접속 제한이 흔한 LinkedIn 및 Streamlit은 출력된 상태 코드를 보고 수동 확인한다.
- `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`로 화면을 확인한다. 공유 필터는 `/projects/?field=clinical&github=1`에서 확인한다.
- 새 페이지를 만들면 메뉴, 사이트맵, 공유 카드와 영문 홈의 언어 표시를 함께 확인한다. 프로젝트 추가 시 본문 개수와 meta 설명 두 곳을 갱신한다.

## 추후 GitHub Actions 활성화

1. GitHub의 jisong-dev-production 환경을 main 브랜치로 제한한다. Cloudflare의 해당 계정 Worker 편집 및 jisong.dev 영역의 경로 편집과 조회에 필요한 최소 권한만 부여한다. 토큰과 계정 ID를 환경 시크릿 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`로 설정한다. 로컬 OAuth 파일은 복사하지 않는다.
2. workflow 쓰기 권한을 확인한 뒤 배포 예시를 main 브랜치의 `.github/workflows/deploy.yml`로 복사한다. 이 경로에 푸시하면 최초 배포가 실행되므로 대상과 환경을 먼저 확인한다. 다른 자동 배포가 중복 실행되지 않게 한다.
3. 외부 링크 검사는 기본 브랜치에서 예약된다. 기존 Cloud Build 연동을 다시 확인한 뒤 별도 검토를 거쳐 기본 브랜치에 링크 검사 예시만 `.github/workflows/links.yml`로 추가한다. 매주 월요일 한국 시간 09시 23분 기준이며 검사 대상은 main이다.
4. 시험 커밋과 두 도메인의 revision.txt를 대조한다. 이 파일은 Actions 배포 시에만 만든다. CLI 수동 배포 시에는 운영 파일과 커밋 내용을 대조한다.

## 복구

자동 배포가 켜져 있으면 먼저 중지한다. `npx wrangler@4.170.0 deployments list`로 대상 Worker와 직전 정상 버전을 확인한다. 필요할 때만 `npx wrangler@4.170.0 rollback <버전-ID>`를 사용한다. 도메인 경로는 코드 롤백과 별도로 확인한다. 홈·프로젝트·영문·404를 두 도메인에서 재검증한 뒤 저장소에도 수정 커밋을 반영한다.

## 포트폴리오 갱신과 통계

- 요즘 하는 일은 `site/now/`, `site/en/now/`, `site/ja/now/`의 기준일을 함께 갱신한다. 홈의 프로젝트·도서·코드 연결 수는 실제 목록과 대조한다.
- 콘텐츠나 경로를 바꾸면 로컬에서 Playwright와 Chrome을 사용해 `node scripts/render.cjs`를 실행한다. 사이트맵 기준 한영일 검색 색인과 페이지별 공유 이미지, A4 이력서를 만든다. 생성 파일은 검토 후 소스와 함께 커밋한다.
- `python3 scripts/check.py --external`로 링크와 프로젝트별 검색 경로를 확인한다. 로그인·휴면 여부는 HTTP 응답만으로 확정할 수 없다.
- `python3 scripts/traffic.py`는 Python 3.11 이상에서 Cloudflare API 토큰 또는 macOS의 Wrangler 로그인으로 최근 약 24시간 두 호스트의 HTML 응답을 상태별로 집계한다. 자동 방문과 운영 점검 요청도 포함된다. 원본 경로·방문자 식별 정보는 저장하지 않는다.
- 수동 배포는 저장소 루트에서 `sh scripts/publish.sh`로 실행한다. Wrangler가 PATH에 없다면 WRANGLER에 실행 파일 경로를 지정한다. 링크 점검과 자바스크립트 문법 검사 후 배포하고 두 호스트의 스크립트·검색 색인을 대조한 뒤 통계를 출력한다. 통계 권한이 없어도 배포에는 영향이 없다.

- 명함 경로는 `/card/`, `/en/card/`, `/ja/card/`다. 주소 변경 시 각 언어 QR, 공용 vCard와 소셜 링크를 확인한다. vCard는 업무 이메일만 사용한다.

## 이름 검색 점검

- 배포 전 `python3 scripts/search_check.py`, 배포가 전파된 후 `python3 scripts/search_check.py --live`로 사이트맵의 전체 URL을 확인한다. 라이브 검사는 JavaScript 없이 응답과 헤더를 읽는다. 검색엔진 색인 여부는 별도로 확인한다.
- 2026-12-12 기준 한영일 36페이지다. 소개·대표작·연구·집필과 이력서의 이름 표기와 출처를 함께 관리한다. 대표 URL은 https://jisong.dev/ 이며 www에서도 대표 주소를 가리킨다. 홈과 이력 변경 시 llms.txt도 확인한다. 검색 색인만 다시 만들려면 `SEARCH_ONLY=1 node scripts/render.cjs`를 실행한다.
- 2026-12-26 재측정을 권장한다. Search Console에서 홈페이지 URL 검사와 사이트맵 수집 상태를 확인한다. 같은 길이의 변경 전후 기간에서 ‘방지송’, ‘방지송 MedicalFrame’, ‘Jisong Bang’ 검색어별 노출·클릭·평균 게재순위와 방문 페이지를 비교한다. 집계 지연이 있는 최근 3일은 제외한다. 권한이 없는 값은 0으로 기록하지 않는다.
- AI 답변은 ‘방지송은 누구인가요?’, ‘MedicalFrame을 만든 사람은?’, ‘방지송의 연구와 저서는?’에 대해 jisong.dev의 출처 링크와 사실 일치 여부를 따로 기록한다. 일반 검색 노출과 AI 인용을 구분한다.
