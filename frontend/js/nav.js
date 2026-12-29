"use strict";

// The navigation bar shown on the public pages. Place this script just after <header data-vb-nav>.
(() => {
  const { el, t } = window.VB;
  const header = document.querySelector("[data-vb-nav]");
  const page = location.pathname.split("/").pop() || "visit.html";
  const LINKS = [
    ["Home", "visit.html#home"], ["About", "visit.html#about"], ["Services", "visit.html#services"], ["Destinations", "destinations.html"],
    ["Gallery", "visit.html#gallery"], ["Comments", "visit.html#comments"], ["Contact", "visit.html#contact"]
  ];

  const logo = el("img", { src: "images/logo.svg", alt: "", width: "38", height: "38" });

  const results = el("ul", { class: "vb-nav-results", id: "vb-nav-results", hidden: true });
  const input = el("input", { type: "search", name: "q", maxlength: "80", autocomplete: "off", placeholder: "Search a place...", "aria-label": "Search a place" });
  const search = el("form", { class: "vb-nav-search", role: "search", action: "destinations.html" },
    input, el("button", { type: "submit", "aria-label": "Search" }, "⌕"), results);
  const links = el("nav", { class: "vb-nav-links vb-guest-only", id: "vb-nav-links", "aria-label": "Main navigation" },
    ...LINKS.map(([label, href]) => el("a", { href, "aria-current": href === page ? "page" : null }, label)));
  const burger = el("button", { type: "button", class: "vb-tool vb-burger vb-guest-only", "aria-label": "Menu", "aria-expanded": "false", "aria-controls": "vb-nav-links" }, "☰");
  const openMenu = (open) => {
    header.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
    burger.textContent = open ? "✕" : "☰";
  };
  burger.addEventListener("click", () => openMenu(!header.classList.contains("is-open")));
  links.addEventListener("click", () => openMenu(false));

  header.className = "vb-nav";
  header.append(el("div", { class: "vb-nav-row" },
    el("a", { class: "vb-nav-brand", href: "visit.html", "data-vb-home": true, "aria-label": "Xplorea home" },
      el("span", { class: "vb-nav-logo" }, logo), el("span", { translate: "no" }, el("b", {}, "X"), "plorea")),
    links, el("a", { class: "vb-nav-back vb-member-only", href: "visit.html", "data-vb-home": true }, "← My dashboard"), search,
    el("div", { class: "vb-end" }, el("div", { "data-vb-tools": true }), el("div", { "data-vb-account": true }), el("span", { "data-vb-logout-place": true }), burger)));

  // ---- Suggestions while typing ----
  const plain = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  let everything;
  const load = () => (everything ??= Promise.all([window.VB.rpc("list_places"), window.VB.rpc("list_businesses")]).then(([places, businesses]) => [
    ...places.map((item) => ({
      name: window.VB_DB.text(item).name, km: item.km, href: `destination.html?slug=${item.slug}`, image: window.VB.media(item.photos[0]?.url),
      search: plain([item.fr, item.en].map((side) => [side?.name, side?.summary, side?.origin].join(" ")).join(" "))
    })),
    ...businesses.map((item) => ({
      name: item.name, km: item.km, href: `destinations.html?q=${encodeURIComponent(item.name)}`, image: window.VB.media(item.image_url),
      search: plain([item.name, item.type, t(item.type), item.description].join(" "))
    }))
  ]).catch((error) => { everything = null; throw error; }));

  async function suggest() {
    const query = plain(input.value.trim());
    if (!query) { results.hidden = true; return; }
    let found;
    try {
      found = (await load()).filter((item) => query.split(/\s+/).every((word) => item.search.includes(word)));
    } catch (error) {
      results.replaceChildren(el("li", { class: "vb-nav-none", role: "status" }, error.message));
      results.hidden = false;
      return;
    }
    if (plain(input.value.trim()) !== query) return; // the person kept typing
    found.sort((a, b) => plain(b.name).includes(query) - plain(a.name).includes(query));
    results.replaceChildren(...found.slice(0, 6).map((item) => el("li", {}, el("a", { href: item.href },
      item.image ? el("img", { src: item.image, alt: "" }) : el("span", { class: "vb-nav-noimage", "aria-hidden": "true" }, "⌖"),
      el("span", { translate: "no" }, item.name), item.km === null ? null : el("small", {}, `${item.km} km`)))));
    if (!found.length) results.append(el("li", { class: "vb-nav-none", role: "status" }, "No results found"));
    results.hidden = false;
  }
  input.addEventListener("input", suggest);
  input.addEventListener("focus", suggest);
  document.addEventListener("click", (event) => { if (!search.contains(event.target)) results.hidden = true; });
  search.addEventListener("keydown", (event) => { if (event.key === "Escape") { results.hidden = true; input.focus(); results.hidden = true; } });
  search.addEventListener("submit", (event) => { if (!input.value.trim()) event.preventDefault(); });

  // ---- Highlights the section being read on the home page ----
  if (page === "visit.html" && "IntersectionObserver" in window) {
    document.addEventListener("DOMContentLoaded", () => {
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          links.querySelectorAll("a").forEach((link) => {
            if (link.hash === `#${entry.target.id}`) link.setAttribute("aria-current", "true");
            else link.removeAttribute("aria-current");
          });
        }
      }, { rootMargin: "-45% 0px -50% 0px" });
      for (const link of links.querySelectorAll("a")) {
        const section = link.hash && document.getElementById(link.hash.slice(1));
        if (section) observer.observe(section);
      }
    });
  }
})();
