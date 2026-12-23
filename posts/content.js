import { parseDocument } from "htmlparser2";
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const asset = /^\/posts\/media\/[0-9a-f]{64}\.(png|jpeg|webp|gif)$/;
const safe = new Set(
  "p br b i strong em u s del h2 h3 h4 h5 h6 blockquote pre code ul ol li figure figcaption hr a img".split(
    " ",
  ),
);
export function clean(html) {
  function render(n) {
    if (n.type === "text") return esc(n.data);
    if (n.type !== "tag") return "";
    const tag = n.name === "h1" ? "h2" : n.name,
      a = n.attribs;
    const inner = n.children.map(render).join("");
    if (!safe.has(tag)) return inner;
    if (tag === "img") {
      if (!asset.test(a.src)) throw Error("이미지를 먼저 업로드해 주세요.");
      return (
        '<img loading="lazy" src="' + a.src + '" alt="' + esc(a.alt) + '">'
      );
    }
    if (tag === "a")
      return /^(https?:\/\/|mailto:|\/[^/])/.test(a.href)
        ? '<a href="' + esc(a.href) + '">' + inner + "</a>"
        : inner;
    if (tag === "hr" || tag === "br") return "<" + tag + ">";
    return "<" + tag + ">" + inner + "</" + tag + ">";
  }
  return parseDocument(html).children.map(render).join("");
}
// 저장된 본문은 그대로 두고, 화면에 낼 때만 제목 단계를 맞춘다.
// 글 제목이 h1이므로 본문 제목은 h2부터 한 단계씩 내려가야 한다. 모양은 원래 태그를 따른다.
export function outline(html) {
  const open = [];
  return html.replace(/<h([2-6])>([\s\S]*?)<\/h\1>/g, (whole, n, inner) => {
    if (!inner.replace(/<(?!img)[^>]*>|&nbsp;|\s/g, "")) return "<p>" + inner + "</p>";
    while (open.length && open.at(-1) >= +n) open.pop();
    open.push(+n);
    const level = open.length + 1;
    return level === +n ? whole : `<h${n} aria-level="${level}">${inner}</h${n}>`;
  });
}
export const plain = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
