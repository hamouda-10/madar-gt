/* Madar GT — Showroom, Collector Vault, Comparison Matrix, Detail Inspector & Inquiries */

(function () {
  const DEFAULT_COMPARE = [
    "bugatti-chiron-pur-sport",
    "koenigsegg-jesko-absolut",
    "rolls-royce-boat-tail",
  ];

  const STORAGE_KEYS = {
    favs: "madar_favorites",
    compare: "madar_compare",
    inquiries: "madar_inquiries",
  };

  function readStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStore(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const state = {
    category: "all",
    query: "",
    sort: "value-desc",
    view: "grid",
    favs: new Set(
      readStore(STORAGE_KEYS.favs, []).filter((id) =>
        MADAR_CARS.some((c) => c.id === id),
      ),
    ),
    compare: readStore(STORAGE_KEYS.compare, DEFAULT_COMPARE)
      .filter((id) => MADAR_CARS.some((c) => c.id === id))
      .slice(0, 3),
    inquiries: readStore(STORAGE_KEYS.inquiries, []),
    activeCarId: null,
    activeFinishIdx: 0,
  };

  if (state.compare.length === 0) {
    state.compare = [...DEFAULT_COMPARE];
  }

  const carById = (id) => MADAR_CARS.find((c) => c.id === id);
  const t = (ar, enText) => (en ? enText : ar);
  const carTitle = (c) =>
    en ? c.make + " " + c.model : c.arMake + " " + c.arModel;
  const catLabel = (key) => {
    const obj = MADAR_CATEGORIES[key];
    return obj ? t(obj.ar, obj.en) : key;
  };
  const pwrToWt = (c) => Math.round((c.hp / c.weight) * 1000);

  function formatTotalUsd(usd) {
    if (usd >= 1e9) {
      return en
        ? "$" + (usd / 1e9).toFixed(2) + "B"
        : (usd / 1e9).toFixed(2) + " مليار $";
    }
    if (usd >= 1e6) {
      const m = usd / 1e6;
      const str = m >= 100 ? Math.round(m) : m.toFixed(1).replace(/\.0$/, "");
      return en ? "$" + str + "M" : str + " مليون $";
    }
    return en
      ? "$" + Math.round(usd / 1000) + "K"
      : Math.round(usd / 1000) + " ألف $";
  }

  let toastTimer;
  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("visible"), 2400);
  }

  function crestSvg(style) {
    const paths = {
      gullwing:
        '<svg viewBox="0 0 180 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 42h160"/><path d="M22 42c6-12 24-15 48-15 16-14 34-16 56-6 14 6 24 8 34 12l6 9"/><circle cx="46" cy="42" r="9"/><circle cx="136" cy="42" r="9"/><path d="M72 27c10-9 26-10 42-2"/></svg>',
      wedge:
        '<svg viewBox="0 0 180 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 42h164"/><path d="M18 42l12-12 46-12 36 0 42 15 10 9"/><circle cx="48" cy="42" r="9"/><circle cx="134" cy="42" r="9"/><path d="M68 18l16 14h24"/></svg>',
      monolith:
        '<svg viewBox="0 0 180 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 42h164"/><path d="M16 42l8-14h48l24-10h42l20 12 8 12"/><circle cx="44" cy="42" r="9"/><circle cx="138" cy="42" r="9"/><path d="M90 18v12M138 24h18"/></svg>',
      blade:
        '<svg viewBox="0 0 180 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 42h164"/><path d="M18 42l10-16 32-8 26-8 28 10 44 10 8 12"/><circle cx="46" cy="42" r="9"/><circle cx="138" cy="42" r="9"/><path d="M26 24l12-8h14M104 20l18 10"/></svg>',
    };
    return paths[style] || paths.wedge;
  }

  function heartIcon(filled) {
    return filled
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  }

  function scaleIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
  }

  function getFilteredCars() {
    const q = state.query.trim().toLowerCase();
    const list = MADAR_CARS.filter((c) => {
      if (state.category === "saved" && !state.favs.has(c.id)) return false;
      if (
        state.category !== "all" &&
        state.category !== "saved" &&
        c.category !== state.category
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        c.make,
        c.model,
        c.arMake,
        c.arModel,
        c.country,
        c.arCountry,
        c.originCity,
        c.arOriginCity,
        c.engineShort,
        c.engineAr,
        c.engineEn,
        String(c.year),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    const sorters = {
      "value-desc": (a, b) => b.valueUsd - a.valueUsd,
      "hp-desc": (a, b) => b.hp - a.hp,
      "speed-desc": (a, b) => b.topSpeed - a.topSpeed,
      "accel-asc": (a, b) => a.accel - b.accel,
      "rarity-asc": (a, b) => a.productionNum - b.productionNum,
      "year-desc": (a, b) => b.year - a.year,
    };
    list.sort(sorters[state.sort] || sorters["value-desc"]);
    return list;
  }

  function renderSummary(filtered) {
    const el = document.getElementById("collection-summary");
    if (!el) return;
    const totalValue = filtered.reduce((sum, c) => sum + c.valueUsd, 0);
    const maxHp = filtered.reduce((m, c) => Math.max(m, c.hp), 0);
    const maxSpeed = filtered.reduce((m, c) => Math.max(m, c.topSpeed), 0);

    el.innerHTML = [
      [
        String(filtered.length),
        t("سيارات مطابقة للعرض", "Displayed vehicles"),
      ],
      [
        formatTotalUsd(totalValue),
        t("القيمة التقديرية الإجمالية", "Combined estimated value"),
      ],
      [
        maxHp ? maxHp.toLocaleString("en-US") + " PS" : "—",
        t("أعلى قدرة حصانية", "Peak output"),
      ],
      [
        maxSpeed ? maxSpeed + (en ? " km/h" : " كم/س") : "—",
        t("أعلى سرعة قصوى", "Highest top speed"),
      ],
    ]
      .map(
        ([val, lbl]) =>
          `<div class="summary-cell"><strong>${esc(val)}</strong><span>${esc(lbl)}</span></div>`,
      )
      .join("");
  }

  function renderToolbar() {
    const tabsEl = document.getElementById("category-tabs");
    if (tabsEl) {
      tabsEl.innerHTML = Object.entries(MADAR_CATEGORIES)
        .map(([key, label]) => {
          const count = key === "saved" ? ` (${state.favs.size})` : "";
          const activeClass = state.category === key ? "active" : "";
          return `<button role="tab" aria-selected="${state.category === key}" class="${activeClass}" data-cat="${esc(key)}">${esc(t(label.ar, label.en))}${count}</button>`;
        })
        .join("");

      tabsEl.querySelectorAll("button").forEach((btn) => {
        btn.onclick = () => {
          state.category = btn.dataset.cat;
          renderAll();
        };
      });
    }

    const searchEl = document.getElementById("search-input");
    if (searchEl) {
      searchEl.placeholder = t("ابحث عن علامة أو طراز...", "Search marque or model...");
      searchEl.ariaLabel = t("بحث في السيارات", "Search vehicles");
      if (searchEl.value !== state.query) searchEl.value = state.query;
    }

    const sortEl = document.getElementById("sort-select");
    if (sortEl) {
      const options = [
        ["value-desc", t("الأعلى قيمة", "Highest value")],
        ["hp-desc", t("الأقوى (حصان)", "Highest power")],
        ["speed-desc", t("الأعلى سرعة", "Top speed")],
        ["accel-asc", t("الأسرع تسارعاً", "Fastest 0–100")],
        ["rarity-asc", t("الأكثر ندرة", "Rarest production")],
        ["year-desc", t("الأحدث إصداراً", "Newest year")],
      ];
      sortEl.innerHTML = options
        .map(
          ([val, lbl]) =>
            `<option value="${val}"${state.sort === val ? " selected" : ""}>${esc(lbl)}</option>`,
        )
        .join("");
    }

    const gridBtn = document.getElementById("view-grid");
    const listBtn = document.getElementById("view-list");
    if (gridBtn && listBtn) {
      gridBtn.textContent = t("شبكة", "Grid");
      listBtn.textContent = t("جدول", "Table");
      gridBtn.classList.toggle("active", state.view === "grid");
      listBtn.classList.toggle("active", state.view === "list");
      gridBtn.setAttribute("aria-pressed", String(state.view === "grid"));
      listBtn.setAttribute("aria-pressed", String(state.view === "list"));
    }
  }

  function cardMediaHtml(c) {
    if (!c.hasImage) {
      return `<div class="car-media-fallback">${crestSvg(c.crestStyle)}<span>${esc(c.year)}</span></div>`;
    }
    const modeClass = c.imageType === "cutout" ? "is-cutout" : "is-studio";
    return `<div class="car-media ${modeClass}" data-inspect="${esc(c.id)}">
      <img src="${esc(c.image)}" alt="${esc(carTitle(c))}" loading="lazy" referrerpolicy="no-referrer" data-fallback-id="${esc(c.id)}" />
    </div>`;
  }

  function renderFlagshipCards(list) {
    const container = document.getElementById("catalog-container");
    if (!container) return;

    if (list.length === 0) {
      container.innerHTML = `<div class="empty-state">
        <h3>${esc(t("لا توجد سيارات مطابقة", "No matching vehicles"))}</h3>
        <p>${esc(
          state.category === "saved"
            ? t(
                "لم تقم بحفظ أي سيارة في المفضلة بعد. اضغط على زر الحفظ داخل بطاقة أي سيارة.",
                "You haven't saved any vehicles yet. Click Save on any car card to build your private list.",
              )
            : t(
                "جرّب تعديل كلمة البحث أو اختيار فئة مختلفة.",
                "Try adjusting your search query or switching category filters.",
              ),
        )}</p>
        <button id="empty-reset">${esc(t("عرض كل السيارات", "Show all cars"))}</button>
      </div>`;
      const resetBtn = document.getElementById("empty-reset");
      if (resetBtn) {
        resetBtn.onclick = () => {
          state.category = "all";
          state.query = "";
          renderAll();
        };
      }
      return;
    }

    if (state.view === "list") {
      container.innerHTML = `<div class="catalog-table-wrap">
        <table class="catalog-table">
          <thead>
            <tr>
              <th>${esc(t("السيارة", "Vehicle"))}</th>
              <th>${esc(t("الفئة", "Category"))}</th>
              <th>${esc(t("السنة", "Year"))}</th>
              <th>${esc(t("القدرة", "Power"))}</th>
              <th>0–100</th>
              <th>${esc(t("السرعة", "Top Speed"))}</th>
              <th>${esc(t("القيمة", "Est. Value"))}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((c) => {
                const inCmp = state.compare.includes(c.id);
                const isFav = state.favs.has(c.id);
                const thumb = c.hasImage
                  ? `<img src="${esc(c.image)}" alt="" class="${c.imageType === "cutout" ? "cutout-thumb" : ""}" loading="lazy" />`
                  : `<div class="tbl-crest">${crestSvg(c.crestStyle)}</div>`;
                return `<tr>
                  <td>
                    <div class="tbl-car-cell" data-inspect="${esc(c.id)}">
                      ${thumb}
                      <div>
                        <span class="tbl-car-name">${esc(carTitle(c))}</span>
                        <span class="tbl-car-sub">${esc(t(c.arOriginCity, c.originCity))} · ${esc(c.engineShort)}</span>
                      </div>
                    </div>
                  </td>
                  <td>${esc(catLabel(c.category))}</td>
                  <td>${esc(c.year)}</td>
                  <td>${esc(c.hp.toLocaleString("en-US"))} PS</td>
                  <td>${esc(c.accel)} s</td>
                  <td>${esc(c.topSpeedDisplay)}</td>
                  <td class="tbl-gold">${esc(en ? c.valueDisplay : c.arValueDisplay)}</td>
                  <td>
                    <div class="car-action-group">
                      <button class="car-icon-btn ${inCmp ? "active" : ""}" data-compare="${esc(c.id)}" aria-pressed="${inCmp}" title="${esc(t("مقارنة", "Compare"))}">${scaleIcon()}</button>
                      <button class="car-icon-btn ${isFav ? "active" : ""}" data-fav="${esc(c.id)}" aria-pressed="${isFav}" title="${esc(t("حفظ", "Save"))}">${heartIcon(isFav)}</button>
                    </div>
                  </td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
    } else {
      container.innerHTML = `<div class="catalog-grid">
        ${list
          .map((c) => {
            const inCmp = state.compare.includes(c.id);
            const isFav = state.favs.has(c.id);
            return `<article class="car-card">
              ${cardMediaHtml(c)}
              <div class="car-body">
                <div class="car-kicker">
                  <span>${esc(t(c.arCountry, c.country))}</span>
                  <span aria-hidden="true">·</span>
                  <span>${esc(c.year)}</span>
                  <span aria-hidden="true">·</span>
                  <span>${esc(catLabel(c.category))}</span>
                </div>
                <h3 class="car-title" data-inspect="${esc(c.id)}">${esc(carTitle(c))}</h3>
                <p class="car-engine" dir="ltr">${esc(c.engineShort)}</p>
                <div class="car-metrics">
                  <div><strong>${esc(c.hp.toLocaleString("en-US"))}</strong><span>${esc(t("حصان", "PS"))}</span></div>
                  <div><strong>${esc(c.accel)}s</strong><span>0–100</span></div>
                  <div class="metric-val"><strong>${esc(en ? c.valueDisplay : c.arValueDisplay)}</strong><span>${esc(t("تقديريًا", "Est. value"))}</span></div>
                </div>
                <div class="car-actions">
                  <button class="car-btn-inspect" data-inspect="${esc(c.id)}">${esc(t("عرض الملف الكامل", "View dossier"))}</button>
                  <div class="car-action-group">
                    <button class="car-icon-btn ${inCmp ? "active" : ""}" data-compare="${esc(c.id)}" aria-pressed="${inCmp}">
                      ${scaleIcon()}<span>${esc(t(inCmp ? "مضافة" : "قارن", inCmp ? "Added" : "Compare"))}</span>
                    </button>
                    <button class="car-icon-btn ${isFav ? "active" : ""}" data-fav="${esc(c.id)}" aria-pressed="${isFav}" aria-label="${esc(t("حفظ في المفضلة", "Save to favorites"))}">
                      ${heartIcon(isFav)}
                    </button>
                  </div>
                </div>
              </div>
            </article>`;
          })
          .join("")}
      </div>`;
    }

    bindCardActions(container);
  }

  function renderVault(vaultCars) {
    const section = document.getElementById("vault-section");
    const container = document.getElementById("vault-container");
    if (!section || !container) return;

    if (state.view === "list" || vaultCars.length === 0) {
      section.hidden = true;
      return;
    }

    section.hidden = false;
    container.innerHTML = vaultCars
      .map((c) => {
        const inCmp = state.compare.includes(c.id);
        const isFav = state.favs.has(c.id);
        return `<article class="vault-card">
          <div class="vault-art">
            ${crestSvg(c.crestStyle)}
            <span class="vault-value">${esc(en ? c.valueDisplay : c.arValueDisplay)}</span>
          </div>
          <div class="car-kicker">
            <span>${esc(t(c.arCountry, c.country))}</span>
            <span aria-hidden="true">·</span>
            <span>${esc(c.year)}</span>
            <span aria-hidden="true">·</span>
            <span>${esc(t(c.productionAr, c.productionEn))}</span>
          </div>
          <h4 class="car-title" data-inspect="${esc(c.id)}">${esc(carTitle(c))}</h4>
          <p class="vault-story-short">${esc(t(c.storyAr, c.storyEn))}</p>
          <div class="car-metrics">
            <div><strong>${esc(c.hp.toLocaleString("en-US"))}</strong><span>${esc(t("حصان", "PS"))}</span></div>
            <div><strong>${esc(c.topSpeedDisplay)}</strong><span>${esc(t("كم/س", "km/h"))}</span></div>
            <div><strong>${esc(c.accel)}s</strong><span>0–100</span></div>
          </div>
          <div class="car-actions">
            <button class="car-btn-inspect" data-inspect="${esc(c.id)}">${esc(t("تفاصيل الأيقونة", "Open archive"))}</button>
            <div class="car-action-group">
              <button class="car-icon-btn ${inCmp ? "active" : ""}" data-compare="${esc(c.id)}" aria-pressed="${inCmp}">
                ${scaleIcon()}
              </button>
              <button class="car-icon-btn ${isFav ? "active" : ""}" data-fav="${esc(c.id)}" aria-pressed="${isFav}" aria-label="${esc(t("حفظ في المفضلة", "Save to favorites"))}">
                ${heartIcon(isFav)}
              </button>
            </div>
          </div>
        </article>`;
      })
      .join("");

    bindCardActions(container);
  }

  function bindCardActions(root) {
    root.querySelectorAll("[data-inspect]").forEach((el) => {
      el.onclick = () => openInspector(el.dataset.inspect);
    });
    root.querySelectorAll("[data-fav]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleFavorite(btn.dataset.fav);
      };
    });
    root.querySelectorAll("[data-compare]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleCompare(btn.dataset.compare);
      };
    });
    root.querySelectorAll("img[data-fallback-id]").forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          const c = carById(img.dataset.fallbackId);
          const wrap = img.parentElement;
          if (!wrap) return;
          wrap.classList.remove("is-cutout", "is-studio");
          const fallback = document.createElement("div");
          fallback.className = "car-media-fallback";
          fallback.innerHTML =
            crestSvg(c && c.crestStyle) +
            `<span>${esc(c ? carTitle(c) : "")}</span>`;
          img.replaceWith(fallback);
        },
        { once: true },
      );
    });
  }

  function toggleFavorite(id) {
    const c = carById(id);
    if (!c) return;
    if (state.favs.has(id)) {
      state.favs.delete(id);
      showToast(t("أُزيلت من المفضلة", "Removed from saved list"));
    } else {
      state.favs.add(id);
      showToast(t("حُفظت في المفضلة: ", "Saved: ") + carTitle(c));
    }
    writeStore(STORAGE_KEYS.favs, [...state.favs]);
    renderAll();
    if (state.activeCarId === id) renderInspector();
  }

  function toggleCompare(id) {
    const c = carById(id);
    if (!c) return;
    const idx = state.compare.indexOf(id);
    if (idx !== -1) {
      if (state.compare.length === 1) {
        showToast(t("احتفظ بسيارة واحدة على الأقل في المقارنة", "Keep at least one vehicle in comparison"));
        return;
      }
      state.compare.splice(idx, 1);
      showToast(t("أُزيلت من المقارنة", "Removed from comparison"));
    } else {
      if (state.compare.length >= 3) {
        state.compare.shift();
      }
      state.compare.push(id);
      showToast(t("أُضيفت للمقارنة: ", "Added to compare: ") + carTitle(c));
    }
    writeStore(STORAGE_KEYS.compare, state.compare);
    renderAll();
    if (state.activeCarId === id) renderInspector();
  }

  function renderCompare() {
    const selectorsEl = document.getElementById("compare-selectors");
    const bodyEl = document.getElementById("compare-body");
    if (!selectorsEl || !bodyEl) return;

    const slots = [0, 1, 2];
    const selectedCars = state.compare.map(carById).filter(Boolean);

    selectorsEl.innerHTML = slots
      .map((slotIdx) => {
        const current = selectedCars[slotIdx];
        const preview = current
          ? `<div class="compare-slot-preview">
              ${
                current.hasImage
                  ? `<img src="${esc(current.image)}" alt="${esc(carTitle(current))}" class="${current.imageType === "cutout" ? "cutout-thumb" : ""}" />`
                  : `<div class="slot-crest">${crestSvg(current.crestStyle)}</div>`
              }
              <div class="compare-slot-info">
                <strong>${esc(carTitle(current))}</strong>
                <span>${esc(en ? current.valueDisplay : current.arValueDisplay)} · ${esc(current.hp)} PS</span>
              </div>
            </div>
            <div class="compare-slot-actions">
              <button data-inspect="${esc(current.id)}">${esc(t("التفاصيل", "Dossier"))}</button>
              <button data-rev="${esc(current.id)}">${esc(t("تشغيل الصوت", "Rev engine"))}</button>
            </div>`
          : `<div class="compare-slot-info"><span>${esc(t("اختر سيارة للمقارنة", "Select a vehicle to compare"))}</span></div>`;

        return `<div class="compare-slot">
          <div class="compare-slot-top">
            <span>${esc(t("السيارة ", "Vehicle ") + (slotIdx + 1))}</span>
            ${current && selectedCars.length > 1 ? `<button data-remove-slot="${slotIdx}">${esc(t("إزالة", "Remove"))}</button>` : ""}
          </div>
          <select data-slot="${slotIdx}" aria-label="${esc(t("اختر السيارة ", "Select vehicle ") + (slotIdx + 1))}">
            <option value="">${esc(t("— بدون تحديد —", "— None —"))}</option>
            ${MADAR_CARS.map(
              (c) =>
                `<option value="${esc(c.id)}"${current && current.id === c.id ? " selected" : ""}>${esc(carTitle(c))} (${c.year})</option>`,
            ).join("")}
          </select>
          ${preview}
        </div>`;
      })
      .join("");

    selectorsEl.querySelectorAll("select[data-slot]").forEach((sel) => {
      sel.onchange = () => {
        const idx = Number(sel.dataset.slot);
        const val = sel.value;
        const next = [...selectedCars.map((c) => c.id)];
        if (!val) {
          if (next.length > 1) next.splice(idx, 1);
        } else if (idx < next.length) {
          next[idx] = val;
        } else {
          next.push(val);
        }
        state.compare = [...new Set(next)].slice(0, 3);
        writeStore(STORAGE_KEYS.compare, state.compare);
        renderAll();
      };
    });

    selectorsEl.querySelectorAll("[data-remove-slot]").forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.removeSlot);
        if (state.compare.length > 1) {
          state.compare.splice(idx, 1);
          writeStore(STORAGE_KEYS.compare, state.compare);
          renderAll();
        }
      };
    });

    selectorsEl.querySelectorAll("[data-inspect]").forEach((btn) => {
      btn.onclick = () => openInspector(btn.dataset.inspect);
    });

    selectorsEl.querySelectorAll("[data-rev]").forEach((btn) => {
      btn.onclick = () => {
        const c = carById(btn.dataset.rev);
        if (c && typeof playEngineRev === "function") {
          playEngineRev(c);
          showToast(t("صوت محرك ", "Engine sound: ") + carTitle(c));
        }
      };
    });

    if (selectedCars.length === 0) {
      bodyEl.innerHTML = "";
      return;
    }

    const metrics = [
      {
        label: t("القدرة الحصانية", "Power Output"),
        unit: "PS",
        get: (c) => c.hp,
        fmt: (c) => c.hp.toLocaleString("en-US") + " PS",
        ratio: (c, arr) => c.hp / Math.max(...arr.map((x) => x.hp)),
        better: "high",
      },
      {
        label: t("السرعة القصوى", "Top Speed"),
        unit: "km/h",
        get: (c) => c.topSpeed,
        fmt: (c) => c.topSpeedDisplay + (en ? " km/h" : " كم/س"),
        ratio: (c, arr) => c.topSpeed / Math.max(...arr.map((x) => x.topSpeed)),
        better: "high",
      },
      {
        label: t("التسارع (0–100 كم/س)", "0–100 km/h Sprint"),
        unit: t("أسرع", "Lower is faster"),
        get: (c) => c.accel,
        fmt: (c) => c.accel + " s",
        ratio: (c, arr) => Math.min(...arr.map((x) => x.accel)) / c.accel,
        better: "low",
      },
      {
        label: t("نسبة القوة إلى الوزن", "Power-to-Weight"),
        unit: "PS / t",
        get: (c) => pwrToWt(c),
        fmt: (c) => pwrToWt(c).toLocaleString("en-US") + " PS/t",
        ratio: (c, arr) => pwrToWt(c) / Math.max(...arr.map((x) => pwrToWt(x))),
        better: "high",
      },
      {
        label: t("عزم الدوران", "Peak Torque"),
        unit: "Nm",
        get: (c) => c.torque,
        fmt: (c) => c.torque.toLocaleString("en-US") + " Nm",
        ratio: (c, arr) => c.torque / Math.max(...arr.map((x) => x.torque)),
        better: "high",
      },
      {
        label: t("القيمة السوقية التقديرية", "Estimated Market Value"),
        unit: t("مقياس لوغاريتمي", "Log scale"),
        get: (c) => c.valueUsd,
        fmt: (c) => (en ? c.valueDisplay : c.arValueDisplay),
        ratio: (c, arr) =>
          Math.log10(c.valueUsd) /
          Math.max(...arr.map((x) => Math.log10(x.valueUsd))),
        better: "high",
      },
    ];

    const barsHtml = metrics
      .map((m) => {
        const target =
          m.better === "high"
            ? Math.max(...selectedCars.map(m.get))
            : Math.min(...selectedCars.map(m.get));
        return `<div class="cmp-metric-row">
          <div class="cmp-metric-title">
            <strong>${esc(m.label)}</strong>
            <span>${esc(m.unit)}</span>
          </div>
          <div class="cmp-bars-grid">
            ${selectedCars
              .map((c) => {
                const isLead = selectedCars.length > 1 && m.get(c) === target;
                const scale = Math.max(0.06, Math.min(1, m.ratio(c, selectedCars)));
                return `<div class="cmp-bar-item ${isLead ? "is-leader" : ""}">
                  <span class="cmp-bar-name">${esc(carTitle(c))}</span>
                  <div class="cmp-bar-track"><div class="cmp-bar-fill" style="transform:scaleX(${scale.toFixed(3)})"></div></div>
                  <span class="cmp-bar-val">${esc(m.fmt(c))}</span>
                </div>`;
              })
              .join("")}
          </div>
        </div>`;
      })
      .join("");

    const bestLabel = `<span class="leader-label">· ${esc(t("الأفضل", "Best"))}</span>`;
    const rows = [
      { label: t("بلد المنشأ", "Origin"), val: (c) => t(c.arOriginCity + "، " + c.arCountry, c.originCity + ", " + c.country) },
      { label: t("سنة الإصدار", "Year"), val: (c) => String(c.year) },
      { label: t("المحرك", "Engine"), val: (c) => t(c.engineAr, c.engineEn) },
      { label: t("ناقل الحركة", "Transmission"), val: (c) => t(c.transmissionAr, c.transmissionEn) },
      { label: t("الدفع", "Drivetrain"), val: (c) => t(c.drivetrainAr, c.drivetrainEn) },
      {
        label: t("الوزن", "Weight"),
        val: (c) => c.weight.toLocaleString("en-US") + " kg",
        best: (c) => selectedCars.length > 1 && c.weight === Math.min(...selectedCars.map((x) => x.weight)),
      },
      {
        label: t("أقصى دورات", "Redline"),
        val: (c) => c.redline.toLocaleString("en-US") + " RPM",
        best: (c) => selectedCars.length > 1 && c.redline === Math.max(...selectedCars.map((x) => x.redline)),
      },
      { label: t("حجم الإنتاج", "Production"), val: (c) => t(c.productionAr, c.productionEn) },
    ];

    const tableHtml = `<div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th>${esc(t("المواصفة", "Specification"))}</th>
            ${selectedCars.map((c) => `<th>${esc(carTitle(c))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `<tr>
                <th>${esc(r.label)}</th>
                ${selectedCars
                  .map((c) => {
                    const isBest = r.best && r.best(c);
                    return `<td class="${isBest ? "is-leader" : ""}">${esc(r.val(c))}${isBest ? bestLabel : ""}</td>`;
                  })
                  .join("")}
              </tr>`,
            )
            .join("")}
        </tbody>
      </table>
    </div>`;

    bodyEl.innerHTML = `<div class="compare-bars">${barsHtml}</div>${tableHtml}`;
  }

  function renderRequests() {
    const band = document.getElementById("requests-band");
    const listEl = document.getElementById("requests-list");
    if (!band || !listEl) return;

    if (state.inquiries.length === 0) {
      band.hidden = true;
      return;
    }

    band.hidden = false;
    listEl.innerHTML = state.inquiries
      .map(
        (req) => `<div class="request-item">
          <strong>${esc(req.carName)}</strong>
          <div class="request-meta">
            ${esc(req.name)} · ${esc(req.cityLabel)}<br />
            ${esc(t("مرجع الطلب: ", "Ref: ") + req.ref)} · ${esc(req.date)}
          </div>
        </div>`,
      )
      .join("");
  }

  function openInspector(id) {
    const c = carById(id);
    if (!c) return;
    state.activeCarId = id;
    state.activeFinishIdx = 0;
    const backdrop = document.getElementById("inspector-backdrop");
    if (backdrop) {
      backdrop.hidden = false;
      document.body.style.overflow = "hidden";
      renderInspector();
      const closeBtn = document.getElementById("insp-close");
      if (closeBtn) closeBtn.focus();
    }
  }

  function closeInspector() {
    const backdrop = document.getElementById("inspector-backdrop");
    if (!backdrop) return;
    backdrop.hidden = true;
    document.body.style.overflow = "";
    state.activeCarId = null;
  }

  function stepInspector(dir) {
    const idx = MADAR_CARS.findIndex((c) => c.id === state.activeCarId);
    if (idx === -1) return;
    const nextIdx = (idx + dir + MADAR_CARS.length) % MADAR_CARS.length;
    state.activeCarId = MADAR_CARS[nextIdx].id;
    state.activeFinishIdx = 0;
    renderInspector();
  }

  function renderInspector() {
    const c = carById(state.activeCarId);
    const content = document.getElementById("inspector-content");
    if (!c || !content) return;

    const finish = c.finishes[state.activeFinishIdx] || c.finishes[0];
    const inCmp = state.compare.includes(c.id);
    const isFav = state.favs.has(c.id);

    const prevBtn = document.getElementById("insp-prev");
    const nextBtn = document.getElementById("insp-next");
    const closeBtn = document.getElementById("insp-close");
    if (prevBtn) prevBtn.textContent = t("← السيارة السابقة", "← Previous car");
    if (nextBtn) nextBtn.textContent = t("السيارة التالية →", "Next car →");
    if (closeBtn) closeBtn.textContent = "×";

    const media = c.hasImage
      ? `<div class="insp-stage ${c.imageType === "cutout" ? "is-cutout" : "is-studio"}" id="insp-stage" style="--insp-glow:${esc(finish.hex)}44">
          <img src="${esc(c.image)}" alt="${esc(carTitle(c))}" referrerpolicy="no-referrer" />
        </div>`
      : `<div class="insp-stage" id="insp-stage" style="--insp-glow:${esc(finish.hex)}44">
          <div class="insp-crest">
            ${crestSvg(c.crestStyle)}
            <span>${esc(c.make)} · ${esc(c.year)}</span>
          </div>
        </div>`;

    const specPairs = [
      [t("المحرك", "Engine"), t(c.engineAr, c.engineEn)],
      [t("القدرة الحصانية", "Output"), c.hp.toLocaleString("en-US") + " PS"],
      [t("عزم الدوران", "Torque"), c.torque.toLocaleString("en-US") + " Nm"],
      [t("التسارع 0–100", "0–100 km/h"), c.accel + " s"],
      [t("السرعة القصوى", "Top Speed"), c.topSpeedDisplay + (en ? " km/h" : " كم/ساعة")],
      [t("الوزن", "Weight"), c.weight.toLocaleString("en-US") + " kg"],
      [t("القوة / الوزن", "Power-to-Weight"), pwrToWt(c).toLocaleString("en-US") + " PS/t"],
      [t("الخط الأحمر", "Redline"), c.redline.toLocaleString("en-US") + " RPM"],
      [t("ناقل الحركة", "Transmission"), t(c.transmissionAr, c.transmissionEn)],
      [t("الدفع", "Drivetrain"), t(c.drivetrainAr, c.drivetrainEn)],
      [t("الشاسيه", "Chassis"), t(c.chassisAr, c.chassisEn)],
      [t("الديناميكا الهوائية", "Aerodynamics"), t(c.aeroAr, c.aeroEn)],
      [t("المنشأ", "Origin"), t(c.arOriginCity + "، " + c.arCountry, c.originCity + ", " + c.country)],
      [t("حجم الإنتاج", "Production"), t(c.productionAr, c.productionEn)],
    ];

    content.innerHTML = `<div class="insp-grid">
      <div>
        ${media}
        <div class="insp-controls-panel">
          <div class="swatch-row">
            <div class="swatch-label">
              ${esc(t("اللون المقترح:", "Bespoke finish:"))}
              <strong id="insp-finish-name">${esc(t(finish.ar, finish.en))}</strong>
            </div>
            <div class="swatches">
              ${c.finishes
                .map(
                  (f, idx) =>
                    `<button class="swatch-btn ${idx === state.activeFinishIdx ? "active" : ""}" style="background:${esc(f.hex)}" data-finish="${idx}" aria-label="${esc(t(f.ar, f.en))}" aria-pressed="${idx === state.activeFinishIdx}"></button>`,
                )
                .join("")}
            </div>
          </div>

          <div class="rpm-box">
            <div class="rpm-top">
              <div class="rpm-readout" dir="ltr">
                <strong id="rpm-num">${Math.round(c.redline * 0.11).toLocaleString("en-US")}</strong>
                <span>/ ${c.redline.toLocaleString("en-US")} RPM</span>
              </div>
              <button class="rpm-rev-btn" id="insp-rev-btn">${esc(t("تشغيل صوت المحرك", "Rev engine"))}</button>
            </div>
            <div class="rpm-track"><div class="rpm-fill" id="rpm-fill"></div></div>
          </div>
        </div>
      </div>

      <div>
        <p class="insp-kicker">${esc(catLabel(c.category))} · ${esc(c.year)} · ${esc(t(c.productionAr, c.productionEn))}</p>
        <h2 class="insp-title" id="inspector-title">${esc(carTitle(c))}</h2>
        <div class="insp-val">
          ${esc(en ? c.valueDisplay : c.arValueDisplay)}
          <span>${esc(t("قيمة سوقية/مزادات تقديرية", "Estimated market / auction value"))}</span>
        </div>
        <p class="insp-story">${esc(t(c.storyAr, c.storyEn))}</p>
        <ul class="insp-highlights">
          ${(en ? c.highlightsEn : c.highlightsAr)
            .map((item) => `<li>${esc(item)}</li>`)
            .join("")}
        </ul>
        <div class="insp-cta-row">
          <button class="insp-btn-primary" id="insp-compare-jump">${esc(t(inCmp ? "افتح المقارنة" : "أضف للمقارنة", inCmp ? "Open comparison" : "Add to compare"))}</button>
          <button class="insp-btn-secondary ${isFav ? "active" : ""}" id="insp-fav-btn">${esc(t(isFav ? "محفوظة بالمفضلة" : "حفظ بالمفضلة", isFav ? "Saved" : "Save to favorites"))}</button>
        </div>

        <div class="specs-grid">
          ${specPairs
            .map(
              ([k, v]) =>
                `<div class="spec-row"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`,
            )
            .join("")}
        </div>

        <form class="inquiry-box" id="inquiry-form" novalidate>
          <h4>${esc(t("طلب معاينة خاصة", "Request private viewing"))}</h4>
          <p>${esc(t("سجّل اهتمامك محليًا في المتصفح مع حفظ مرجع الموعد في قائمة طلباتك.", "Log a private viewing preference saved locally in your browser with a reference number."))}</p>
          <div class="inquiry-fields">
            <input name="name" type="text" placeholder="${esc(t("الاسم الكامل", "Full name"))}" required />
            <input name="email" type="email" placeholder="${esc(t("البريد الإلكتروني", "Email address"))}" required />
            <select name="city" class="full-span">
              ${MADAR_SHOWROOM_CITIES.map(
                (city) =>
                  `<option value="${esc(city.id)}">${esc(t(city.ar, city.en))}</option>`,
              ).join("")}
            </select>
          </div>
          <textarea name="notes" placeholder="${esc(t("ملاحظات إضافية (اختياري)", "Notes or preferred date (optional)"))}"></textarea>
          <p class="inquiry-error" id="inquiry-error" hidden></p>
          <button type="submit" class="inquiry-submit">${esc(t("حفظ طلب المعاينة", "Save viewing request"))}</button>
        </form>
      </div>
    </div>`;

    content.querySelectorAll("[data-finish]").forEach((btn) => {
      btn.onclick = () => {
        state.activeFinishIdx = Number(btn.dataset.finish);
        const f = c.finishes[state.activeFinishIdx];
        const stageEl = document.getElementById("insp-stage");
        const nameEl = document.getElementById("insp-finish-name");
        if (stageEl && f) stageEl.style.setProperty("--insp-glow", f.hex + "55");
        if (nameEl && f) nameEl.textContent = t(f.ar, f.en);
        content.querySelectorAll("[data-finish]").forEach((b, i) => {
          b.classList.toggle("active", i === state.activeFinishIdx);
          b.setAttribute("aria-pressed", String(i === state.activeFinishIdx));
        });
      };
    });

    const revBtn = document.getElementById("insp-rev-btn");
    if (revBtn) {
      revBtn.onclick = () => {
        const numEl = document.getElementById("rpm-num");
        const fillEl = document.getElementById("rpm-fill");
        playEngineRev(c, (rpm, norm) => {
          if (numEl) numEl.textContent = rpm.toLocaleString("en-US");
          if (fillEl) fillEl.style.transform = `scaleX(${Math.max(0.06, norm).toFixed(3)})`;
        });
      };
    }

    const favBtn = document.getElementById("insp-fav-btn");
    if (favBtn) favBtn.onclick = () => toggleFavorite(c.id);

    const cmpBtn = document.getElementById("insp-compare-jump");
    if (cmpBtn) {
      cmpBtn.onclick = () => {
        if (!state.compare.includes(c.id)) {
          toggleCompare(c.id);
        }
        closeInspector();
        jump("compare");
      };
    }

    const form = document.getElementById("inquiry-form");
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const errEl = document.getElementById("inquiry-error");
        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim();
        const cityId = form.elements.city.value;
        const notes = form.elements.notes.value.trim();

        if (!name || name.length < 2) {
          errEl.hidden = false;
          errEl.textContent = t("يرجى إدخال الاسم الكامل.", "Please enter your full name.");
          return;
        }
        if (!email || !email.includes("@")) {
          errEl.hidden = false;
          errEl.textContent = t("يرجى إدخال بريد إلكتروني صحيح.", "Please enter a valid email address.");
          return;
        }
        errEl.hidden = true;

        const cityObj = MADAR_SHOWROOM_CITIES.find((x) => x.id === cityId) || MADAR_SHOWROOM_CITIES[0];
        const ref = "MD-" + String(Date.now()).slice(-6);
        state.inquiries.unshift({
          ref,
          carId: c.id,
          carName: carTitle(c),
          name,
          email,
          cityLabel: t(cityObj.ar, cityObj.en),
          notes,
          date: new Date().toLocaleDateString(en ? "en-GB" : "ar-EG"),
        });
        writeStore(STORAGE_KEYS.inquiries, state.inquiries);
        renderRequests();
        form.reset();
        showToast(t("تم حفظ طلب المعاينة برقم ", "Viewing request saved: ") + ref);
      };
    }
  }

  function renderStaticText() {
    const map = [
      ["garage-kicker", t("المجموعة المختارة · 15 تحفة هندسية", "Curated collection · 15 masterpieces")],
      ["garage-title", t("صالة العرض الفاخرة", "The Luxury Showroom")],
      [
        "garage-sub",
        t(
          "مجموعة نادرة تجمع بين أسرع سيارات الهايبركار في العالم، وأفخم السيارات المصممة حسب الطلب، وأيقونات المزادات التاريخية.",
          "An extraordinary archive uniting record-breaking hypercars, one-of-a-kind coachbuilt commissions, and auction-record icons.",
        ),
      ],
      ["vault-kicker", t("خزنة المقتنيات النادرة", "Collector's vault")],
      ["vault-title", t("أيقونات تاريخية ومقتنيات فريدة", "Rare Icons & One-Off Commissions")],
      [
        "vault-sub",
        t(
          "ست سيارات استثنائية يتجاوز إنتاج بعضها نسخة واحدة فقط في العالم — اضغط على أي بطاقة لقراءة ملفها الهندسي والتاريخي الكامل.",
          "Six ultra-rare legends, several built strictly as one-off or single-digit commissions. Open any dossier to inspect full specs and heritage.",
        ),
      ],
      ["compare-kicker", t("تحليل الأداء والمواصفات", "Performance matrix")],
      ["compare-title", t("مقارنة جنبًا إلى جنب", "Side-by-Side Comparison")],
      [
        "compare-sub",
        t(
          "اختر حتى ثلاث سيارات من أصل 15 لمقارنة القوة والتسارع والسرعة القصوى والقيمة السوقية.",
          "Select up to three vehicles from the 15-car catalog to benchmark power, sprint, top speed, and estimated value.",
        ),
      ],
      ["compare-reset", t("استعادة المقارنة الافتراضية", "Reset defaults")],
      ["req-kicker", t("محفوظة محليًا في متصفحك", "Saved locally in this browser")],
      ["req-title", t("طلبات المعاينة الخاصة", "Private Viewing Requests")],
      ["req-clear", t("مسح الطلبات", "Clear requests")],
      [
        "footer-copy",
        t(
          "مدار © 2026 — معرض افتراضي مستقل للسيارات الفاخرة والخارقة.",
          "Madar GT © 2026 — Independent virtual showroom for luxury & hypercars.",
        ),
      ],
      [
        "footer-note",
        t(
          "الأسعار والقيم السوقية تقديرية للأغراض المعرفية والعلامات تعود لأصحابها.",
          "Market valuations are approximate estimates for reference. Trademarks belong to respective owners.",
        ),
      ],
    ];
    map.forEach(([id, text]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

  function renderAll() {
    renderStaticText();
    renderToolbar();
    const filtered = getFilteredCars();
    renderSummary(filtered);
    if (state.view === "list") {
      renderFlagshipCards(filtered);
      renderVault([]);
    } else {
      const photographed = filtered.filter((c) => c.hasImage);
      const vault = filtered.filter((c) => !c.hasImage);
      renderFlagshipCards(
        photographed.length > 0 || filtered.length === 0 ? photographed : [],
      );
      if (photographed.length === 0 && vault.length > 0) {
        const container = document.getElementById("catalog-container");
        if (container) container.innerHTML = "";
      }
      renderVault(vault);
    }
    renderCompare();
    renderRequests();
  }

  // Bind global controls
  const searchInput = document.getElementById("search-input");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      renderAll();
    });
  }

  const sortSelect = document.getElementById("sort-select");
  if (sortSelect) {
    sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderAll();
    });
  }

  const gridBtn = document.getElementById("view-grid");
  const listBtn = document.getElementById("view-list");
  if (gridBtn) {
    gridBtn.onclick = () => {
      state.view = "grid";
      renderAll();
    };
  }
  if (listBtn) {
    listBtn.onclick = () => {
      state.view = "list";
      renderAll();
    };
  }

  const resetCmpBtn = document.getElementById("compare-reset");
  if (resetCmpBtn) {
    resetCmpBtn.onclick = () => {
      state.compare = [...DEFAULT_COMPARE];
      writeStore(STORAGE_KEYS.compare, state.compare);
      renderAll();
      showToast(t("تمت استعادة المقارنة الافتراضية", "Comparison reset to defaults"));
    };
  }

  const reqClearBtn = document.getElementById("req-clear");
  if (reqClearBtn) {
    reqClearBtn.onclick = () => {
      state.inquiries = [];
      writeStore(STORAGE_KEYS.inquiries, []);
      renderRequests();
      showToast(t("تم مسح طلبات المعاينة", "Cleared viewing requests"));
    };
  }

  // Inspector bindings
  const backdrop = document.getElementById("inspector-backdrop");
  if (backdrop) {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeInspector();
    });
  }
  const inspClose = document.getElementById("insp-close");
  const inspPrev = document.getElementById("insp-prev");
  const inspNext = document.getElementById("insp-next");
  if (inspClose) inspClose.onclick = closeInspector;
  if (inspPrev) inspPrev.onclick = () => stepInspector(-1);
  if (inspNext) inspNext.onclick = () => stepInspector(1);

  document.addEventListener("keydown", (e) => {
    if (!backdrop || backdrop.hidden) return;
    if (e.key === "Escape") closeInspector();
    else if (e.key === "ArrowLeft") stepInspector(en ? -1 : 1);
    else if (e.key === "ArrowRight") stepInspector(en ? 1 : -1);
  });

  window.openInspector = openInspector;
  window.closeInspector = closeInspector;
  window.refreshShowroomLabels = () => {
    renderAll();
    if (state.activeCarId) renderInspector();
  };

  renderAll();
})();
