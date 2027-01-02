"""Home floor plan: the wayfinding sign, first-floor plan and destination plate.

Run from the repository root after changing a room, a route or its wording:
    python3 scripts/floor-plan.py
It rewrites <section id="about" class="wayfinding"> in the three home pages and
the .room[data-room=...] positions in site/home.css. Rooms follow the menu order
and are plain links; site/floor.js only previews the route and the plate.
Plan units are SVG user units; one unit is 30 mm (scale 1:300), and walking
time assumes 1.2 m/s.
"""
import html
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOMES = {"ko": "site/index.html", "en": "site/en/index.html", "ja": "site/ja/index.html"}
VB = (-50, -60, 1300, 830)  # x, y, w, h

# id, room rect (x, y, w, h), route points from "you are here" (200, 640), href suffix
ROOMS = [
    ("intro",    (40, 410, 260, 310),  [(200, 640), (200, 540), (62, 540)],                 "#story"),
    ("writing",  (40, 40, 224, 290),   [(200, 640), (200, 370), (150, 370), (150, 192)],     "posts/"),
    ("work",     (264, 40, 224, 290),  [(200, 640), (200, 370), (380, 370), (380, 250)],     "work/"),
    ("projects", (600, 40, 336, 290),  [(200, 640), (200, 370), (770, 370), (770, 196)],     "projects/"),
    ("research", (936, 40, 224, 290),  [(200, 640), (200, 370), (1050, 370), (1050, 236)],   "research/"),
    ("books",    (488, 410, 224, 310), [(200, 640), (200, 370), (600, 370), (600, 530)],     "books/"),
    ("channel",  (712, 410, 224, 310), [(200, 640), (200, 370), (820, 370), (820, 530)],     "sns/"),
    ("cv",       (936, 410, 224, 310), [(200, 640), (200, 370), (1050, 370), (1050, 520)],   "cv/"),
    ("contact",  (300, 410, 188, 310), [(200, 640), (200, 370), (390, 370), (390, 456)],     "contact/"),
    ("card",     (214, 592, 80, 108),  [(200, 640), (250, 640)],                             "card/"),
]
DEFAULT = "work"

