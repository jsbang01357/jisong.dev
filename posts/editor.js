import { parseArchive } from "./archive.js";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Markdown } from "@tiptap/markdown";
import { zipSync, strToU8 } from "fflate";
import { esc as e } from "./content.js";
import { PORTFOLIO_WORKS, parseJsonSafe } from "./series.js";

const $ = (s) => document.querySelector(s),
  app = $("#studio");
const state = (p) =>
  !p.published
    ? "임시저장"
    : Date.parse(p.published) > Date.now()
      ? "예약"
      : "공개";
const date = (s) =>
  s ? new Date(Date.parse(s) + 32400000).toISOString().slice(0, 16) : "";
const privateImages = (s) =>
  (s || "").replaceAll('src="/posts/media/', 'src="/admin/media/');
const publicImages = (s) =>
  (s || "").replaceAll("/admin/media/", "/posts/media/");

function normalizeTranslationBody(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/<(p|h[1-6]|ul|ol|blockquote|pre|figure)\b/i.test(trimmed)) {
    return publicImages(trimmed);
  }
  return trimmed
    .split(/\n{2,}/)
    .map((block) => {
      const line = block.trim();
      if (!line) return "";
      if (line.startsWith("### ")) return `<h3>${e(line.slice(4))}</h3>`;
      if (line.startsWith("## ")) return `<h2>${e(line.slice(3))}</h2>`;
      return `<p>${e(line).replaceAll("\n", "<br>")}</p>`;
    })
    .filter(Boolean)
    .join("");
}

async function api(path, body) {
  const response = await fetch(
    "/admin/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "X-Studio": "1" },
          body: body instanceof Blob ? body : JSON.stringify(body),
        },
  );
  if (!response.headers.get("content-type")?.includes("json"))
    throw Error("로그인 상태를 확인해 주세요.");
  const result = await response.json();
  if (!response.ok) throw Error(result);
  return result;
}

function notice(s) {
  if ($("output")) $("output").textContent = s;
  else alert(s);
}
window.addEventListener("unhandledrejection", (ev) =>
  notice(ev.reason?.message || String(ev.reason)),
);

function download(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

async function backup() {
  const data = await api("backup"),
    files = { "posts.json": strToU8(JSON.stringify(data, null, 2)) };
  const media = new Set();
  for (const p of [...data.posts, ...data.versions]) {
    if (p.cover) media.add(p.cover);
    for (const m of (p.body || "").matchAll(/src="(\/posts\/media\/[^"]+)"/g))
      media.add(m[1]);
    const tr = parseJsonSafe(p.translations, {});
    for (const lang of ["en", "ja"]) {
      for (const m of (tr?.[lang]?.body || "").matchAll(
        /src="(\/posts\/media\/[^"]+)"/g,
      ))
        media.add(m[1]);
    }
  }
  let i = 0;
  for (const url of media) {
    notice("이미지 백업 " + ++i + " / " + media.size);
    const r = await fetch(url.replace("/posts/", "/admin/"));
    if (!r.ok || !r.headers.get("content-type")?.startsWith("image/"))
      throw Error("백업 중단 · " + url);
    files[url.slice(1)] = new Uint8Array(await r.arrayBuffer());
  }
  download("jisong-posts.zip", zipSync(files, { level: 0 }));
  notice("백업 파일 생성 완료 · 미공개 원고가 포함됩니다.");
}

// Re-encode large PNG/JPEG uploads as WebP in the browser. GIF keeps its
// animation, and the original wins whenever WebP is not smaller or the
// browser cannot encode WebP (older Safari returns PNG from toBlob).
const MAX_EDGE = 1600;
export async function optimizeImage(file) {
  if (!/^image\/(png|jpeg)$/.test(file.type) || file.size < 150 * 1024)
    return file;
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((done) =>
      canvas.toBlob(done, "image/webp", 0.82),
    );
    return blob && blob.type === "image/webp" && blob.size < file.size
      ? blob
      : file;
  } catch {
    return file;
  }
}

