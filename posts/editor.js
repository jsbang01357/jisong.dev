import { parseArchive } from "./archive.js";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import { Markdown } from "@tiptap/markdown";
import { zipSync, strToU8 } from "fflate";
import { esc as e } from "./content.js";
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
  s.replaceAll('src="/posts/media/', 'src="/admin/media/');
const publicImages = (s) => s.replaceAll("/admin/media/", "/posts/media/");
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
  notice(ev.reason.message),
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
    for (const m of p.body.matchAll(/src="(\/posts\/media\/[^"]+)"/g))
      media.add(m[1]);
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
let editor;
async function list() {
  window.onpagehide = null;
  editor?.destroy();
  const posts = await api("list");
  app.innerHTML = `<a href="/posts/">← 글 보러 가기</a><h1>글 관리</h1><nav><button id="new" class="primary">＋ 새 글 작성</button><input id="archive" type="file" accept=".html" hidden><button id="brunch">브런치 가져오기</button><button id="zip">전체 백업</button><button id="r2">R2 백업</button><select id="status" aria-label="발행 상태"><option>전체</option><option>임시저장</option><option>예약</option><option>공개</option></select><button id="logout">로그아웃</button></nav><output></output><section></section>`;
  $("#logout").onclick = async () => {
    await fetch("/admin/logout", { method: "POST" });
    location.reload();
  };
  $("#new").onclick = () => edit();
  $("#zip").onclick = backup;
  $("#r2").onclick = async () => {
    notice("R2 클라우드 백업 중…");
    const res = await api("backup-r2", {});
    notice(
      `R2 백업 완료 · 원고 ${res.posts}편 · 버전 ${res.versions}개 · 이미지 ${res.imagesTotal}개(신규 ${res.imagesUploaded}개)`,
    );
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
      .map(
        (p) =>
          `<button class="line" data-id="${p.id}"><span>${p.id}. ${e(p.title)}</span><small>${state(p)} · ${date(p.published || p.updated).replace("T", " ")}</small></button>`,
      )
      .join("");
    document
      .querySelectorAll(".line")
      .forEach((b) => (b.onclick = async () => edit(await api(b.dataset.id))));
  }
  $("#status").onchange = draw;
  draw();
}
function edit({ post = {}, history = [] } = {}) {
  const key = "jisong-draft-" + (post.id || "new");
  const stored = localStorage.getItem(key);
  let p = post;
  if (stored && confirm("이 브라우저에 자동 저장한 원고를 불러올까요?"))
    p = JSON.parse(stored);
  app.innerHTML = `<nav><button id="back">← 목록</button><strong>${state(post)}</strong><button id="preview">미리보기</button><button id="phone">모바일</button><button id="md">Markdown</button><button id="export">.md 저장</button><button id="load">.md 열기</button><input type="file" hidden id="mdfile" accept=".md,.txt"></nav>
 <div id="form"><input type="text" id="title" placeholder="제목" maxlength="250"><input type="text" id="sub" placeholder="부제목"><input type="text" id="series" placeholder="연재 이름 또는 주제">
 <nav><button id="cover">표지 선택</button><button id="unset">표지 해제</button><input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden id="file"></nav><div id="thumb"></div>
 <div class="bar">${["굵게", "기울임", "밑줄", "제목", "인용", "목록", "구분선", "링크", "이미지", "되돌리기"].map((x, i) => '<button data-i="' + i + '">' + x + "</button>").join("")}</div>
 <div id="edit"></div><textarea hidden id="markdown" aria-label="Markdown"></textarea></div>
 <article class="reader" hidden></article>
 <footer><label>발행 시간 (한국)<input id="when" type="datetime-local"></label><button id="schedule">예약 발행</button><button id="draft">${post.published ? "발행 취소 후 임시저장" : "임시저장"}</button><button class="primary" id="publish">${state(post) === "공개" ? "수정 발행" : "지금 발행"}</button></footer>
 <output aria-live="polite">자동 저장은 이 브라우저에만 보관됩니다.</output>
 <nav><select id="versions" aria-label="이전 버전"><option value="">이전 버전</option>${history.map((h, i) => '<option value="' + i + '">v' + h.revision + " · " + date(h.updated) + "</option>").join("")}</select><button id="restore">편집기로 복원</button></nav>`;
  let cover = "",
    isCover = false,
    markdown = false,
    dirty = false,
    original = "",
    timer,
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
    $("#when").value = date(v.published);
    setCover(v.cover);
    original = v.body || "";
    editor.commands.setContent(privateImages(original), { emitUpdate: false });
    dirty = false;
  }
  fill(p);
  const toHtml = () => (dirty ? publicImages(editor.getHTML()) : original);
  const snapshot = () => ({
    title: $("#title").value,
    subtitle: $("#sub").value,
    series: $("#series").value,
    cover,
    body: toHtml(),
    published: $("#when").value
      ? new Date($("#when").value + ":00+09:00").toISOString()
      : null,
    md: markdown ? $("#markdown").value : null,
  });
  function autosave() {
    if (!saving) {
      localStorage.setItem(key, JSON.stringify(snapshot()));
      notice("이 브라우저에 자동 저장됨");
    }
  }
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(autosave, 650);
  }
  window.onpagehide = () => {
    if (timer) autosave();
  };
  app.oninput = changed;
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
      const { url } = await api("image", f);
      if (asCover) setCover(url);
      else
        editor
          .chain()
          .focus()
          .setImage({ src: url.replace("/posts/", "/admin/"), alt: "" })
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
  $("#back").onclick = () => {
    clearTimeout(timer);
    if (dirty || timer) autosave();
    app.oninput = null;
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
    clearTimeout(timer);
    saving = true;
    app.inert = true;
    try {
      await api("save", { ...v, id: post.id, revision: post.revision });
      localStorage.removeItem(key);
      app.oninput = null;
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
