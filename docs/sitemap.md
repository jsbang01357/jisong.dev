# jisong.dev 사이트맵

2026년 12월 22일 정적 사이트맵 기준. 한국어·영어·일본어 각 22개로 총 66개다. 개별 글과 연재는 Worker가 추가한다. 아래는 한국어 경로이며 영어는 `/en/`, 일본어는 `/ja/` 아래에서 같은 구조를 제공한다.

```mermaid
flowchart LR
    Home["소개 /"]
    Home --> Posts["글 /posts/"]
    Posts --> Now["요즘 /now/"]
    Home --> Work["대표작 /work/"]
    Home --> Projects["프로젝트 /projects/"]
    Home --> Research["연구 /research/"]
    Home --> Library["지송 책방 /books/"]
    Library --> Materials["책 자료와 강의안 /writing/"]
    Home --> Social["채널 /sns/"]
    Home --> CV["이력서 /cv/"]
    Home --> Contact["연락 /contact/"]
    Home --> Card["명함 /card/"]
    Now -.-> Cat["춘식이 /choonsik/"]
    Work --> Medical["MedicalFrame /work/medicalframe/"]
    Work --> Clean["CleanText /work/cleantext/"]
    Work --> Clinic["백만 외래 보기 /work/clinic/"]
    Work --> Bible["BibleFrame /work/bibleframe/"]
    Research --> Estro["EstroFrame /research/estroframe/"]
    Library --> CNC["코니춘 /writing/cnc/"]
    Library --> MES["의세계 /writing/mes/"]
    Library --> MHM["나는 딴 돈의 절반만 가져가 /writing/mhm/"]
    Library --> KMLE["KMLE 정리본 /writing/kmle/"]
    classDef demo fill:#e7f2ff,stroke:#0066e6,color:#10233f
    class Medical,Clean,Clinic,Bible,Estro demo
```

소개를 포함한 열 개는 공통 메뉴에서 바로 이동한다. 아래에 연결된 페이지는 해당 본문의 링크에서 연다. 파란색은 체험이 있는 페이지다. 점선은 URL 경로가 독립된 춘식이 페이지로 연결되는 링크다.

[운영 sitemap.xml](https://jisong.dev/sitemap.xml)