TEXT = {
    "ko": {
        "prefix": "/",
        "tag": "안내도", "here": "현위치 · 1층 로비",
        "h1": "안녕하세요. 방지송입니다.",
        "role": '<a href="/work/medicalframe/">MedicalFrame 대표</a>&nbsp;· 건국대학교 의학 과정 재학',
        "question": "공간의 도면에서,<br>진료의 구조로.",
        "intro": '고려대학교 건축사회환경공학 공학사(2022)를 마치고 건국대학교 의학 과정(2027년 2월 졸업 예정)에 재학 중이며, 2026년 설립한 MedicalFrame 대표로 진료 기록 검토 도구와 <a href="/research/">EstroFrame 약동학 연구</a>(AsiaPATH 2026 채택), 39개 프로젝트와 <a href="/posts/">글</a>을 만듭니다.',
        "photo": "방지송 프로필 사진",
        "byline": '<a href="/work/">대표작 보기 →</a><span aria-hidden="true">·</span><a href="/cv/">이력서</a><span aria-hidden="true">·</span><a href="/contact/">협업·강의·연구 문의</a>',
        "proof": [
            ("MedicalFrame", "임상 AI 창업자 · 대표"),
            ("EstroFrame", "Zenodo DOI · AsiaPATH"),
            ("39 Projects", "6권 집필 · 오픈소스"),
        ],
        "scroll": "아래로 내려 전체 메뉴와 이야기 보기 ↓",
        "floor": "1층 평면도", "scale": "축척 1:300 · 치수 단위 mm",
        "key": ["현위치", "안내 경로", "방문객", "기둥", "구조 그리드"],
        "hint": "방을 가리키면 현위치에서 가는 길이 보이고, 누르면 들어갑니다.",
        "hint_touch": "방을 누르면 들어갑니다.",
        "tools": '<div class="stage-tools" data-nosnippet><button type="button" data-search-open><svg class="icon" aria-hidden="true" width="20" height="20"><use href="/icons.svg#search"/></svg>검색</button><select data-stage-mode aria-label="화면 테마"><option value="auto">시스템</option><option value="light">라이트</option><option value="dark">다크</option></select><div class="locales" role="group" aria-label="언어 선택"><a href="/" lang="ko" hreflang="ko" aria-current="true">한국어</a><a href="/en/" lang="en" hreflang="en" data-switch>EN</a><a href="/ja/" lang="ja" hreflang="ja" data-switch>JA</a></div></div>',
        "plate": "목적지",
        "exit": "비상구", "entrance": "출입구", "youarehere": "현위치",
        "walk": lambda m, s: f"현위치에서 {m}m · 걸어서 약 {s}초",
        "rooms": {
            "intro": ("로비", "소개", "토목공학을 공부하다가 의대에 왔습니다. 병원 실습을 하다가 프로그램을 만들었습니다.", "지금 계신 곳", "이야기 이어 읽기 ↓"),
            "writing": ("열람실", "글", "브런치에 쓴 에세이와 연재를 모았습니다. 《재수는 없다고 다짐했다》도 여기서 읽을 수 있습니다.", "에세이 · 연재 · 브런치", "글 읽기 →"),
            "work": ("전시실", "대표작", "MedicalFrame, EstroFrame, CleanText, jisong.dev 4대 엔지니어링 사례를 걸어 두었습니다.", "케이스 스터디 · 공개 데모 · FAQ", "대표작 보기 →"),
            "projects": ("작업실", "프로젝트", "병원과 연구, 건강과 생활, 의료 데이터, 책, 게임과 사진까지 만든 것을 펼쳐 두었습니다.", "분야별 필터 · GitHub 공개 코드", "프로젝트 보기 →"),
            "research": ("연구실", "연구", "수술 전 에스트라디올 투약을 멈춘 뒤의 농도 변화를 1-구획 Bateman 모델로 살폈습니다.", "Zenodo DOI · AsiaPATH 2026", "연구 보기 →"),
            "books": ("서가", "지송 책방", "《가능성의 부채》, 《어떻게 딸깍할 것인가》처럼 의학과 개발, AI 이야기를 책으로 묶습니다.", "책 · 기획 · 브런치 매거진", "책방 둘러보기 →"),
            "channel": ("방송실", "채널", "브런치에는 긴 글을, 쓰레드에는 짧은 생각을, LinkedIn에는 창업과 연구 소식을 올립니다.", "브런치 · 쓰레드 · LinkedIn · GitHub", "채널 보기 →"),
            "cv": ("기록실", "이력서", "고려대 건축사회환경공학 공학사부터 건국대 의학 과정, MedicalFrame 창업까지의 기록입니다.", "PDF 다운로드 · 인쇄", "이력서 보기 →"),
            "contact": ("안내", "연락", "연구, 강의, 협업 문의를 받습니다. 어떤 일을 함께하고 싶은지 먼저 알려 주세요.", "me@jisong.dev", "문의하기 →"),
            "card": ("명함대", "명함", "연락처와 링크를 한 장에 담았습니다. 연락처 저장 버튼으로 주소록에 바로 넣을 수 있습니다.", "jisong.dev/card", "명함 받기 →"),
        },
    },
    "en": {
        "prefix": "/en/",
        "tag": "Directory", "here": "You are here · Lobby, 1F",
        "h1": "Hello, I’m Jisong Bang.",
        "role": '<a href="/en/work/medicalframe/">Founder, MedicalFrame</a>&nbsp;· Medical student, Konkuk University',
        "question": "From architectural blueprints<br>to clinical structure.",
        "intro": 'After earning a B.S. in architectural engineering at Korea University (2022), I am studying medicine at Konkuk University (expected Feb 2027) and lead MedicalFrame (founded 2026), building clinical documentation review tools, <a href="/en/research/">EstroFrame pharmacokinetic research</a> (AsiaPATH 2026), 39 projects, and <a href="/en/posts/">essays</a>.',
        "photo": "Portrait of Jisong Bang",
        "byline": '<a href="/en/work/">Selected work →</a><span aria-hidden="true">·</span><a href="/en/cv/">CV</a><span aria-hidden="true">·</span><a href="/en/contact/">Contact</a>',
        "proof": [
            ("MedicalFrame", "Clinical AI Founder & CEO"),
            ("EstroFrame", "Zenodo DOI · AsiaPATH"),
            ("39 Projects", "6 Books · Open Code"),
        ],
        "scroll": "Scroll down for navigation, story & posts ↓",
        "floor": "First floor plan", "scale": "Scale 1:300 · dimensions in mm",
        "key": ["You are here", "Route", "Visitors", "Columns", "Structural grid"],
        "hint": "Point to a room to see the way from here; select it to go in.",
        "hint_touch": "Tap a room to go in.",
        "tools": '<div class="stage-tools" data-nosnippet><button type="button" data-search-open><svg class="icon" aria-hidden="true" width="20" height="20"><use href="/icons.svg#search"/></svg>Search</button><select data-stage-mode aria-label="Color scheme"><option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option></select><div class="locales" role="group" aria-label="Language"><a href="/" lang="ko" hreflang="ko" data-switch>한국어</a><a href="/en/" lang="en" hreflang="en" aria-current="true">EN</a><a href="/ja/" lang="ja" hreflang="ja" data-switch>JA</a></div></div>',
        "plate": "Destination",
        "exit": "EXIT", "entrance": "Entrance", "youarehere": "You are here",
        "walk": lambda m, s: f"{m} m from here · about {s} s on foot",
        "rooms": {
            "intro": ("Lobby", "About", "From civil engineering to medical school, where clinical rotations led me to build software.", "You are here", "Keep reading ↓"),
            "writing": ("Reading Room", "Posts", "Essays and series I first wrote on Brunch, mostly in Korean.", "Essays · Series · Brunch", "Read posts →"),
            "work": ("Gallery", "Work", "MedicalFrame, EstroFrame, CleanText, and jisong.dev: four flagship engineering case studies.", "Case studies · Public demo · FAQ", "See my work →"),
            "projects": ("Workshop", "Projects", "Everything I’ve built, from hospital and research tools to health, data, books, games and photos.", "Filter by field · Open code on GitHub", "See projects →"),
            "research": ("Lab", "Research", "A 1-compartment Bateman pharmacokinetic model of serum estradiol and perioperative cessation.", "Zenodo DOI · AsiaPATH 2026", "See research →"),
            "books": ("Shelves", "Jisong’s Bookshop", "Books on medicine, software and AI, including The Debt of Possibility and How Should We Click?", "Books · Plans · Brunch magazines", "Browse the shop →"),
            "channel": ("On Air", "Social", "Long essays on Brunch, short notes on Threads, and company and research news on LinkedIn.", "Brunch · Threads · LinkedIn · GitHub", "See channels →"),
            "cv": ("Records", "CV", "From civil engineering at Korea University to medical school at Konkuk and founding MedicalFrame.", "PDF download · Print", "See my CV →"),
            "contact": ("Info Desk", "Contact", "Research, speaking and collaboration inquiries. Tell me what you’d like to work on together.", "me@jisong.dev", "Get in touch →"),
            "card": ("Card Stand", "Card", "Contact details and links on one card. Save contact adds them straight to your phone.", "jisong.dev/card", "Get my card →"),
        },
    },
    "ja": {
        "prefix": "/ja/",
        "tag": "案内図", "here": "現在地 · 1階ロビー",
        "h1": "こんにちは、Jisong Bangです。",
        "role": '<a href="/ja/work/medicalframe/">MedicalFrame 代表</a>&nbsp;· 建国大学校 医学課程 在学',
        "question": "空間の図面から、<br>診療の構造へ。",
        "intro": '高麗大学校で建築社会環境工学を修了(2022)し、建国大学校の医学課程(2027年2月卒業予定)に在学しながら、2026年創業のMedicalFrame代表として診療記録レビューツール、<a href="/ja/research/">EstroFrame薬物動態研究</a>(AsiaPATH 2026採択)、39件のプロジェクトと<a href="/ja/posts/">記事</a>を制作しています。',
        "photo": "Jisong Bangのプロフィール写真",
        "byline": '<a href="/ja/work/">代表作を見る →</a><span aria-hidden="true">·</span><a href="/ja/cv/">履歴書</a><span aria-hidden="true">·</span><a href="/ja/contact/">お問い合わせ</a>',
        "proof": [
            ("MedicalFrame", "医療AI創業者・CEO"),
            ("EstroFrame", "Zenodo DOI · AsiaPATH"),
            ("39 Projects", "6冊執筆・公開コード"),
        ],
        "scroll": "下にスクロールしてメニューとストーリーを見る ↓",
        "floor": "1階平面図", "scale": "縮尺 1:300 · 寸法単位 mm",
        "key": ["現在地", "案内ルート", "来館者", "柱", "通り芯"],
        "hint": "部屋を指すと現在地からの道順が表示され、押すとその部屋に入ります。",
        "hint_touch": "部屋を押すと入れます。",
        "tools": '<div class="stage-tools" data-nosnippet><button type="button" data-search-open><svg class="icon" aria-hidden="true" width="20" height="20"><use href="/icons.svg#search"/></svg>検索</button><select data-stage-mode aria-label="表示テーマ"><option value="auto">自動</option><option value="light">ライト</option><option value="dark">ダーク</option></select><div class="locales" role="group" aria-label="言語"><a href="/" lang="ko" hreflang="ko" data-switch>한국어</a><a href="/en/" lang="en" hreflang="en" data-switch>EN</a><a href="/ja/" lang="ja" hreflang="ja" aria-current="true">JA</a></div></div>',
        "plate": "目的地",
        "exit": "非常口", "entrance": "出入口", "youarehere": "現在地",
        "walk": lambda m, s: f"現在地から{m}m · 徒歩約{s}秒",
        "rooms": {
            "intro": ("ロビー", "自己紹介", "土木工学を学んでから医学部に来ました。病院実習でプログラムを、薬物動態の授業でシミュレーターを作りました。", "現在地", "続きを読む ↓"),
            "writing": ("閲覧室", "記事", "Brunchに書いたエッセイと連載を集めました。記事は主に韓国語です。", "エッセイ · 連載 · Brunch", "記事を読む →"),
            "work": ("展示室", "代表作", "MedicalFrame、EstroFrame、CleanText、jisong.devの4大エンジニアリング事例を掛けています。", "事例 · 公開デモ · よくある質問", "代表作を見る →"),
            "projects": ("作業室", "プロジェクト", "病院と研究、健康と生活、医療データ、本、ゲームや写真まで、作ったものを広げています。", "分野で絞り込み · GitHub公開コード", "プロジェクトを見る →"),
            "research": ("研究室", "研究", "術前のエストラジオール休薬と濃度推移を1コンパートメントBatemanモデルで解析しました。", "Zenodo DOI · AsiaPATH 2026", "研究を見る →"),
            "books": ("書架", "ジソン書店", "『可能性の負債』『どう「クリック」するか』など、医学と開発、AIの話を本にまとめています。", "本 · 企画 · Brunchマガジン", "書店をのぞく →"),
            "channel": ("放送室", "SNS", "長い文章はBrunch、短い考えはThreads、創業と研究の知らせはLinkedInに載せています。", "Brunch · Threads · LinkedIn · GitHub", "SNSを見る →"),
            "cv": ("記録室", "履歴書", "高麗大学校の工学士から、建国大学校の医学課程、MedicalFrame創業までの記録です。", "PDFダウンロード · 印刷", "履歴書を見る →"),
            "contact": ("案内", "お問い合わせ", "研究・講演・協業のご相談を受け付けています。まず一緒にしたいことをお知らせください。", "me@jisong.dev", "問い合わせる →"),
            "card": ("名刺台", "名刺", "連絡先とリンクを一枚にまとめました。「連絡先を保存」でそのまま電話帳に入れられます。", "jisong.dev/card", "名刺を受け取る →"),
        },
    },
}


