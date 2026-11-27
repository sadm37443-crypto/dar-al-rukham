/* =========================================================================
   MARBLE HOUSE — front-end behaviour
   Vanilla JS, no dependencies.  Handles: navigation, search, favourites,
   lightbox + zoom, product gallery, sharing, scroll reveal, counters.
   ========================================================================= */
(function () {
  "use strict";

  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));

  /* ------------------------------------------------------------ header */
  const header = $("#siteHeader");
  const toTop = $("#toTop");
  const onScroll = () => {
    const y = window.scrollY;
    if (header) header.classList.toggle("is-stuck", y > 20);
    if (toTop) toTop.classList.toggle("is-visible", y > 600);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (toTop) toTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  const burger = $("#burger");
  const nav = $("#mainnav");
  if (burger && nav) {
    burger.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      burger.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      document.body.style.overflow = open ? "hidden" : "";
    });
    $$("a", nav).forEach((a) =>
      a.addEventListener("click", () => {
        nav.classList.remove("is-open");
        burger.classList.remove("is-open");
        document.body.style.overflow = "";
      })
    );
  }

  const searchToggle = $("#searchToggle");
  const searchbar = $("#searchbar");
  if (searchToggle && searchbar) {
    searchToggle.addEventListener("click", () => {
      const open = searchbar.classList.toggle("is-open");
      if (open) { const i = $("input[type=search]", searchbar); if (i) i.focus(); }
    });
  }

  const filtersToggle = $("#filtersToggle");
  const filtersWrap = $("#filtersWrap");
  if (filtersToggle && filtersWrap) {
    filtersToggle.addEventListener("click", () => filtersWrap.classList.toggle("is-open"));
  }

  /* ------------------------------------------------------------ favourites */
  const FAV_KEY = "mh_favorites";
  const readFavs = () => {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]").filter(Number.isFinite); }
    catch (e) { return []; }
  };
  const writeFavs = (list) => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch (e) { /* storage blocked */ }
    paintBadge();
  };
  const paintBadge = () => {
    const n = readFavs().length;
    $$("[data-fav-count]").forEach((el) => {
      el.textContent = n;
      el.style.display = n ? "grid" : "none";
    });
  };
  const paintButtons = () => {
    const favs = readFavs();
    $$("[data-fav-toggle]").forEach((btn) => {
      const id = parseInt(btn.dataset.favToggle, 10);
      btn.classList.toggle("is-fav", favs.includes(id));
      btn.setAttribute("aria-pressed", favs.includes(id) ? "true" : "false");
    });
  };
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-fav-toggle]");
    if (!btn) return;
    e.preventDefault();
    const id = parseInt(btn.dataset.favToggle, 10);
    if (!Number.isFinite(id)) return;
    const favs = readFavs();
    const idx = favs.indexOf(id);
    if (idx > -1) favs.splice(idx, 1); else favs.push(id);
    writeFavs(favs);
    paintButtons();
    if (document.body.dataset.page === "favorites") loadFavorites();
  });
  paintBadge();
  paintButtons();

  /* favourites page: fetch the cards for the stored ids */
  function loadFavorites() {
    const box = $("#favItems");
    if (!box) return;
    const ids = readFavs();
    const empty = $("#favEmpty");
    if (!ids.length) {
      box.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    fetch(box.dataset.url + "?ids=" + ids.join(","), { headers: { "X-Requested-With": "fetch" } })
      .then((r) => r.text())
      .then((html) => {
        box.innerHTML = html;
        paintButtons();
        if (!box.textContent.trim() && empty) empty.hidden = false;
      })
      .catch(() => { box.innerHTML = ""; if (empty) empty.hidden = false; });
  }
  if (document.body.dataset.page === "favorites") loadFavorites();

  /* ------------------------------------------------------------ lightbox */
  const lb = $("#lightbox");
  const lbImg = lb ? $(".lightbox__img", lb) : null;
  const lbCap = lb ? $(".lightbox__caption", lb) : null;
  let group = [];
  let index = 0;

  function openLightbox(items, i) {
    if (!lb) return;
    group = items;
    index = i;
    render();
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function render() {
    if (!group.length) return;
    const item = group[index];
    lbImg.src = item.src;
    lbImg.alt = item.alt || "";
    if (lbCap) lbCap.textContent = group.length > 1 ? `${item.alt || ""} (${index + 1}/${group.length})` : (item.alt || "");
  }
  function closeLightbox() {
    if (!lb) return;
    lb.hidden = true;
    lbImg.src = "";
    document.body.style.overflow = "";
  }
  function step(dir) {
    if (!group.length) return;
    index = (index + dir + group.length) % group.length;
    render();
  }
  if (lb) {
    $(".lightbox__close", lb).addEventListener("click", closeLightbox);
    $(".lightbox__nav--prev", lb).addEventListener("click", () => step(-1));
    $(".lightbox__nav--next", lb).addEventListener("click", () => step(1));
    lb.addEventListener("click", (e) => { if (e.target === lb) closeLightbox(); });
    document.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    });
  }

  /* any element with [data-zoom] opens in the lightbox, grouped by [data-zoom-group] */
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-zoom]");
    if (!trigger) return;
    e.preventDefault();
    const groupName = trigger.dataset.zoomGroup || "";
    const nodes = groupName
      ? $$(`[data-zoom][data-zoom-group="${groupName}"]`)
      : [trigger];
    const items = nodes.map((n) => ({ src: n.dataset.zoom, alt: n.dataset.zoomAlt || "" }));
    openLightbox(items, Math.max(0, nodes.indexOf(trigger)));
  });

  /* ------------------------------------------------------------ product gallery */
  const pdpMain = $("#pdpMainImg");
  if (pdpMain) {
    $$("[data-thumb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $$("[data-thumb]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        pdpMain.src = btn.dataset.thumb;
        const wrap = pdpMain.closest("[data-zoom]");
        if (wrap) wrap.dataset.zoom = btn.dataset.thumb;
      });
    });
  }

  /* ------------------------------------------------------------ share */
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-share]");
    if (!btn) return;
    e.preventDefault();
    const url = btn.dataset.shareUrl || window.location.href;
    const title = btn.dataset.shareTitle || document.title;
    if (btn.dataset.share === "native" && navigator.share) {
      try { await navigator.share({ title, url }); } catch (err) { /* cancelled */ }
      return;
    }
    if (btn.dataset.share === "copy") {
      try {
        await navigator.clipboard.writeText(url);
        const old = btn.getAttribute("title");
        btn.setAttribute("title", btn.dataset.copied || "Copied");
        btn.classList.add("is-copied");
        setTimeout(() => { btn.setAttribute("title", old || ""); btn.classList.remove("is-copied"); }, 1800);
      } catch (err) {
        window.prompt("", url);
      }
    }
  });

  /* ------------------------------------------------------------ reveal + counters */
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$("[data-reveal]").forEach((el) => io.observe(el));

    const counterIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseFloat(el.dataset.counter || "0");
        const dur = 1200;
        const start = performance.now();
        const tick = (now) => {
          const p = Math.min(1, (now - start) / dur);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString();
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        counterIO.unobserve(el);
      });
    }, { threshold: 0.5 });
    $$("[data-counter]").forEach((el) => counterIO.observe(el));
  } else {
    $$("[data-reveal]").forEach((el) => el.classList.add("is-visible"));
  }

  /* ------------------------------------------------------------ catalog UX */
  const sortSelect = $("#sortSelect");
  if (sortSelect) sortSelect.addEventListener("change", () => sortSelect.form.submit());
  $$("[data-autosubmit]").forEach((el) =>
    el.addEventListener("change", () => el.form && el.form.submit())
  );

  /* keep the quote form in view after a hash redirect */
  if (window.location.hash === "#quote") {
    const target = $("#quote");
    if (target) setTimeout(() => target.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
  }
})();
