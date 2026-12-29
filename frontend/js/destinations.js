"use strict";

// Every place and partner business, with search and filters.
(() => {
  const { el, t, rpc } = window.VB;
  const parts = window.VB_PARTS;
  const list = document.getElementById("list");
  const chips = document.getElementById("chips");
  const input = document.getElementById("q");
  const count = document.getElementById("count");
  const query = new URLSearchParams(location.search);
  let filter = query.get("category") || "";
  let items = [];
  input.value = query.get("q") || "";

  function draw() {
    const words = parts.plain(input.value).split(/\s+/).filter(Boolean);
    const found = items.filter((item) => (!filter || item.filter === filter) && words.every((word) => item.search.includes(word)));
    // A precise search shows everything at once: picture, origin, history, map and distance.
    const detailed = words.length > 0 && found.length <= 2;
    list.replaceChildren(...found.map((item) => (item.place ? parts.placeCard(item.place, detailed) : parts.businessCard(item.business, detailed))));
    if (!found.length) {
      list.replaceChildren(words.length ? parts.empty("No results found", "Check the spelling or try another word.")
        : parts.empty("Nothing here yet", "No place of this kind has been published yet."));
    }
    count.textContent = found.length === 1 ? "1 result" : `${found.length} results`;
    const next = new URLSearchParams({ ...(input.value.trim() ? { q: input.value.trim() } : {}), ...(filter ? { category: filter } : {}) });
    history.replaceState(null, "", next.size ? `?${next}` : location.pathname);
  }

  function drawChips() {
    const options = [["", "All"], ...Object.entries(parts.CATEGORIES), ...Object.entries(parts.TYPES).filter(([type]) => ["Hotel", "Restaurant"].includes(type) || items.some((item) => item.filter === type))];
    if (!options.some(([value]) => value === filter)) filter = "";
    chips.replaceChildren(...options.map(([value, label]) => el("button", {
      type: "button", "aria-pressed": String(value === filter), onclick: () => { filter = value; drawChips(); draw(); }
    }, label)));
  }

  async function load() {
    list.replaceChildren(parts.loading());
    try {
      const [places, businesses] = await Promise.all([rpc("list_places"), rpc("list_businesses")]);
      items = [
        ...places.map((place) => ({ place, filter: place.category, search: parts.plain([place.fr, place.en].map((side) => [side?.name, side?.summary, side?.origin].join(" ")).join(" ")) })),
        ...businesses.map((business) => ({ business, filter: business.type, search: parts.plain([business.name, business.description, business.type, t(parts.TYPES[business.type])].join(" ")) }))
      ];
      drawChips();
      draw();
    } catch (error) { list.replaceChildren(parts.failed(error, load)); }
  }
  input.addEventListener("input", () => { if (items.length) draw(); });
  document.getElementById("search").addEventListener("submit", (event) => { event.preventDefault(); draw(); });
  load();
})();
