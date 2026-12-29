"use strict";

// One place in detail: destination.html?slug=...
(() => {
  const { el, rpc, media, money, toast, lang } = window.VB;
  const parts = window.VB_PARTS;
  const main = document.getElementById("main");
  const slug = new URLSearchParams(location.search).get("slug") || "";
  const lines = (value) => el("ul", { translate: "no" }, ...value.split("\n").filter((line) => line.trim()).map((line) => el("li", {}, line)));
  const block = (title, value, asList) => (value?.trim() ? [el("h2", {}, title), asList ? lines(value) : el("p", { translate: "no" }, value)] : []);

  function km(a, b) {
    const rad = (degrees) => degrees * Math.PI / 180;
    const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
    return Math.round(12742 * Math.asin(Math.sqrt(h)));
  }

  function draw(place) {
    const words = window.VB_DB.text(place);
    document.title = `${words.name} – Xplorea`;
    const cover = place.photos[0];
    const mine = el("p", { role: "status" });
    const locate = el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => {
      if (!navigator.geolocation) { mine.textContent = "Your browser cannot give your position."; return; }
      mine.textContent = "Please wait...";
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => { mine.textContent = `${km(coords, place)} km from you, in a straight line.`; },
        () => { mine.textContent = "Your position is not available."; }, { timeout: 10000 });
    } }, "Distance from me");
    const reviews = el("div");
    main.replaceChildren(
      el("p", { class: "vb-label" }, parts.CATEGORIES[place.category]),
      el("h1", { translate: "no" }, words.name),
      el("p", { class: "vb-lead", translate: "no" }, words.summary),
      el("div", { class: "vb-detail" },
        el("div", {},
          el("figure", { class: "vb-hero-photo" }, parts.photo(cover?.url, words.name), cover ? el("small", { translate: "no" }, `${cover[`caption_${lang}`]} · © ${cover.author} · ${cover.license}`) : null),
          ...block("Origin", words.origin), ...block("History", words.history), ...block("What makes it special", words.assets, true),
          ...block("What it brings you", words.benefits, true), ...block("Practical information", words.practical),
          ...(place.photos.length > 1 ? [el("h2", {}, "Photos"), el("div", { class: "vb-gallery", "data-vb-reveal-each": true }, ...parts.gallery(place.photos))] : []),
          el("h2", {}, "Comments"), reviews),
        el("aside", { class: "vb-side" },
          place.is_test ? el("p", {}, el("span", { class: "vb-test" }, "TEST"), " ", "Information and price still being checked.") : null,
          place.price === null ? null : el("p", { class: "vb-price" }, el("small", {}, "From"), " ", el("span", { translate: "no" }, money(place.price)), " ", el("small", {}, "per person")),
          el("a", { class: "vb-button vb-button-hot", href: `reserve.html?slug=${place.slug}`, "data-vb-book": true }, "Book this visit"),
          el("p", {}, "7 people at most, with a tourist guide."),
          parts.mapFrame(place, words.name),
          el("p", {}, el("strong", {}, parts.distance(place.km)), place.km ? el("span", {}, " in a straight line. The road is longer.") : null),
          el("a", { class: "vb-button vb-button-plain", href: parts.routeLink(place), target: "_blank", rel: "noopener" }, "Route in Google Maps"),
          el("button", { class: "vb-button vb-button-plain", type: "button", onclick: async () => {
            try {
              if (navigator.share) await navigator.share({ title: words.name, text: words.summary, url: location.href });
              else { await navigator.clipboard.writeText(location.href); toast("Link copied."); }
            } catch (error) { if (error.name !== "AbortError") toast("The link could not be shared.", "error"); }
          } }, "Share this place"),
          locate, mine)));
    parts.comments(reviews, place.id);
  }

  async function load() {
    main.replaceChildren(parts.loading());
    try {
      const place = (await rpc("list_places")).find((item) => item.slug === slug);
      if (place) draw(place);
      else main.replaceChildren(parts.empty("No results found", el("p", {}, el("a", { class: "vb-button", href: "destinations.html" }, "See all destinations"))));
    } catch (error) { main.replaceChildren(parts.failed(error, load)); }
  }
  load();
})();