def walk_len(points):
    return sum(abs(b[0] - a[0]) + abs(b[1] - a[1]) for a, b in zip(points, points[1:]))


def js_round(value):
    return math.floor(value + 0.5)


def route_d(points):
    return "M" + " L".join(f"{x} {y}" for x, y in points)


def pct(v, origin, size):
    return f"{(v - origin) / size * 100:.3f}%"


def circle(cx, cy, r):
    return f"M{cx - r} {cy}a{r} {r} 0 1 0 {2 * r} 0a{r} {r} 0 1 0 {-2 * r} 0"


def svg(t):
    xs, ys = [40, 264, 488, 712, 936, 1160], [40, 330, 410, 720]
    grid = " ".join([f"M{x} 8V738" for x in xs] + [f"M-12 {y}H1178" for y in ys])
    cols = " ".join(f"M{x - 8} {y - 8}h16v16h-16z" for x in xs for y in ys)
    treads = " ".join(f"M494 {y}H538" for y in range(74, 311, 14))
    chairs = " ".join([circle(cx, cy, 6) for cx in (92, 122, 152, 182, 212) for cy in (120, 174, 210, 264)]
                      + [circle(cx, cy, 8) for cx in (668, 768, 868) for cy in (178, 268)]
                      + [circle(cx, 206, 7) for cx in (996, 1030, 1064)]
                      + [circle(cx, 644, 7) for cx in (990, 1042)])
    books = " ".join(f"M{x} {y}v12" for y in (490, 560, 620, 676) for x in range(518, 690, 9))
    drawers = " ".join(f"M1112 {y}H1152" for y in range(473, 704, 33))
    default_pts = ROOMS_BY_ID[DEFAULT][2]
    ex, ey = default_pts[-1]
    return f'''<svg class="floor-svg" viewBox="{' '.join(map(str, VB))}" aria-hidden="true" focusable="false">
<rect class="f-paper" x="40" y="40" width="1120" height="680"/>
<rect class="f-hall" x="40" y="330" width="1120" height="80"/>
<rect class="f-lobby" x="40" y="410" width="260" height="310"/>
<path class="f-grid" d="{grid}"/>
<path class="f-dim" d="M40 -36H1160M40 -44V-28M264 -44V-28M488 -44V-28M712 -44V-28M936 -44V-28M1160 -44V-28"/>
<g class="f-dimtext"><text x="152" y="-43">6,720</text><text x="376" y="-43">6,720</text><text x="600" y="-43">6,720</text><text x="824" y="-43">6,720</text><text x="1048" y="-43">6,720</text></g>
<g class="f-bubble">{''.join(f'<circle cx="{x}" cy="-6" r="14"/>' for x in xs)}{''.join(f'<circle cx="-26" cy="{y}" r="14"/>' for y in ys)}</g>
<g class="f-bubbletext">{''.join(f'<text x="{x}" y="-6">{i}</text>' for i, x in enumerate(xs, 1))}{''.join(f'<text x="-26" y="{y}">{c}</text>' for c, y in zip('ABCD', ys))}</g>
<g class="f-furn">
<rect x="72" y="130" width="160" height="34" rx="3"/><rect x="72" y="220" width="160" height="34" rx="3"/>
<rect x="330" y="196" width="96" height="26" rx="4"/>
<rect x="494" y="60" width="44" height="262"/><path d="{treads}M516 296V96M508 108L516 92 524 108"/>
<rect x="550" y="62" width="44" height="64"/><path d="M550 62L594 126M594 62L550 126"/>
<rect x="550" y="140" width="44" height="64"/><path d="M550 140L594 204M594 140L550 204"/>
<rect x="632" y="130" width="72" height="34" rx="3"/><rect x="732" y="130" width="72" height="34" rx="3"/><rect x="832" y="130" width="72" height="34" rx="3"/>
<rect x="632" y="220" width="72" height="34" rx="3"/><rect x="732" y="220" width="72" height="34" rx="3"/><rect x="832" y="220" width="72" height="34" rx="3"/>
<path d="M924 84V250" stroke-width="4"/>
<rect x="1118" y="58" width="34" height="250" rx="2"/><circle cx="1135" cy="110" r="9"/>
<rect x="976" y="150" width="108" height="42" rx="3"/><rect x="946" y="268" width="64" height="32" rx="2"/><path d="M1008 158V180M1000 182H1018M1008 162L1018 156"/>
<rect x="214" y="520" width="78" height="20" rx="3"/><rect x="214" y="556" width="78" height="20" rx="3"/>
<rect x="230" y="628" width="48" height="30" rx="3"/><path d="M238 636h14M238 644h22"/>
<circle cx="72" cy="686" r="15"/><circle cx="72" cy="686" r="6"/>
<path d="M354 522Q394 474 434 522" stroke-width="10" stroke-linecap="round"/>
<rect x="510" y="490" width="180" height="12"/><rect x="510" y="560" width="180" height="12"/><rect x="510" y="620" width="180" height="12"/><rect x="510" y="676" width="180" height="12"/>
<path d="{books}" stroke-width="1.2"/>
<path d="M762 594L746 640M762 594L778 640M762 594V644"/><rect x="744" y="570" width="36" height="24" rx="3"/><rect x="780" y="576" width="12" height="12" rx="2"/>
<rect x="820" y="600" width="96" height="40" rx="3"/><circle cx="846" cy="590" r="5"/><circle cx="890" cy="590" r="5"/>
<rect x="866" y="430" width="56" height="22" rx="4"/>
<rect x="1112" y="440" width="40" height="264" rx="2"/><path d="{drawers}"/>
<rect x="968" y="574" width="96" height="56" rx="3"/>
</g>
<path class="f-chair" d="{chairs}"/>
<g class="f-furnfill"><path d="M652 135h32v5h-32zM752 135h32v5h-32zM852 135h32v5h-32zM652 225h32v5h-32zM752 225h32v5h-32zM852 225h32v5h-32z"/><text x="894" y="446">ON AIR</text></g>
<path class="f-ink" d="M268 130h8v50h-8zM268 210h8v50h-8zM476 130h8v50h-8zM476 210h8v50h-8zM45 486h8v96h-8z{cols}"/>
<path class="f-wall f-outer" d="M40 40H1160M40 40V720M1160 40V345M1160 395V720M40 720H150M250 720H1160"/>
<path class="f-wall" d="M40 330H130M170 330H360M400 330H492M540 330H556M588 330H750M790 330H1030M1070 330H1160M40 410H100M270 410H350M430 410H580M620 410H800M840 410H1030M1070 410H1160M264 40V330M488 40V330M544 40V330M600 40V330M936 40V330M300 410V720M488 410V720M712 410V720M936 410V720"/>
<path class="f-door" d="M130 330V290M130 290A40 40 0 0 1 170 330M360 330V290M360 290A40 40 0 0 1 400 330M750 330V290M750 290A40 40 0 0 1 790 330M1030 330V290M1030 290A40 40 0 0 1 1070 330M580 410V450M580 450A40 40 0 0 0 620 410M800 410V450M800 450A40 40 0 0 0 840 410M1030 410V450M1030 450A40 40 0 0 0 1070 410M150 720V670M150 670A50 50 0 0 1 200 720M250 720V670M250 670A50 50 0 0 0 200 720M1160 345H1210M1210 345A50 50 0 0 1 1160 395"/>
<path class="f-door" d="M556 330H588" stroke-width="4"/>
<rect class="f-exit" x="1172" y="312" width="72" height="28" rx="4"/>
<text class="f-exittext" x="1208" y="326">{t["exit"]}</text>
<text class="f-label" x="200" y="752">{t["entrance"]}</text>
<circle class="f-compass" cx="1212" cy="120" r="22"/><path class="f-ink" d="M1212 100L1222 130 1212 123 1202 130Z"/><text class="f-label" x="1212" y="164">N</text>
<path class="f-ink" d="M960 742h100v8h-100z"/><rect class="f-scale" x="1060" y="742" width="100" height="8"/>
<g class="f-small"><text x="960" y="767">0</text><text x="1060" y="767">3</text><text x="1160" y="767">6 m</text></g>
<g class="f-people f-walk">
<circle cx="186" cy="712" r="8"><animateMotion dur="3.6s" begin="0.3s" fill="freeze" path="M0 0V-332H-36V-450"/></circle>
<circle cx="206" cy="712" r="8"><animateMotion dur="4.2s" begin="0.6s" fill="freeze" path="M0 0V-324H394V-177"/></circle>
<circle cx="196" cy="712" r="8"><animateMotion dur="4.4s" begin="0.2s" fill="freeze" path="M0 0V-350H574V-422H624"/></circle>
</g>
<g class="f-people f-still"><circle cx="150" cy="262" r="8"/><circle cx="600" cy="535" r="8"/><circle cx="820" cy="290" r="8"/></g>
<circle class="f-staff" cx="394" cy="548" r="8"/>
<g class="route is-drawn">
<path class="route-line" d="{route_d(default_pts)}" pathLength="1"/>
<path class="route-ants" d="{route_d(default_pts)}" pathLength="1"/>
<circle class="route-end" cx="{ex}" cy="{ey}" r="14"/>
</g>
<circle class="f-pulse" cx="200" cy="640" r="12"/>
<circle class="f-here" cx="200" cy="640" r="11"/>
<text class="f-heretext" x="182" y="628">{t["youarehere"]}</text>
</svg>'''


