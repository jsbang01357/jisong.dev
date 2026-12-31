import { parseDocument, DomUtils as D } from "htmlparser2";
import { clean } from "./content.js";
const assert = {
  equal(a, b) {
    if (a !== b) throw Error("원문 검증 실패. 파일 형식을 확인하세요.");
  },
};
export async function parseArchive(html) {
  const images = new Map(),
    posts = [];
  const doc = parseDocument(html);
  const all = (n, tag) => D.getElementsByTagName(tag, n.children, true);
  const text = (n) => (n ? D.textContent(n) : "");
  let count = 0;
  for (const article of all(doc, "article")) {
    const source = Number(article.attribs.id.split("-")[1]);
    const header = all(article, "header")[0],
      time = all(header, "time")[0];
    // Archives saved before the handle changed still use @jsbang.
    assert.ok(
      ["@jisongbang", "@jsbang"].some(
        (handle) =>
          all(header, "a")[0].attribs.href ===
          `https://brunch.co.kr/${handle}/${source}`,
      ),
    );
    const published = new Date(time.attribs.datetime).toISOString();
    const title = text(all(header, "h2")[0]),
      subtitle = text(
        all(header, "p").find((p) => p.attribs.class === "subtitle"),
      );
    const series =
      source >= 68 && source <= 71
        ? "의사 국가고시 수난기"
        : source >= 56 && source <= 67
          ? "어느 공대생의 의전원 도전기"
          : [2, 3, 4, 5, 6, 7, 8, 21, 22, 32, 33].includes(source)
            ? "구조로 공부하다"
            : source >= 9 && source <= 17
              ? "사고를 구현하다"
              : source >= 18 && source <= 31
                ? "의료를 구조화하다"
                : "";
    let cover = "";
    for (const img of all(article, "img")) {
      const [prefix, base64] = img.attribs.src.split(",");
      const type = prefix.match(/^data:image\/(jpeg|png|webp);base64$/)[1];
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

      const path =
        "/posts/media/" +
        Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join("") +
        "." +
        type;
      images.set(path, bytes);
      img.attribs.src = path;
      count++;
      if (img.attribs.class === "cover") cover = path;
    }
    const inner = article.children.filter(
      (n) =>
        !["header", "footer"].includes(n.name) && n.attribs?.class !== "cover",
    );
    const body = clean(inner.map((n) => D.getOuterHTML(n)).join(""));
    const result = parseDocument(body);
    assert.equal(text(result), inner.map(text).join(""), String(source));
    assert.equal(
      all(result, "img").length + Number(!!cover),
      all(article, "img").length,
    );
    posts.push({ title, subtitle, series, source, body, cover, published });
  }
  posts.sort(
    (a, b) => a.published.localeCompare(b.published) || a.source - b.source,
  );
  assert.equal(new Set(posts.map((p) => p.source)).size, posts.length);

  if (!posts.length) throw Error("브런치 글이 없습니다.");
  return { posts, images, count };
}