async function optimizeAll() {
  if (
    !confirm(
      "공개·예약·임시 글의 큰 PNG/JPEG를 WebP로 바꿉니다. 원본 이미지는 지우지 않고, 바뀐 글은 버전 기록에 남습니다. 진행할까요?",
    )
  )
    return;
  const { posts } = await api("backup");
  const media = new Set();
  for (const p of posts) {
    if (p.cover) media.add(p.cover);
    for (const text of [p.body, p.translations])
      for (const m of (text || "").matchAll(
        /\/posts\/media\/[0-9a-f]{64}\.(?:png|jpeg)/g,
      ))
        media.add(m[0]);
  }
  const targets = [...media].filter((u) => /\.(png|jpeg)$/.test(u));
  let done = 0,
    saved = 0,
    changed = 0;
  for (const from of targets) {
    notice(`이미지 최적화 ${++done} / ${targets.length}`);
    const r = await fetch(from.replace("/posts/", "/admin/"));
    if (!r.ok) continue;
    const original = await r.blob();
    const file = new File([original], from, { type: original.type });
    const better = await optimizeImage(file);
    if (better === file) continue;
    const { url: to } = await api("image", better);
    const res = await api("replace-media", { from, to });
    saved += original.size - better.size;
    changed += res.posts;
  }
  notice(
    `이미지 최적화 완료 · 대상 ${targets.length}개 · 글 ${changed}곳 갱신 · ${(saved / 1048576).toFixed(1)} MB 절감`,
  );
}

const SOURCE_LABEL = {
  direct: "직접 접속",
  "jisong.dev": "내부 페이지 이동",
  google: "Google 검색",
  naver: "네이버 검색",
  bing: "Bing 검색",
  "brunch.co.kr": "브런치",
  "github.com": "GitHub",
  "linkedin.com": "LinkedIn",
  threads: "Threads",
  instagram: "Instagram",
  "ai-search": "AI 검색 (ChatGPT·Perplexity·Claude·Gemini)",
};

