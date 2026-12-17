(() => {
  const $ = (s) => document.querySelector(s);
  if ($("#find")) {
    const entries = $(".entries"),
      rows = Array.from(entries.children);
    let group = "",
      index = [];
    const filter = () => {
      const q = $("#find").value.trim().toLowerCase();
      let count = 0;
      for (const row of rows) {
        row.hidden =
          !!(group && row.dataset.group !== group) ||
          !(row.textContent + " " + (index[row.pathname] || ""))
            .toLowerCase()
            .includes(q);
        if (!row.hidden) count++;
      }
      $("#total").textContent = count;
      $(".featured").hidden = !!(q || group || $("#sort").selectedIndex);
    };
    $("#sort").onchange = () => {
      entries.append(...rows.reverse());
      filter();
    };
    let loaded = false;
    $("#find").oninput = filter;
    $("#find").onfocus = async () => {
      if (loaded) return;
      const res = await fetch("/search-ko.json");
      if (res.ok) {
        loaded = true;
        index = Object.fromEntries(
          (await res.json()).map((r) => [r[0], r.join(" ")]),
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
  if (!$(".reader")) return;
  $("#font").onclick = () =>
    ($("#font").textContent = $(".reader").classList.toggle("serif")
      ? "고딕체"
      : "명조체");
  $("#focus").onclick = () =>
    ($("#focus").textContent = document.body.classList.toggle("focus")
      ? "집중 읽기 종료"
      : "집중 읽기");
  $("#copy").onclick = async () => {
    await navigator.clipboard.writeText(location.href);
    $("#copy").textContent = "복사 완료";
  };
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
      b.textContent = "이어 읽기";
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
