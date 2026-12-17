(() => {
  const $ = (s) => document.querySelector(s);
  const lang = document.documentElement.lang;
  const isJa = lang === "ja";
  const isEn = lang === "en";

  if ($("#find")) {
    const entries = $(".entries"),
      rows = Array.from(entries.children);
    let group = "",
      index = {},
      loaded = false;
    const norm = (p) => p.replace(/^\/(en|ja)\//, "/");
    const filter = () => {
      const q = $("#find").value.trim().toLowerCase();
      let count = 0;
      for (const row of rows) {
        const extra = index[row.pathname] || index[norm(row.pathname)] || "";
        row.hidden =
          !!(group && row.dataset.group !== group) ||
          !(row.textContent + " " + extra).toLowerCase().includes(q);
        if (!row.hidden) count++;
      }
      $("#total").textContent = count;
      if ($(".featured")) {
        $(".featured").hidden = !!(q || group || $("#sort").selectedIndex);
      }
    };
    $("#sort").onchange = () => {
      entries.append(...rows.reverse());
      filter();
    };
    $("#find").oninput = filter;
    $("#find").onfocus = async () => {
      if (loaded) return;
      const target = isJa
        ? "/search-ja.json"
        : isEn
          ? "/search-en.json"
          : "/search-ko.json";
      const res = await fetch(target);
      if (res.ok) {
        loaded = true;
        index = Object.fromEntries(
          (await res.json()).flatMap((r) => [
            [r[0], r.join(" ")],
            [norm(r[0]), r.join(" ")],
          ]),
        );
        filter();
      }
    };
    document.querySelectorAll("[data-topic]").forEach(
      (b) =>
        (b.onclick = () => {
          $(".topics [aria-pressed=true]").setAttribute("aria-pressed", false);
          b.setAttribute("aria-pressed", true);
          group = b.dataset.topic;
          filter();
        }),
    );
  }

  const reader = $(".reader");
  if (!reader) return;

  const postId = Number(reader.dataset.postId);
  if (postId > 0) {
    try {
      const seenKey = "seen:" + postId;
      if (!sessionStorage.getItem(seenKey)) {
        sessionStorage.setItem(seenKey, "1");
        const payload = JSON.stringify({
          id: postId,
          ref: document.referrer || "",
        });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            "/posts/hit",
            new Blob([payload], { type: "application/json" }),
          );
        } else {
          fetch("/posts/hit", {
            method: "POST",
            body: payload,
            keepalive: true,
          });
        }
      }
    } catch {}
  }

  const labels = isJa
    ? {
        serifOn: "ゴシック体",
        serifOff: "明朝体",
        focusOn: "集中モード終了",
        focusOff: "集中モード",
        copied: "コピー完了",
        resume: "続きを読む",
      }
    : isEn
      ? {
          serifOn: "Sans-serif",
          serifOff: "Serif",
          focusOn: "Exit focus",
          focusOff: "Focus mode",
          copied: "Copied",
          resume: "Continue reading",
        }
      : {
          serifOn: "고딕체",
          serifOff: "명조체",
          focusOn: "집중 읽기 종료",
          focusOff: "집중 읽기",
          copied: "복사 완료",
          resume: "이어 읽기",
        };

  if ($("#font")) {
    $("#font").onclick = () =>
      ($("#font").textContent = reader.classList.toggle("serif")
        ? labels.serifOn
        : labels.serifOff);
  }
  if ($("#focus")) {
    $("#focus").onclick = () =>
      ($("#focus").textContent = document.body.classList.toggle("focus")
        ? labels.focusOn
        : labels.focusOff);
  }
  if ($("#copy")) {
    $("#copy").onclick = async () => {
      await navigator.clipboard.writeText(location.href);
      $("#copy").textContent = labels.copied;
    };
  }
  const key = "read:" + location.pathname;
  const progress = () => {
    const h = $(".prose").getBoundingClientRect();
    $("#progress").value = Math.min(
      1,
      Math.max(0, (innerHeight - h.top) / h.height),
    );
  };
  addEventListener("scroll", progress, { passive: true });
  progress();
  try {
    const saved = Number(localStorage.getItem(key));
    if (saved > 300) {
      const b = document.createElement("button");
      b.textContent = labels.resume;
      b.onclick = () => scrollTo(0, saved);
      $(".read-tools").append(b);
    }
    addEventListener("pagehide", () => localStorage.setItem(key, scrollY));
  } catch {}
  document.querySelectorAll(".reader img").forEach(
    (img) =>
      (img.onclick = () => {
        const d = document.createElement("dialog");
        d.append(img.cloneNode());
        document.body.append(d);
        d.onclick = () => d.close();
        d.onclose = () => d.remove();
        d.showModal();
      }),
  );
})();