let editor;
async function list() {
  window.onpagehide = null;
  document.onvisibilitychange = null;
  editor?.destroy();
  const posts = await api("list");
  app.innerHTML = `<a href="/posts/">← 글 보러 가기</a><h1>글 관리</h1><nav><button id="new" class="primary">＋ 새 글 작성</button><input id="archive" type="file" accept=".html" hidden><button id="brunch">브런치 가져오기</button><button id="zip">전체 백업</button><button id="r2">R2 백업</button><button id="optimize">이미지 최적화</button><button id="stats">조회 통계</button><button id="pw">비밀번호 변경</button><select id="status" aria-label="발행 상태"><option>전체</option><option>임시저장</option><option>예약</option><option>공개</option></select><button id="logout">로그아웃</button></nav><div id="panel" hidden></div><output></output><section></section>`;

  $("#logout").onclick = async () => {
    await fetch("/admin/logout", { method: "POST" });
    location.reload();
  };
  $("#new").onclick = async () => {
    const { draft } = await api("draft-new");
    edit({ draft });
  };
  $("#zip").onclick = backup;
  $("#optimize").onclick = optimizeAll;
  $("#r2").onclick = async () => {
    notice("R2 클라우드 백업 중…");
    const res = await api("backup-r2", {});
    notice(
      `R2 백업 완료 · 원고 ${res.posts}편 · 버전 ${res.versions}개 · 이미지 ${res.imagesTotal}개(신규 ${res.imagesUploaded}개)`,
    );
  };

  $("#stats").onclick = async () => {
    const panel = $("#panel");
    if (!panel.hidden && panel.dataset.mode === "stats") {
      panel.hidden = true;
      return;
    }
    notice("조회 통계 불러오는 중…");
    const data = await api("stats");
    panel.dataset.mode = "stats";
    panel.hidden = false;
    panel.innerHTML = `<div class="studio-box stats-panel"><h2>조회수 및 유입 통계</h2><div class="stat-cards"><div><small>누적 조회</small><strong>${data.totalViews}</strong></div><div><small>최근 7일</small><strong>${data.last7Days}</strong></div><div><small>최근 30일</small><strong>${data.last30Days}</strong></div></div><div class="stat-cols"><div><h3>인기 글</h3>${
      data.topPosts.length
        ? `<ol>${data.topPosts.map((p) => `<li><span>${e(p.title)}</span><b>${p.views}</b></li>`).join("")}</ol>`
        : "<p>아직 집계된 조회 기록이 없습니다.</p>"
    }</div><div><h3>유입 경로</h3>${
      data.sources.length
        ? `<ul>${data.sources.map((s) => `<li><span>${e(SOURCE_LABEL[s.source] || s.source)}</span><b>${s.hits}</b></li>`).join("")}</ul>`
        : "<p>아직 집계된 유입 경로가 없습니다.</p>"
    }</div></div></div>`;
    notice("봇·새로고침을 제외한 실제 독자 세션 기준 집계입니다.");
  };

  $("#pw").onclick = () => {
    const panel = $("#panel");
    if (!panel.hidden && panel.dataset.mode === "pw") {
      panel.hidden = true;
      return;
    }
    panel.dataset.mode = "pw";
    panel.hidden = false;
    panel.innerHTML = `<form id="pw-form" class="studio-box pw-form"><h2>관리자 비밀번호 변경</h2><label>현재 비밀번호<input type="password" id="pw-cur" autocomplete="current-password" required></label><label>새 비밀번호 (8자 이상)<input type="password" id="pw-next" minlength="8" autocomplete="new-password" required></label><label>새 비밀번호 확인<input type="password" id="pw-confirm" minlength="8" autocomplete="new-password" required></label><nav><button type="submit" class="primary">변경 적용</button><button type="button" id="pw-cancel">닫기</button></nav></form>`;
    $("#pw-cancel").onclick = () => (panel.hidden = true);
    $("#pw-form").onsubmit = async (ev) => {
      ev.preventDefault();
      const currentPassword = $("#pw-cur").value;
      const newPassword = $("#pw-next").value;
      if (newPassword !== $("#pw-confirm").value) {
        return notice("새 비밀번호와 확인 입력이 일치하지 않습니다.");
      }
      await api("password", { currentPassword, newPassword });
      panel.hidden = true;
      notice(
        "비밀번호가 변경되었습니다. 다른 기기의 이전 세션은 모두 만료되었습니다.",
      );
    };
  };

  $("#brunch").onclick = () => $("#archive").click();
  $("#archive").onchange = async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    app.inert = true;
    try {
      notice("원문과 이미지 확인 중…");
      const { posts, images } = await parseArchive(await f.text());
      const due = posts.filter(
        (p) => Date.parse(p.published) <= Date.now(),
      ).length;
      if (
        !confirm(
          posts.length +
            "편 중 발행일이 지난 " +
            due +
            "편은 즉시 공개되고 나머지는 예약됩니다. 이미 등록된 원문은 건너뜁니다. 계속할까요?",
        )
      )
        return notice("가져오기를 취소했습니다.");
      let i = 0,
        added = 0;
      for (const [path, data] of images) {
        notice("이미지 " + ++i + " / " + images.size);
        if ((await api("image", new Blob([data]))).url !== path)
          throw Error("이미지 검증 실패");
      }
      for (const p of posts) if ((await api("import", p)).id) added++;
      await list();
      notice(added + "편 등록 · " + (posts.length - added) + "편 중복 제외");
    } finally {
      app.inert = false;
      ev.target.value = "";
    }
  };

  function draw() {
    $("section").innerHTML = posts
      .filter(
        (p) => !$("#status").selectedIndex || state(p) === $("#status").value,
      )
      .map((p) => {
        const tr = parseJsonSafe(p.translations, {});
        const langs = [tr.en ? "EN" : "", tr.ja ? "JA" : ""]
          .filter(Boolean)
          .join("·");
        const badges = [
          p.pinned ? "📌 대표" : "",
          langs ? `[${langs}]` : "",
          p.hasDraft ? "[임시원고]" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const viewsInfo = p.views > 0 ? ` · 조회 ${p.views}` : "";
        return `<button class="line" data-id="${p.id}"><span>${p.id}. ${badges ? `<b>${e(badges)}</b> ` : ""}${e(p.title)}</span><small>${state(p)} · ${date(p.published || p.updated).replace("T", " ")}${viewsInfo}</small></button>`;
      })
      .join("");
    document
      .querySelectorAll(".line")
      .forEach((b) => (b.onclick = async () => edit(await api(b.dataset.id))));
  }
  $("#status").onchange = draw;
  draw();
}

