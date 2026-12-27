export const PORTFOLIO_WORKS = {
  "work/medicalframe/": {
    ko: { title: "MedicalFrame", kind: "대표작" },
    en: { title: "MedicalFrame", kind: "Selected Work" },
    ja: { title: "MedicalFrame", kind: "代表作" },
  },
  "work/cleantext/": {
    ko: { title: "CleanText", kind: "대표작" },
    en: { title: "CleanText", kind: "Selected Work" },
    ja: { title: "CleanText", kind: "代表作" },
  },
  "work/jisong-dev/": {
    ko: { title: "jisong.dev 아키텍처", kind: "대표작" },
    en: { title: "jisong.dev Architecture", kind: "Selected Work" },
    ja: { title: "jisong.dev アーキテクチャ", kind: "代表作" },
  },
  "work/clinic/": {
    ko: { title: "백만 외래 보기", kind: "대표작" },
    en: { title: "Million Outpatients", kind: "Selected Work" },
    ja: { title: "百万外来診療", kind: "代表作" },
  },
  "work/bibleframe/": {
    ko: { title: "BibleFrame", kind: "대표작" },
    en: { title: "BibleFrame", kind: "Selected Work" },
    ja: { title: "BibleFrame", kind: "代表作" },
  },
  "research/estroframe/": {
    ko: { title: "EstroFrame 연구", kind: "연구" },
    en: { title: "EstroFrame Research", kind: "Research" },
    ja: { title: "EstroFrame 研究", kind: "研究" },
  },
  "writing/mes/": {
    ko: { title: "《의세계에 전생한 공학자는 자꾸 모델을 만든다》", kind: "저서" },
    en: { title: "An Engineer Reborn in Medicine Keeps Building Models", kind: "Book" },
    ja: { title: "『医学の世界に転生したエンジニアはモデルを作り続ける』", kind: "著書" },
  },
  "writing/cnc/": {
    ko: { title: "《Codex, 니 이름은 이제부터 춘식이야》", kind: "저서" },
    en: { title: "Codex, I’m Calling You Choonsik Now", kind: "Book" },
    ja: { title: "『Codex、今日から君はチュンシクだ』", kind: "著書" },
  },
  "writing/mhm/": {
    ko: { title: "《나는 딴 돈의 절반만 가져가》", kind: "저서" },
    en: { title: "I Only Take Half the Winnings", kind: "Book" },
    ja: { title: "『私は勝ち分の半分だけを受け取る』", kind: "著書" },
  },
};

export const SERIES_CATALOG = {
  "의료를 구조화하다": {
    slug: "structuring-medicine",
    title: {
      ko: "의료를 구조화하다",
      en: "Structuring Medicine",
      ja: "医療を構造化する",
    },
    summary: {
      ko: "진료실의 반복 입력과 불확실한 기록을 구조로 다루는 문제의식을 다룹니다.",
      en: "Essays on clinical documentation, uncertainty in medical records, and clinical software.",
      ja: "診療現場の反復入力や不確実な記録を構造として捉える連載です。",
    },
    works: ["work/medicalframe/", "work/cleantext/"],
  },
  "사고를 구현하다": {
    slug: "implementing-thought",
    title: {
      ko: "사고를 구현하다",
      en: "Implementing Thought",
      ja: "思考を実装する",
    },
    summary: {
      ko: "머릿속 질문과 모델을 코드·시뮬레이터·도구로 옮기는 과정을 기록합니다.",
      en: "Turning clinical and engineering questions into simulations, models, and working tools.",
      ja: "頭の中の問いやモデルをコードやシミュレーターへ実装する過程を記録します。",
    },
    works: ["research/estroframe/", "writing/mes/", "writing/cnc/"],
  },
  "구조로 공부하다": {
    slug: "studying-by-structure",
    title: {
      ko: "구조로 공부하다",
      en: "Studying Through Structure",
      ja: "構造で学ぶ",
    },
    summary: {
      ko: "방대한 의학 지식을 암기 대신 구조와 흐름으로 엮어 공부한 기록입니다.",
      en: "Organizing vast medical curricula through structural frameworks rather than rote memorization.",
      ja: "膨大な医学知識を暗記ではなく構造と流れで整理して学んだ記録です。",
    },
    works: ["writing/mes/"],
  },
  "어느 공대생의 의전원 도전기": {
    slug: "engineering-to-medicine",
    title: {
      ko: "어느 공대생의 의전원 도전기",
      en: "An Engineer's Path to Medical School",
      ja: "工学徒の医学専門大学院挑戦記",
    },
    summary: {
      ko: "공대 졸업 후 의학전문대학원에 진학하기까지의 전환과 적응기를 담았습니다.",
      en: "Moving from civil engineering to medical school: preparation, transition, and early clinical life.",
      ja: "工学部卒業後に医学専門大学院へ進学するまでの転身と適応の記録です。",
    },
    works: ["writing/mes/"],
  },
  "의사 국가고시 수난기": {
    slug: "medical-licensing-exam",
    title: {
      ko: "의사 국가고시 수난기",
      en: "Medical Licensing Exam Chronicles",
      ja: "医師国家試験受難記",
    },
    summary: {
      ko: "의사 국가고시를 준비하며 겪은 시행착오와 공부 기록입니다.",
      en: "Reflections and study logs from preparing for the Korean medical licensing examination.",
      ja: "医師国家試験の準備で経験した試行錯誤と学習の記録です。",
    },
    works: ["work/medicalframe/"],
  },
};

