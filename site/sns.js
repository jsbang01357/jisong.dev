(() => {
  const THREADS_JSON =
    "https://threads.jisong.dev/activity/1/2516ceb6-20de-40da-9c14-f6b57b3061b3.json";
  const GITHUB_JSON = "/sns/github.json";
  const LANG = document.documentElement.lang || "ko";

  const COPY = {
    ko: {
      locale: "ko-KR",
      followersSuffix: "명",
      daysSuffix: "일",
      contributionsUnit: "회",
      ghHeader: "GitHub  /  Contributions",
      ghFooter: "github.com/jsbang01357",
      ghAria: (total, active) =>
        `GitHub 최근 1년 활동 그래프: ${total}회 기여, ${active}일 활동`,
      ghStats: (total, active) =>
        `${total} contributions    ·    ${active} active days`,
      ghFallback: "GitHub 활동 데이터를 불러오지 못했습니다.",
    },
    en: {
      locale: "en-US",
      followersSuffix: "",
      daysSuffix: "d",
      contributionsUnit: "",
      ghHeader: "GitHub  /  Contributions",
      ghFooter: "github.com/jsbang01357",
      ghAria: (total, active) =>
        `GitHub 1-year contribution graph: ${total} contributions across ${active} active days`,
      ghStats: (total, active) =>
        `${total} contributions    ·    ${active} active days`,
      ghFallback: "Could not load live GitHub contribution data.",
    },
    ja: {
      locale: "ja-JP",
      followersSuffix: "",
      daysSuffix: "日",
      contributionsUnit: "",
      ghHeader: "GitHub  /  Contributions",
      ghFooter: "github.com/jsbang01357",
      ghAria: (total, active) =>
        `GitHub 年間コントリビューション: ${total}回・${active}日活動`,
      ghStats: (total, active) =>
        `${total} contributions    ·    ${active} active days`,
      ghFallback: "GitHub の活動データを読み込めませんでした。",
    },
  }[LANG] || {
    locale: "en-US",
    followersSuffix: "",
    daysSuffix: "d",
    contributionsUnit: "",
    ghHeader: "GitHub  /  Contributions",
    ghFooter: "github.com/jsbang01357",
    ghAria: (total, active) =>
      `GitHub 1-year contribution graph: ${total} contributions across ${active} active days`,
    ghStats: (total, active) =>
      `${total} contributions    ·    ${active} active days`,
    ghFallback: "Could not load live GitHub contribution data.",
  };

  const fmt = (n) => Number(n).toLocaleString(COPY.locale);
  const fmtEn = (n) => Number(n).toLocaleString("en-US");
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
    );

  const setAll = (selector, value) => {
    document.querySelectorAll(selector).forEach((el) => {
      el.textContent = value;
    });
  };

  async function loadThreads() {
    try {
      const res = await fetch(THREADS_JSON, { mode: "cors" });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.followers === "number") {
        setAll("[data-threads-followers]", fmt(data.followers));
        setAll(
          "[data-threads-followers-badge]",
          `${fmt(data.followers)}${COPY.followersSuffix}`,
        );
      }
      if (typeof data.actions === "number") {
        setAll("[data-threads-actions]", fmt(data.actions));
      }
      if (typeof data.activeDays === "number") {
        setAll(
          "[data-threads-days]",
          `${fmt(data.activeDays)}${COPY.daysSuffix}`,
        );
      }
    } catch {
      /* Keep static fallback copy cleanly */
    }
  }

  function renderGitHubSvg(data) {
    const days = Array.isArray(data.days) ? data.days : [];
    if (!days.length) return "";
    const firstDate = new Date(days[0][0] + "T00:00:00Z");
    const padStart = firstDate.getUTCDay(); // 0 = Sun
    const cells = Array(padStart).fill(null).concat(days);

    const totalNum = typeof data.total === "number" ? data.total : 0;
    const activeNum = typeof data.activeDays === "number" ? data.activeDays : 0;
    const totalStr = fmtEn(totalNum);
    const activeStr = fmtEn(activeNum);
    const aria = COPY.ghAria(totalStr, activeStr);
    const statsLabel = COPY.ghStats(totalStr, activeStr);

    let out = `<svg class="gh-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 870 228" width="870" height="228" role="img" aria-label="${esc(aria)}">`;
    out += `<rect class="gh-bg" width="870" height="228" rx="14"/>`;
    out += `<g class="gh-text" font-family="system-ui, -apple-system, sans-serif">`;
    out += `<text x="23" y="32" font-size="18" font-weight="750">${esc(COPY.ghHeader)}</text>`;
    out += `<text x="847" y="31" font-size="15" font-weight="650" text-anchor="end">${esc(statsLabel)}</text>`;

    let lastMonth = -1;
    let lastMonthX = -99;
    for (let i = 0; i < cells.length; i++) {
      const col = Math.floor(i / 7);
      const row = i % 7;
      const x = 54 + 15 * col;
      const y = 70 + row * 15;
      const cell = cells[i];
      if (!cell) continue;
      const [iso, level] = cell;
      if (row === 0 && x < 831) {
        const dt = new Date(iso + "T00:00:00Z");
        const m = dt.getUTCMonth();
        if (m !== lastMonth && x - lastMonthX >= 36) {
          const monthText = dt.toLocaleDateString("en-US", {
            month: "short",
            timeZone: "UTC",
          });
          out += `<text x="${x}" y="60" font-size="12" font-weight="500" class="gh-muted">${monthText}</text>`;
          lastMonth = m;
          lastMonthX = x;
        }
      }
      const lvl = Math.max(0, Math.min(4, Number(level) || 0));
      out += `<rect x="${x}" y="${y}" width="12" height="12" rx="3" class="gh-l${lvl}"><title>${esc(iso)} · level ${lvl}</title></rect>`;
    }

    ["Mon", "Wed", "Fri"].forEach((label, idx) => {
      out += `<text x="16" y="${95 + idx * 30}" font-size="11" font-weight="500" class="gh-muted">${label}</text>`;
    });

    const range =
      data.start && data.end ? `${data.start}  —  ${data.end}` : "Last 365 days";
    out += `<text x="23" y="207" font-size="12" font-weight="500" class="gh-muted">${esc(range)}     /     ${esc(COPY.ghFooter)}</text>`;
    out += `<text x="685" y="207" font-size="12" font-weight="500" class="gh-muted">Less</text>`;
    out += `<text x="813" y="207" font-size="12" font-weight="500" class="gh-muted">More</text>`;
    for (let i = 0; i <= 4; i++) {
      out += `<rect x="${728 + i * 16}" y="196" width="12" height="12" rx="3" class="gh-l${i}"/>`;
    }
    out += `</g></svg>`;
    return out;
  }

  async function loadGitHub() {
    const host = document.querySelector("[data-github-graph]");
    try {
      const res = await fetch(GITHUB_JSON);
      if (!res.ok) throw new Error("http_" + res.status);
      const data = await res.json();
      if (typeof data.total === "number") {
        setAll("[data-github-total]", fmt(data.total));
        setAll(
          "[data-github-total-badge]",
          `${fmt(data.total)}${COPY.contributionsUnit}`,
        );
      }
      if (typeof data.activeDays === "number") {
        setAll(
          "[data-github-days]",
          `${fmt(data.activeDays)}${COPY.daysSuffix}`,
        );
      }
      if (host && Array.isArray(data.days) && data.days.length) {
        host.innerHTML = renderGitHubSvg(data);
        host.dataset.state = "ready";
      }
    } catch {
      if (host) {
        host.dataset.state = "fallback";
        const note = host.querySelector("[data-github-status]");
        if (note) note.textContent = COPY.ghFallback;
      }
    }
  }

  loadThreads();
  loadGitHub();
})();