function edit({ post = {}, history = [], draft = null } = {}) {
  const draftKey = post.id ? String(post.id) : "new";
  const localKey = "jisong-draft-" + draftKey;
  const localRaw = localStorage.getItem(localKey);
  const localDraft = localRaw ? parseJsonSafe(localRaw, null) : null;
  const serverDraft = draft?.payload
    ? {
        ...parseJsonSafe(draft.payload, {}),
        _updated: draft.updated,
      }
    : null;

  let candidate = null;
  let candidateSource = "";
  if (serverDraft && (!post.updated || draft.updated > post.updated)) {
    candidate = serverDraft;
    candidateSource = `서버 (${date(draft.updated).replace("T", " ")})`;
  }
  if (
    localDraft &&
    (!candidate || (localDraft._updated || "") > (candidate._updated || "")) &&
    (!post.updated || !localDraft._updated || localDraft._updated > post.updated)
  ) {
    candidate = localDraft;
    candidateSource = "이 브라우저";
  }

  let p = post;
  if (
    candidate &&
    confirm(`자동 저장된 임시 원고(${candidateSource})를 불러올까요?`)
  ) {
    p = { ...post, ...candidate };
  }

  const workChecks = Object.entries(PORTFOLIO_WORKS)
    .map(
      ([k, v]) =>
        `<label><input type="checkbox" name="rel-work" value="${k}"> ${e(v.ko.kind)} · ${e(v.ko.title)}</label>`,
    )
    .join("");

  app.innerHTML = `<nav><button id="back">← 목록</button><strong>${state(post)}</strong><button id="preview">미리보기</button><button id="phone">모바일</button><button id="md">Markdown</button><button id="export">.md 저장</button><button id="load">.md 열기</button><button id="clear-draft">임시원고 비우기</button><input type="file" hidden id="mdfile" accept=".md,.txt"></nav>
 <div id="form"><input type="text" id="title" placeholder="제목" maxlength="250"><input type="text" id="sub" placeholder="부제목"><input type="text" id="series" placeholder="연재 이름 또는 주제">
 <label class="pin-toggle"><input type="checkbox" id="pinned"> 📌 대표 글로 글 목록 상단에 고정</label>
 <nav><button id="cover">표지 선택</button><button id="unset">표지 해제</button><input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden id="file"></nav><div id="thumb"></div>
 <div class="bar">${["굵게", "기울임", "밑줄", "제목", "인용", "목록", "구분선", "링크", "이미지", "되돌리기"].map((x, i) => '<button data-i="' + i + '">' + x + "</button>").join("")}</div>
 <div id="edit"></div><textarea hidden id="markdown" aria-label="Markdown"></textarea>
 <details class="studio-box"><summary>연결할 대표작 · 연구 · 저서 선택</summary><p class="studio-hint">선택하지 않으면 연재·주제에 따라 자동으로 관련 작업과 연결됩니다.</p><div class="check-grid">${workChecks}</div></details>
 <details class="studio-box"><summary>선택적 영어 · 일본어 번역 (EN / JA)</summary><p class="studio-hint">입력한 언어만 /en/posts/번호/ 또는 /ja/posts/번호/ 주소와 사이트맵에 공개됩니다. 본문은 문단(빈 줄 구분) 또는 HTML을 지원합니다.</p><div class="trans-block"><h3>English (/en/posts/${post.id || "번호"}/)</h3><input type="text" id="en-title" placeholder="English title" maxlength="250"><input type="text" id="en-sub" placeholder="English subtitle (optional)"><textarea id="en-body" placeholder="English paragraphs or HTML"></textarea></div><div class="trans-block"><h3>日本語 (/ja/posts/${post.id || "번호"}/)</h3><input type="text" id="ja-title" placeholder="日本語タイトル" maxlength="250"><input type="text" id="ja-sub" placeholder="日本語サブタイトル (任意)"><textarea id="ja-body" placeholder="日本語の本文（段落またはHTML）"></textarea></div></details></div>
 <article class="reader" hidden></article>
 <footer><label>발행 시간 (한국)<input id="when" type="datetime-local"></label><button id="schedule">예약 발행</button><button id="draft">${post.published ? "발행 취소 후 임시저장" : "임시저장"}</button><button class="primary" id="publish">${state(post) === "공개" ? "수정 발행" : "지금 발행"}</button></footer>
 <output aria-live="polite">편집 내용은 이 브라우저와 서버에 자동 동기화됩니다.</output>
 <nav><select id="versions" aria-label="이전 버전"><option value="">이전 버전</option>${history.map((h, i) => '<option value="' + i + '">v' + h.revision + " · " + date(h.updated) + "</option>").join("")}</select><button id="restore">편집기로 복원</button></nav>`;

  let cover = "",
    isCover = false,
    markdown = false,
    dirty = false,
    original = "",
    localTimer,
    serverTimer,
    uploads = 0,
    saving = false;

  editor = new Editor({
    element: $("#edit"),
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      Image,
      Markdown,
    ],
    editorProps: {
      attributes: { class: "prose" },
      handlePaste: (_, ev) => files(ev.clipboardData.files),
      handleDrop: (_, ev) => files(ev.dataTransfer.files),
    },
    onUpdate() {
      dirty = true;
      changed();
    },
  });

  function setCover(url) {
    cover = url || "";
    $("#thumb").innerHTML = cover
      ? '<img class="cover" src="' +
        e(cover.replace("/posts/", "/admin/")) +
        '" alt="표지">'
      : "";
  }

  function fill(v) {
    $("#title").value = v.title || "";
    $("#sub").value = v.subtitle || "";
    $("#series").value = v.series || "";
    $("#pinned").checked = !!v.pinned;
    $("#when").value = date(v.published);
    setCover(v.cover);
    const rel = Array.isArray(v.related)
      ? v.related
      : parseJsonSafe(v.related, []);
    document.querySelectorAll('input[name="rel-work"]').forEach((cb) => {
      cb.checked = rel.includes(cb.value);
    });
    const tr =
      v.translations && typeof v.translations === "object"
        ? v.translations
        : parseJsonSafe(v.translations, {});
    $("#en-title").value = tr?.en?.title || "";
    $("#en-sub").value = tr?.en?.subtitle || "";
    $("#en-body").value = tr?.en?.body || "";
    $("#ja-title").value = tr?.ja?.title || "";
    $("#ja-sub").value = tr?.ja?.subtitle || "";
    $("#ja-body").value = tr?.ja?.body || "";
    original = v.body || "";
    editor.commands.setContent(privateImages(original), { emitUpdate: false });
    dirty = false;
  }
  fill(p);

  const toHtml = () => (dirty ? publicImages(editor.getHTML()) : original);
  function collectTranslations() {
    const out = {};
    for (const lang of ["en", "ja"]) {
      const t = $(`#${lang}-title`).value.trim();
      const s = $(`#${lang}-sub`).value.trim();
      const b = normalizeTranslationBody($(`#${lang}-body`).value);
      if (t || b) out[lang] = { title: t, subtitle: s, body: b };
    }
    return out;
  }

  const snapshot = () => ({
    title: $("#title").value,
    subtitle: $("#sub").value,
    series: $("#series").value,
    pinned: $("#pinned").checked,
    related: Array.from(
      document.querySelectorAll('input[name="rel-work"]:checked'),
      (cb) => cb.value,
    ),
    translations: collectTranslations(),
    cover,
    body: toHtml(),
    published: $("#when").value
      ? new Date($("#when").value + ":00+09:00").toISOString()
      : null,
    md: markdown ? $("#markdown").value : null,
    _updated: new Date().toISOString(),
  });

  function autosaveLocal() {
    if (saving) return;
    const snap = snapshot();
    localStorage.setItem(localKey, JSON.stringify(snap));
    notice("브라우저 자동 저장됨 · 서버 동기화 대기…");
    return snap;
  }

  async function syncServerDraft() {
    if (saving) return;
    const snap = snapshot();
    localStorage.setItem(localKey, JSON.stringify(snap));
    try {
      const res = await api("draft", { key: draftKey, payload: snap });
      const hhmm = date(res.updated).slice(11, 16);
      notice(`서버 · 브라우저 자동 저장됨 (${hhmm})`);
    } catch {
      notice("브라우저에만 자동 저장됨 (서버 연결 확인 필요)");
    }
  }

  function changed() {
    clearTimeout(localTimer);
    clearTimeout(serverTimer);
    localTimer = setTimeout(autosaveLocal, 650);
    serverTimer = setTimeout(syncServerDraft, 2200);
  }

  window.onpagehide = () => {
    if (localTimer) autosaveLocal();
  };
  document.onvisibilitychange = () => {
    if (document.visibilityState === "hidden" && (localTimer || serverTimer)) {
      clearTimeout(localTimer);
      clearTimeout(serverTimer);
      syncServerDraft();
    }
  };
  app.oninput = changed;
  app.onchange = (ev) => {
    if (ev.target.matches('input[type="checkbox"]')) changed();
  };

  $("#clear-draft").onclick = async () => {
    if (!confirm("브라우저와 서버에 자동 저장된 임시 원고를 비울까요?")) return;
    clearTimeout(localTimer);
    clearTimeout(serverTimer);
    localStorage.removeItem(localKey);
    await api("draft-clear", { key: draftKey });
    fill(post);
    notice("자동 저장된 임시 원고를 비웠습니다.");
  };

  function toggle() {
    if (markdown) {
      editor.commands.setContent(privateImages($("#markdown").value), {
        contentType: "markdown",
      });
      dirty = true;
    } else $("#markdown").value = publicImages(editor.getMarkdown());
    markdown = !markdown;
    $("#edit").hidden = markdown;
    $(".bar").hidden = markdown;
    $("#markdown").hidden = !markdown;
    $("#md").textContent = markdown ? "서식 편집" : "Markdown";
  }
  if (p.md != null) {
    toggle();
    $("#markdown").value = p.md;
  }
  $("#md").onclick = toggle;
  $("#load").onclick = () => $("#mdfile").click();
  $("#mdfile").onchange = async (ev) => {
    const f = ev.target.files[0];
    if (!f || !confirm("현재 편집 내용을 파일로 바꿀까요?")) return;
    if (!markdown) toggle();
    $("#markdown").value = await f.text();
    changed();
  };
  $("#export").onclick = () =>
    download(
      ($("#title").value || "post") + ".md",
      markdown ? $("#markdown").value : publicImages(editor.getMarkdown()),
    );
  function files(items) {
    const images = Array.from(items).filter((f) => f.type.startsWith("image/"));
    if (!images.length) return false;
    images.forEach((f) => upload(f, false));
    return true;
  }
  async function upload(f, asCover) {
    uploads++;
    try {
      const { url } = await api("image", await optimizeImage(f));
      if (asCover) setCover(url);
      else
        editor
          .chain()
          .focus()
          .setImage({
            src: url.replace("/posts/", "/admin/"),
            // Alt text feeds image search, AI summaries and screen readers.
            alt:
              prompt(
                "이미지 설명(대체 텍스트)을 적어 주세요. 검색과 화면 낭독기에 쓰입니다. 장식용이면 비워 두세요.",
                "",
              )?.trim() || "",
          })
          .run();
      changed();
    } finally {
      uploads--;
    }
  }
  $("#file").onchange = (ev) => {
    if (ev.target.files[0]) upload(ev.target.files[0], isCover);
    ev.target.value = "";
  };
  $("#cover").onclick = () => {
    isCover = true;
    $("#file").click();
  };
  $("#unset").onclick = () => {
    setCover("");
    changed();
  };
  document.querySelectorAll("[data-i]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = editor.chain().focus();
        const actions = [
          () => c.toggleBold(),
          () => c.toggleItalic(),
          () => c.toggleUnderline(),
          () => c.toggleHeading({ level: 2 }),
          () => c.toggleBlockquote(),
          () => c.toggleBulletList(),
          () => c.setHorizontalRule(),
          () => {
            const href = prompt("URL (https://…)");
            if (href === null) return;
            return href ? c.setLink({ href }) : c.unsetLink();
          },
          () => {
            isCover = false;
            $("#file").click();
          },
          () => c.undo(),
        ];
        actions[b.dataset.i]()?.run();
      }),
  );
  const preview = $(".reader");
  function show(phone) {
    if (markdown) toggle();
    if (!preview.hidden && preview.classList.contains("mobile") === phone) {
      preview.hidden = true;
      $("#form").hidden = false;
      return;
    }
    preview.hidden = false;
    $("#form").hidden = true;
    preview.classList.toggle("mobile", phone);
    const v = snapshot();
    preview.innerHTML =
      "<header><small>" +
      e(v.series) +
      "</small><h1>" +
      e(v.title) +
      "</h1><p>" +
      e(v.subtitle) +
      "</p></header>" +
      $("#thumb").innerHTML +
      '<div class="prose">' +
      editor.getHTML() +
      "</div>";
  }
  $("#preview").onclick = () => show(false);
  $("#phone").onclick = () => show(true);
  $("#restore").onclick = () => {
    const v = history[$("#versions").value];
    if (v && confirm("이 버전을 편집기로 가져올까요?")) {
      if (markdown) toggle();
      fill(v);
      preview.hidden = true;
      $("#form").hidden = false;
      changed();
    }
  };
  $("#back").onclick = async () => {
    clearTimeout(localTimer);
    clearTimeout(serverTimer);
    app.oninput = null;
    app.onchange = null;
    if (dirty || localTimer || serverTimer) {
      await syncServerDraft();
    }
    list();
  };
  async function save(action) {
    if (saving || uploads) return notice("저장 또는 이미지 업로드 중입니다.");
    if (markdown) toggle();
    const v = snapshot();
    if (
      action !== "draft" &&
      !editor.getText().trim() &&
      !v.body.includes("<img")
    )
      return notice("본문을 입력해 주세요.");
    if (!v.title.trim()) return notice("제목을 입력해 주세요.");
    for (const [code, name] of [
      ["en", "영어"],
      ["ja", "일본어"],
    ]) {
      const trItem = v.translations[code];
      if (trItem && (!trItem.title || !trItem.body)) {
        return notice(`${name} 번역은 제목과 본문을 함께 입력해 주세요.`);
      }
    }
    if (
      action === "schedule" &&
      (!v.published || Date.parse(v.published) <= Date.now())
    )
      return notice("미래 시각을 선택해 주세요.");
    if (action === "draft") v.published = null;
    if (action === "publish")
      v.published =
        state(post) === "공개" ? post.published : new Date().toISOString();
    if (
      (post.published || action !== "draft") &&
      !confirm(
        action === "draft"
          ? "공개 또는 예약을 취소할까요?"
          : action === "schedule"
            ? "선택한 시간에 공개할까요?"
            : "지금 공개할까요?",
      )
    )
      return;
    clearTimeout(localTimer);
    clearTimeout(serverTimer);
    saving = true;
    app.inert = true;
    try {
      await api("save", { ...v, id: post.id, revision: post.revision });
      localStorage.removeItem(localKey);
      app.oninput = null;
      app.onchange = null;
      await list();
    } finally {
      saving = false;
      app.inert = false;
    }
  }
  for (const a of ["draft", "publish", "schedule"])
    $("#" + a).onclick = () => save(a);
}
list();