function fnv1aHex(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function seriesSlug(name) {
  const trimmed = (name || "").trim();
  if (!trimmed) return "";
  if (SERIES_CATALOG[trimmed]) return SERIES_CATALOG[trimmed].slug;
  const ascii = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii.length >= 3 ? ascii : "s-" + fnv1aHex(trimmed);
}

export function seriesMeta(name, lang = "ko") {
  const trimmed = (name || "").trim();
  const known = SERIES_CATALOG[trimmed];
  if (known) {
    return {
      slug: known.slug,
      koName: trimmed,
      title: known.title[lang] || trimmed,
      summary: known.summary[lang] || known.summary.ko,
      works: known.works,
    };
  }
  return {
    slug: seriesSlug(trimmed),
    koName: trimmed,
    title: trimmed,
    summary:
      lang === "en"
        ? `Korean essay series "${trimmed}" by Jisong Bang.`
        : lang === "ja"
          ? `Jisong Bangによる韓国語エッセイ連載「${trimmed}」。`
          : `방지송의 연재 「${trimmed}」 글 모음입니다.`,
    works: [],
  };
}

export function parseJsonSafe(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" ? v : fallback;
  } catch {
    return fallback;
  }
}

export function resolveRelatedWorks(post) {
  const explicit = parseJsonSafe(post.related, []);
  if (Array.isArray(explicit) && explicit.length) {
    return explicit.filter((k) => PORTFOLIO_WORKS[k]);
  }
  const s = (post.series || "").trim();
  const text = `${post.title || ""} ${post.subtitle || ""}`;
  const out = new Set(SERIES_CATALOG[s]?.works || []);
  if (/외래|대기|진료실 게임/.test(text)) out.add("work/clinic/");
  if (/춘식|Codex|코덱스|에이전트|OpenClaw/i.test(text)) out.add("writing/cnc/");
  if (/성경|Bible/i.test(text)) out.add("work/bibleframe/");
  if (/Clean\s*Text|CleanEMR|파싱|비식별/i.test(text)) out.add("work/cleantext/");
  if (/약동학|에스트로|호르몬|시뮬레|EstroFrame|PharmaFrame|PK/i.test(text))
    out.add("research/estroframe/");
  if (/EMR|SOAP|의무기록|차트|DiaFrame|MedicalFrame|디지털 트윈/i.test(text))
    out.add("work/medicalframe/");
  if (/jisong\.dev|Cloudflare|Workers|Durable Object|R2|OpenClaw|HAOS|Streamlit/i.test(text))
    out.add("work/jisong-dev/");
  return [...out].filter((k) => PORTFOLIO_WORKS[k]);
}

export function postTranslation(post, lang) {
  if (lang !== "en" && lang !== "ja") return null;
  const map = parseJsonSafe(post.translations, {});
  const t = map?.[lang];
  if (!t || typeof t !== "object") return null;
  const title = String(t.title || "").trim();
  const body = String(t.body || "").trim();
  if (!title || !body) return null;
  return {
    title,
    subtitle: String(t.subtitle || "").trim(),
    body,
  };
}
