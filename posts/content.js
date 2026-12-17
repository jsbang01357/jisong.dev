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
export const plain = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
