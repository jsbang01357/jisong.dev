# 글 운영

## 로컬 확인

Node 22, npm, Wrangler 4.170 기준. 저장소 루트에서 아래 순서로 실행한다.

```sh
npm ci
sh posts/preview.sh
```

- 로컬 미리보기는 127.0.0.1:8792에만 바인딩한다. 이 주소의 /admin/은 로그인 없이 열리므로 외부에 터널로 공유하지 않는다.
- 별도 터미널에서 `node posts/import.js "브런치 파일 경로" http://127.0.0.1:8792` 또는 관리자 화면에서 HTML을 가져온다. 주소를 생략하면 검증만 한다.
- `PORT=8792 python3 posts/verify.py`로 공개 본문·검색 3종·RSS·사이트맵·관리자 전용 이미지와 원본 해시를 검사한다. `npm test`로 인증 기본 거부와 본문 허용 목록을 검사한다.
- 서버 데이터는 .private/preview에 남는다. 운영 서버와 동기화하지 않는다. 원고와 백업은 site/에 두지 않는다.

## 운영

- SQLite Durable Object 하나에 글, 버전, 로그인 세션과 이미지 조각을 저장한다. 이름과 마이그레이션 태그를 보존한다. 공개는 서버 시각 기준이다. 원고와 이미지는 Git에 포함하지 않는다.
- 수동 복구는 `npm ci` 후 `sh scripts/publish.sh`를 사용한다. `node posts/config.cjs --production`으로 생성한 wrangler.production.json에 Worker 진입점과 저장소 바인딩이 있다. 기본 wrangler.jsonc가 운영 설정의 원본이다. main에 푸시하면 Cloudflare가 자동으로 배포하므로 수동 배포를 중복 실행하지 않는다.
- 최초 계정 등록 및 비밀번호 변경은 빌드·테스트 후 `python3 posts/deploy_login.py`를 실행한다. 입력하는 이메일과 임의 키, HMAC 검증값을 Worker Secrets로 함께 배포한다. 키 교체 시 이전 세션은 무효가 된다. 비밀번호를 명령행 인수나 파일에 넣지 않는다.
- 관리자 로그인은 https://jisong.dev/admin/ 에서만 허용한다. 세션은 최대 8시간이다. 로그인 실패가 반복되면 10분간 제한될 수 있다. 자동 저장은 로그아웃 뒤에도 브라우저에 남으므로 개인 기기에서만 편집한다.
- 관리자 화면의 브런치 가져오기는 확인 시 발행일이 지난 글을 즉시 공개한다. 기존 원문 번호는 건너뛴다. 최초 번호는 날짜순으로 생성되고 이후 고정된다.
- 배포 후 https://jisong.dev/posts/ 와 https://jisong.dev/rss.xml 및 https://jisong.dev/sitemap.xml 을 확인한다. 검색엔진의 실제 색인 여부는 Search Console에서 별도로 확인한다.

## 편집

- 자동 저장은 현재 브라우저의 localStorage에 남는다. 기기를 옮길 때는 임시저장을 사용한다. 공개 글에서 발행 취소를 누르면 공개가 중단된다.
- 예약은 한국 시간으로 입력하고 UTC로 저장한다. 조회 시 서버 시각과 비교하므로 별도 크론이 필요 없다. RSS 리더와 검색엔진은 다음 수집 시 반영한다.
- Markdown 변환 시 HTML 전용 서식이 달라질 수 있다. 원문 형식을 유지하려면 미리보기 후 저장한다. 이미지 업로드는 건당 최대 10 MiB다.
- 이전 버전은 편집기에 불러온 뒤 다시 저장한다. 백업 ZIP에는 글·버전 JSON과 삽화가 포함된다. 미공개 자료이므로 외부에 공유하지 않는다.
