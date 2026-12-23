# 방지송 · Jisong Bang

[한국어 홈페이지](https://jisong.dev/) · [English](https://jisong.dev/en/) · [日本語](https://jisong.dev/ja/) · [변경 기록](CHANGELOG.md) · [디자인 규칙](DESIGN.md) · [배포와 검색 관리](automation/README.md)

## 운영 인계 · 2026년 12월 13일

**운영 홈페이지는 기본 브랜치 `main`의 [site/](site/)와 [posts/](posts/)에서 수정한다.** 이전 작업 브랜치 [cloudflare-site](https://github.com/jsbang01357/jisong.dev/tree/cloudflare-site)는 전환 시점의 기록으로 남긴다.

기존 Streamlit 앱은 [legacy/streamlit/](legacy/streamlit/)에 보관한다. 이전 루트 구조가 필요하면 [legacy-streamlit 브랜치](https://github.com/jsbang01357/jisong.dev/tree/legacy-streamlit)를 별도 작업 폴더에서 사용한다. 예전 Cloud Build 설정은 현행 배포에 사용하지 않는다.

정적 페이지와 [글 Worker](posts/README.md)를 함께 운영한다. [검색 점검 보고서](SEO-AUDIT.md)에서 검증 기준을 확인한다.

글 Worker(`/posts/`, `/admin/`)가 제공하는 기능:

- 연재별 독립 페이지(`/posts/series/`, 영·일 경로 포함), 대표 글 상단 고정, 번역을 입력한 글만 `/en/posts/번호/`·`/ja/posts/번호/`로 공개
- `/posts/feed.json`으로 세 언어 홈에 최근 글을 띄우고, 대표작·연구·저서 상세 페이지와 글을 서로 연결
- 관리자 편집기: 브런치 가져오기, 예약 발행, 서버 자동저장(기기 간 이어쓰기), 조회수·유입 통계, 브라우저에서 비밀번호 변경
- 비공개 R2 버킷 `jisong-dev-backups`에 매일 03:00(KST) 스냅샷과 이미지 증분 백업

| 항목 | 인계 시점 상태 |
| --- | --- |
| 웹 변경 이력 | [최신 커밋](https://github.com/jsbang01357/jisong.dev/commits/main/site/) · [변경 기록](CHANGELOG.md) |
| 운영 환경 | Cloudflare Worker `jisong-dev-web` · [설정](wrangler.jsonc) |
| 주소 | [jisong.dev](https://jisong.dev/)는 Worker 경로, [www.jisong.dev](https://www.jisong.dev/)는 사용자 지정 도메인 |
| 공개 범위 | `site/`에서 정적 파일을 제공하고 Worker에서 공개 글만 렌더링한다. 기존 Pages 원본과 다른 서브도메인은 유지한다. |
| 자동화 | GitHub main 푸시로 Cloudflare 자동 배포가 시작된다. Actions는 검증만 수행한다. |
| 콘텐츠 | 3개 언어 정적 페이지 60개, 프로젝트 39개, 공개 저장소 연결 13개, 책·기획 10종, 브런치 매거진 5종 |
| 글 저장소 | SQLite Durable Object(글·버전·세션·이미지) + R2 일일 백업 |

## 수정할 곳

| 작업 | 파일과 확인 사항 |
| --- | --- |
| 소개와 대표작 | [한국어](site/index.html) · [영어](site/en/index.html) · [일본어](site/ja/index.html). 긴 에세이, 도서 표지와 사진집은 한국어 홈에만 추가했다. |
| 공통 UI | [공통 CSS](site/styles.css), [한국어 홈 CSS](site/home.css), [아이콘](site/icons.svg), [검색과 메뉴](site/site.js), [화면 테마](site/theme.js). 먼저 [디자인 규칙](DESIGN.md)을 읽는다. |
| 프로젝트 | [목록](site/projects/index.html), [카드 스타일](site/projects/gallery.css), [삽화](site/media/projects.svg). 세 언어의 프로젝트 ID와 홈 집계, 필터, 저장소 링크를 함께 확인한다. |
| 지송 책방 | [한국어](site/books/index.html) · [영어](site/en/books/index.html) · [일본어](site/ja/books/index.html). 표지와 순서, 항목 ID를 세 언어에서 맞춘다. 기획작은 가제와 소개만 싣고 원고는 올리지 않는다. 옛 책 자료 주소 `/writing/`은 [_redirects](site/_redirects)로 책방에 넘기고, 강의안은 [연락](site/contact/index.html)에 둔다. |
| 책과 지식 | [프로젝트](site/projects/index.html)의 도서 카드는 책방의 책·기획 순서와 표지를 따른다. 기획작은 책방의 해당 소개로 연결하고 매거진은 제외한다. |
| 이력서와 명함 | [이력서](site/cv/)의 언어별 HTML과 PDF, [명함](site/card/)의 QR 및 연락처를 대조한다. |
| 글 기능 | [공개 렌더링](posts/public.js), [연재](posts/series.js), [편집기](posts/editor.js)·[관리자 화면](posts/studio.js), [인증](posts/auth.js), [백업](posts/backup.js). 운영 방법은 [글 운영](posts/README.md). |
| 검색과 공유 | [한국어](site/search-ko.json) · [영어](site/search-en.json) · [일본어](site/search-ja.json) 색인은 Playwright와 Chrome 환경에서 `SEARCH_ONLY=1 node scripts/render.cjs`로 갱신한다. 새 경로는 `python3 scripts/seo.py`로 메타데이터와 [사이트맵](site/sitemap.xml)을 맞추고 `NEW_ONLY=1 node scripts/render.cjs`로 빠진 공유 이미지를 만든다. |

## 다음 작업 순서

저장소 루트에서 브랜치와 미커밋 변경을 확인한다. 아래 명령은 로컬 검사와 미리보기용이다. Python 3.10 이상과 Node.js가 필요하다.

```sh
git status -sb
git switch main
git fetch origin main
git rev-list --left-right --count HEAD...origin/main
python3 scripts/seo.py --check
python3 scripts/seo_audit.py
python3 scripts/check.py
python3 scripts/search_check.py
node --check site/site.js
node --check site/theme.js
python3 -m http.server 8000 --bind 127.0.0.1 --directory site
```

[로컬 미리보기](http://127.0.0.1:8000/)에서 320·390·768·1440px로 확인한다. 홈과 MedicalFrame 상세 페이지가 버튼 클래스를 공유하므로 좁은 화면에서 두 곳을 함께 본다. 언어 전환, 다크 모드, 검색 방향키와 Esc, 프로젝트 필터, PDF 링크도 확인한다.

운영 변경이 필요한 경우에만 검증한 커밋을 푸시하고 Wrangler 인증 및 대상 Worker를 확인한다. [배포 스크립트](scripts/publish.sh)는 외부 링크 검사 후 **실제로 운영에 배포**한다. Wrangler가 PATH에 없다면 `WRANGLER` 환경 변수에 실행 파일 경로를 지정한다.

```sh
git push origin main
sh scripts/publish.sh
python3 scripts/search_check.py --live
```

배포 후 양쪽 주소에서 변경한 페이지와 정적 파일을 확인한다. 스크립트가 배포 이후 검사에서 실패할 수도 있으므로 재실행 전에 현재 Worker 버전을 확인한다. 문서만 변경한 main 푸시도 자동 배포를 시작할 수 있다.

## 남은 작업

- 자동 배포는 Cloudflare에서 관리한다. [운영 안내](automation/README.md)를 따른다.
- 검색용 HTML과 메타데이터 검사는 통과했다. Google Search Console의 실제 색인과 ‘방지송’ 검색 순위는 미확인이다. 2026년 12월 26일 이후 재측정을 권장한다.
- 영어·일본어의 장문 소개, 연구 시각화 확장, 별도 디자인 시안 3종 비교는 미완료 항목이다. 현재 공통 디자인은 세 언어에 적용했다.
- 디자인 보조 스킬은 개발 기기에 설치했다. 사이트 실행과 배포에는 필요하지 않다. 개인 원고, 작업 메모, 인증 파일은 공개 저장소에 추가하지 않는다.
