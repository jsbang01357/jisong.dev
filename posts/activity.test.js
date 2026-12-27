import test from "node:test";
import assert from "node:assert/strict";
import {
  githubActivityResponse,
  parseGitHubContributions,
} from "./activity.js";

const SAMPLE_HTML = `
<div class="js-yearly-contributions">
  <h2 class="f4 text-normal mb-2">
    1,839
    contributions
    in the last year
  </h2>
  <table>
    <tbody>
      <tr>
        <td data-level="2" data-date="2026-12-26" class="ContributionCalendar-day"></td>
        <td class="ContributionCalendar-day" data-date="2026-12-25" data-level="0"></td>
        <td data-date="2026-12-27" data-level="4" class="ContributionCalendar-day"></td>
      </tr>
    </tbody>
  </table>
</div>
`;

test("parseGitHubContributions parses total, sorted days, and activeDays", () => {
  const out = parseGitHubContributions(SAMPLE_HTML);
  assert.deepEqual(out, {
    user: "jsbang01357",
    total: 1839,
    activeDays: 2,
    start: "2026-12-25",
    end: "2026-12-27",
    days: [
      ["2026-12-25", 0],
      ["2026-12-26", 2],
      ["2026-12-27", 4],
    ],
  });
});

test("parseGitHubContributions returns null on empty or unrecognized HTML", () => {
  assert.equal(parseGitHubContributions(""), null);
  assert.equal(parseGitHubContributions("<html><body>no calendar</body></html>"), null);
});

test("githubActivityResponse returns cached JSON and handles upstream errors cleanly", async () => {
  const store = new Map();
  const fakeCache = {
    match: async (req) => store.get(req.url)?.clone() || null,
    put: async (req, res) => store.set(req.url, res),
  };
  let calls = 0;
  const fakeFetch = async () => {
    calls++;
    return new Response(SAMPLE_HTML, { status: 200 });
  };

  const req = new Request("https://jisong.dev/sns/github.json");
  const url = new URL(req.url);

  const first = await githubActivityResponse(req, url, { cache: fakeCache }, fakeFetch);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("X-Edge-Cache"), "MISS");
  const data = await first.json();
  assert.equal(data.total, 1839);
  assert.equal(data.activeDays, 2);
  assert.equal(calls, 1);

  const second = await githubActivityResponse(req, url, { cache: fakeCache }, fakeFetch);
  assert.equal(second.status, 200);
  assert.equal(second.headers.get("X-Edge-Cache"), "HIT");
  assert.equal(calls, 1);

  const bad = await githubActivityResponse(
    req,
    url,
    {},
    async () => new Response("down", { status: 503 }),
  );
  assert.equal(bad.status, 502);
  assert.equal(bad.headers.get("Cache-Control"), "no-store");
});
