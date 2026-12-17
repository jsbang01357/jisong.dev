import test from "node:test";
import assert from "node:assert/strict";
import { clean } from "./content.js";
import { owner } from "./auth.js";
test("stored markup has no executable attributes or remote embeds", () => {
  assert.equal(
    clean(
      '<script>alert(1)</script><p onclick="f()">글 &amp; <a href="javascript:alert()">링크</a></p>',
    ),
    "<p>글 &amp; 링크</p>",
  );
  assert.throws(() => clean('<img src="https://example.org/test.jpg">'));
});
test("admin fails closed without valid session", async () => {
  for (const url of [
    "https://jisong.dev/admin/",
    "https://example.workers.dev/admin/",
  ]) {
    assert.equal(await owner(new Request(url), {}), false);
    assert.equal(await owner(new Request(url), { LOCAL_PREVIEW: "1" }), false);
  }
});