ROOMS_BY_ID = {r[0]: r for r in ROOMS}


def esc(value):
    return html.escape(value, quote=True)


def hero(lang):
    t = TEXT[lang]
    rooms_html, stops_html = [], []
    for rid, (x, y, w, h), pts, href in ROOMS:
        name, menu, desc, meta, cta = t["rooms"][rid]
        length = walk_len(pts)
        meters = max(1, js_round(length * 0.03))
        secs = max(2, js_round(length * 0.03 / 1.2))
        url = href if href.startswith("#") else t["prefix"] + href
        active = ' data-active=""' if rid == DEFAULT else ""
        small = " room-small" if rid == "card" else ""
        rooms_html.append(
            f'<a class="room{small}" href="{url}" data-room="{rid}" data-route="{route_d(pts)}"{active}>'
            f'<b>{esc(name)}</b> <span>{esc(menu)}</span></a>')
        stops_html.append(
            f'<div class="plate-stop" data-for="{rid}"{active}>'
            f'<div class="plate-head"><p class="plate-name"><strong>{esc(name)}</strong> <span>{esc(menu)}</span></p>'
            f'<p class="plate-walk" data-nosnippet>{esc(t["walk"](meters, secs))}</p></div>'
            f'<div class="plate-body"><p class="plate-desc">{esc(desc)}</p><p class="plate-meta">{esc(meta)}</p></div>'
            f'<a class="plate-go" href="{url}">{esc(cta)}</a></div>')
    key_icons = [
        '<svg width="16" height="16" viewBox="0 0 16 16"><circle class="k-here" cx="8" cy="8" r="6"/></svg>',
        '<svg width="26" height="16" viewBox="0 0 26 16"><path class="k-route" d="M3 8H23"/></svg>',
        '<svg width="16" height="16" viewBox="0 0 16 16"><circle class="k-ink" cx="8" cy="8" r="5"/></svg>',
        '<svg width="16" height="16" viewBox="0 0 16 16"><rect class="k-ink" x="3" y="3" width="10" height="10"/></svg>',
        '<svg width="26" height="16" viewBox="0 0 26 16"><path class="k-grid" d="M2 8H24"/></svg>',
    ]
    keys = "".join(f"<li>{icon}{esc(label)}</li>" for icon, label in zip(key_icons, t["key"]))
    walker = ('<svg class="sign-walker" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">'
              '<circle cx="14.5" cy="4" r="2.2"/><path d="M9 9.5 13.5 7.5l3 3.2 3.5.6M13.5 7.5 11.6 14l4 3.2V22M11.6 14 8.8 17.6H4.5"/></svg>')
    proof = "".join(f"<div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>" for k, v in t["proof"])
    return f'''<section id="about" class="wayfinding" aria-labelledby="profile-name">
          {t["tools"]}
          <div class="way">
            <div class="sign">
              <p class="sign-tags" data-nosnippet><span class="sign-chip">{walker}{t["tag"]}</span><span class="sign-here"><i aria-hidden="true"></i>{t["here"]}</span></p>
              <header class="sign-id"><img class="sign-photo" src="/media/jisong-hero-480.webp" srcset="/media/jisong-hero-480.webp 480w, /media/jisong-hero.webp 900w" sizes="(min-width: 1160px) 460px, 100vw" width="900" height="1125" fetchpriority="high" alt="{t["photo"]}"><div><h1 id="profile-name">{t["h1"]}</h1><p class="sign-role">{t["role"]}</p></div></header>
              <p class="sign-question">{t["question"]}</p>
              <p class="sign-intro">{t["intro"]}</p>
              <p class="sign-byline">{t["byline"]}</p>
              <dl class="sign-proof">{proof}</dl>
            </div>
            <figure class="floor">
              <figcaption class="floor-head"><b>{t["floor"]}</b><span>{t["scale"]}</span></figcaption>
              <div class="floor-plan" data-floor>
                {svg(t)}
                {chr(10).join("                " + r for r in rooms_html).lstrip()}
              </div>
              <div class="floor-foot" data-nosnippet><ul class="floor-key" aria-hidden="true">{keys}</ul><p class="hint-point">{t["hint"]}</p><p class="hint-touch">{t["hint_touch"]}</p></div>
            </figure>
            <div class="plate" data-plate>
              <p class="plate-label">{t["plate"]}</p>
              <div class="plate-stops">
                {chr(10).join("                " + r for r in stops_html).lstrip()}
              </div>
            </div>
          </div>
          <p class="hero-scroll" data-nosnippet><a href="#story">{esc(t["scroll"])}</a></p>
        </section>'''


def css():
    x0, y0, w0, h0 = VB
    lines = []
    for rid, (x, y, w, h), _, _ in ROOMS:
        lines.append(f'.room[data-room={rid}]{{left:{pct(x + 5, x0, w0)};top:{pct(y + 5, y0, h0)};'
                     f'width:{pct(w - 10, 0, w0)};height:{pct(h - 10, 0, h0)}}}')
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    for lang, rel in HOMES.items():
        path = ROOT / rel
        page = path.read_text()
        start = page.index('<section id="about" class="wayfinding"')
        end = page.index("</section>", start) + len("</section>")
        path.write_text(page[:start] + hero(lang) + page[end:])
    sheet_path = ROOT / "site/home.css"
    sheet = sheet_path.read_text()
    rooms = re.compile(r"(?:^\.room\[data-room=\w+\]\{[^\n]*\}\n)+", re.M)
    if len(rooms.findall(sheet)) != 1:
        raise SystemExit("site/home.css: expected one block of .room[data-room] rules")
    sheet_path.write_text(rooms.sub(lambda _: css(), sheet, count=1))
    print(f"{len(HOMES)} homes, {len(ROOMS)} rooms")
