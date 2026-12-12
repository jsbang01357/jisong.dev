# jisong.dev 운영

현재 배포 브랜치는 `cloudflare-site`이며 공개 파일은 `site/` 안에 둔다. 두 예시는 비활성 상태다. 기존 Pages 원본과 다른 서브도메인은 건드리지 않는다.

## 로컬 검사

- 저장소 루트에서 `python3 scripts/check.py`와 `node --check site/site.js`를 실행한다. Python 3.10 이상이 필요하다.
- `python3 scripts/check.py --external`은 외부 페이지에 HTTPS로 접근한다. 404·410은 실패로 보고한다. 로그인이나 자동 접속 제한이 흔한 LinkedIn 및 Streamlit은 출력된 상태 코드를 보고 수동 확인한다.
- `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`로 화면을 확인한다. 공유 필터는 `/projects/?field=clinical&github=1`에서 확인한다.
- 새 페이지를 만들면 메뉴, 사이트맵, 공유 카드와 영문 홈의 언어 표시를 함께 확인한다. 프로젝트 추가 시 본문 개수와 meta 설명 두 곳을 갱신한다.

## 추후 GitHub Actions 활성화

1. GitHub의 jisong-dev-production 환경을 cloudflare-site 브랜치로 제한한다. Cloudflare의 해당 계정 Worker 편집 및 jisong.dev 영역의 경로 편집과 조회에 필요한 최소 권한만 부여한다. 토큰과 계정 ID를 환경 시크릿 `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`로 설정한다. 로컬 OAuth 파일은 복사하지 않는다.
2. workflow 쓰기 권한을 확인한 뒤 배포 예시를 cloudflare-site 브랜치의 `.github/workflows/deploy.yml`로 복사한다. 이 경로에 푸시하면 최초 배포가 실행되므로 대상과 환경을 먼저 확인한다. 다른 자동 배포가 중복 실행되지 않게 한다.
3. 외부 링크 검사는 기본 브랜치에서 예약된다. 기존 Cloud Build 연동을 다시 확인한 뒤 별도 검토를 거쳐 기본 브랜치에 링크 검사 예시만 `.github/workflows/links.yml`로 추가한다. 매주 월요일 한국 시간 09시 23분 기준이며 검사 대상은 cloudflare-site다.
4. 시험 커밋과 두 도메인의 revision.txt를 대조한다. 이 파일은 Actions 배포 시에만 만든다. CLI 수동 배포 시에는 운영 파일과 커밋 내용을 대조한다.

## 복구

자동 배포가 켜져 있으면 먼저 중지한다. `npx wrangler@4.170.0 deployments list`로 대상 Worker와 직전 정상 버전을 확인한다. 필요할 때만 `npx wrangler@4.170.0 rollback <버전-ID>`를 사용한다. 도메인 경로는 코드 롤백과 별도로 확인한다. 홈·프로젝트·영문·404를 두 도메인에서 재검증한 뒤 저장소에도 수정 커밋을 반영한다.
