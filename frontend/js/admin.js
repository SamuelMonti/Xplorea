"use strict";

// The exact folder of the map pins: Leaflet can guess it wrongly when its style arrives late.
if (window.L) L.Icon.Default.imagePath = "vendor/leaflet/images/";

// Admin dashboard.
(() => {
  const BERTOUA = [4.5779, 13.6846];
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const state = { sites: [], partners: [], users: [], reviews: [] };
  const SUBTITLES = {
    dashboard: ["Dashboard", "Welcome back. Here’s what’s happening in Bertoua today."],
    activity: ["Activity", "Everything that changes in the database."],
    sites: ["Sites", "Manage the places users can discover."],
    partners: ["Partners", "Review and manage tourism partners."],
    users: ["Users", "Everyone with an Xplorea account."],
    reviews: ["Reviews", "What users are saying."],
    bookings: ["Bookings", "Who is coming, when, and what is paid."],
    slots: ["Visits", "Dates and times people can book. 7 people at most."],
    rates: ["Prices", "Price per person and extras, for each place."],
    guides: ["Guides", "The people who lead the visits."],
    photos: ["Photos", "Pictures of the places and of the gallery."],
    faqs: ["FAQ", "Questions and answers on the home page."]
  };

  // ---- Helpers ----
  async function api(url, method, body) {
    try {
      return await window.VB.api(`/api/${url}`, method, body);
    } catch (error) {
      if (error.status === 401) location.href = "login.html";
      throw error;
    }
  }

  let toastTimer;
  function toast(message) {
    const box = $("#admin-toast");
    box.textContent = message;
    box.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove("is-visible"), 3500);
  }

  // Text is always set with textContent, so nothing a user typed can run as code.
  function el(tag, className, ...children) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children.filter((child) => child !== null && child !== undefined));
    return node;
  }

  const { t, avatar } = window.VB;
  const KINDS = { tourist: "User", guide: "Guide", partner: "Partner", admin: "Administrator" };

  // Text typed by a user: shown as it is, never translated.
  function raw(tag, value) {
    const node = el(tag, "", value);
    node.translate = false;
    return node;
  }
  const position = (item) => (item.latitude == null || item.longitude == null
    ? "Not set" : `${Number(item.latitude).toFixed(4)}, ${Number(item.longitude).toFixed(4)}`);

  function actionButton(label, style, action) {
    const button = el("button", `action-button action-${style}`, label);
    button.type = "button";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await action();
      } catch (error) {
        toast(error.message);
      } finally {
        button.disabled = false;
      }
    });
    return button;
  }

  function fill(bodies, items, columns, emptyMessage, makeCells) {
    for (const body of bodies) {
      if (items.length) {
        body.replaceChildren(...items.map((item) => el("tr", "", ...makeCells(item).map((cell) => el("td", "", cell)))));
      } else {
        const cell = el("td", "table-message", emptyMessage);
        cell.colSpan = columns;
        body.replaceChildren(el("tr", "", cell));
      }
    }
  }

  const matches = (query, ...values) => values.filter(Boolean).join(" ").toLowerCase().includes(query.trim().toLowerCase());

  // ---- Tables ----
  const { client, unwrap } = window.VB_DB;
  const LABELS = { nature: "Nature", scenic: "Scenic sites", history: "History", culture: "Culture" };

  function siteCell(site) {
    const image = el("img", "site-thumb");
    image.alt = "";
    if (site.image) image.src = site.image;
    const about = site.summary;
    return el("div", "site-cell", image, el("div", "", raw("strong", site.name),
      raw("small", about.length > 70 ? `${about.slice(0, 70)}…` : about),
      site.published && !site.is_test ? null : el("span", "status-pill status-pending", site.published ? "Test" : "Hidden")));
  }

  const siteCells = (site) => [
    siteCell(site),
    el("span", "category-pill site-category", LABELS[site.category]),
    position(site),
    el("span", "price-cell", site.price === null ? "Not set" : window.VB.money(site.price)),
    el("div", "row-actions",
      actionButton("Edit", "edit", () => openForm(site)),
      actionButton("Delete", "delete", async () => {
        if (!confirm(t(`Delete "${site.name}"? Its reviews are deleted too.`))) return;
        unwrap(await client.from("places").delete().eq("id", site.id));
        await refresh();
        toast("Site deleted.");
      }))
  ];

  function partnerName(partner, withStatus) {
    const status = el("span", `status-pill${partner.status === "approved" ? "" : " status-pending"}`, partner.status);
    const idCard = partner.has_id_card
      ? actionButton("Show ID card", "edit", async () => {
        const { idCard: number } = await api(`admin/partners/${partner.id}/id-card`);
        idCard.replaceWith(raw("strong", `ID: ${number}`));
      })
      : el("small", "", "No ID card number");
    return el("div", "partner-name", raw("strong", partner.business_name),
      raw("small", `${partner.owner_name} · ${partner.email}`),
      el("div", "partner-checks", withStatus ? status : null, idCard));
  }

  function partnerActions(partner) {
    const change = (status, message) => async () => {
      await api(`admin/partners/${partner.id}`, "PATCH", { status });
      await refresh();
      toast(message);
    };
    return el("div", "row-actions",
      partner.status === "approved" ? null
        : actionButton("Approve", "approve", change("approved", `${partner.business_name} is now visible to users.`)),
      partner.status === "rejected" ? null
        : actionButton("Reject", "reject", change("rejected", `${partner.business_name} is not shown to users.`)));
  }

  function renderSites() {
    const all = $("#global-search").value;
    const category = $("#site-category-filter").value;
    const found = (query) => state.sites.filter((site) => matches(all, site.name, site.category, site.summary)
      && matches(query, site.name, site.category, site.summary));
    fill([$("#sites-table-body")], found($("#site-search").value).filter((site) => !category || site.category === category),
      5, "No sites found.", siteCells);
    fill($$(".sites-table-body"), found($(".section-site-search").value), 5, "No sites found.", siteCells);
  }

  function render() {
    const query = $("#global-search").value;
    renderSites();

    const partners = state.partners.filter((p) => matches(query, p.business_name, p.type, p.owner_name, p.email));
    fill([$("#pending-partners-body")], partners.filter((p) => p.status === "pending").slice(0, 5), 5, "No partners are waiting.", (p) => [
      partnerName(p), p.type || "Not set", position(p), el("span", "status-pill status-pending", "Pending"), partnerActions(p)
    ]);
    fill($$(".pending-partners-body"), partners, 6, "No partners found.", (p) => [
      partnerName(p, true), p.type || "Not set", p.phone || "Not set", position(p),
      p.price == null ? "Not listed" : `${p.price.toLocaleString()} FCFA`, partnerActions(p)
    ]);
    fill([$("#users-table-body")], state.users.filter((u) => matches(query, u.name, u.email, t(KINDS[u.kind] || u.role))), 4, "No users found.",
      (u) => [el("div", "site-cell", avatar(u), raw("strong", u.name)), raw("span", u.email), raw("span", u.phone || "—"), el("span", "category-pill", KINDS[u.kind] || u.role)]);
    fill([$("#reviews-table-body")], state.reviews.filter((r) => matches(query, r.place_name, r.user_name, r.comment, t(KINDS[r.user_kind] || ""))), 5, "No reviews yet.", (r) => [
      raw("span", r.place_name || "Xplorea"), el("div", "review-author", raw("span", r.user_name), KINDS[r.user_kind] ? el("span", "category-pill", KINDS[r.user_kind]) : ""), r.rating ? "★".repeat(r.rating) + "☆".repeat(5 - r.rating) : "—", raw("span", r.comment || "—"),
      actionButton("Delete", "delete", async () => {
        if (!confirm(t("Delete this review?"))) return;
        await api(`admin/reviews/${r.id}`, "DELETE");
        await refresh();
        toast("Review deleted.");
      })
    ]);
  }

  // ---- Maps ----
  const tiles = (map) => L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  let sitesMap, sitesLayer, formMap, formMarker;
  if (window.L) {
    sitesMap = L.map("sitesMap", { scrollWheelZoom: false }).setView(BERTOUA, 7);
    tiles(sitesMap);
    sitesLayer = L.layerGroup().addTo(sitesMap);
  }

  function renderMap() {
    if (!sitesMap) return;
    sitesLayer.clearLayers();
    for (const site of state.sites) {
      L.marker([site.latitude, site.longitude]).bindPopup(el("strong", "", site.name)).addTo(sitesLayer);
    }
  }

  // ---- Add / edit form ----
  const form = $("#site-form");
  const modal = $("#site-form-modal");
  const FIELDS = ["slug", "category", "latitude", "longitude"];
  const TEXTS = ["name", "summary", "origin", "history", "assets", "benefits", "practical"];

  function placeMarker(latitude, longitude) {
    if (!formMap) return;
    if (formMarker) formMarker.setLatLng([latitude, longitude]);
    else formMarker = L.marker([latitude, longitude]).addTo(formMap);
  }

  function openForm(site) {
    form.reset();
    $("#site-id").value = site?.id || "";
    if (site) {
      for (const field of FIELDS) form.elements[field].value = site[field] ?? "";
      for (const field of ["published", "is_test"]) form.elements[field].checked = site[field];
      for (const lang of ["fr", "en"]) for (const field of TEXTS) form.elements[`${field}_${lang}`].value = site.texts[lang]?.[field] ?? "";
    }
    $("#site-form-title").textContent = site ? "Edit Site" : "Add New Site";
    modal.hidden = false;
    $("#site-category").focus();

    if (!window.L) return;
    if (!formMap) {
      formMap = L.map("adminMap");
      tiles(formMap);
      formMap.on("click", ({ latlng }) => {
        const { lat, lng } = latlng.wrap();
        $("#site-latitude").value = lat.toFixed(6);
        $("#site-longitude").value = lng.toFixed(6);
        placeMarker(lat, lng);
      });
    }
    formMap.invalidateSize();
    formMarker?.remove();
    formMarker = null;
    formMap.setView(site ? [site.latitude, site.longitude] : BERTOUA, site ? 12 : 9);
    if (site) placeMarker(site.latitude, site.longitude);
  }
  const closeForm = () => { modal.hidden = true; };

  for (const input of [$("#site-latitude"), $("#site-longitude")]) {
    input.addEventListener("change", () => {
      const [latitude, longitude] = [$("#site-latitude").value, $("#site-longitude").value];
      if (latitude === "" || longitude === "" || !formMap) return;
      placeMarker(Number(latitude), Number(longitude));
      formMap.panTo([Number(latitude), Number(longitude)]);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("#save-site-button");
    const id = $("#site-id").value;
    const body = Object.fromEntries(FIELDS.map((field) => [field, form.elements[field].value]));
    body.is_test = form.elements.is_test.checked;
    const published = form.elements.published.checked;
    button.disabled = true;
    try {
      // A new place stays hidden until its texts are saved too.
      const saved = id ? unwrap(await client.from("places").update({ ...body, published }).eq("id", id).select("id").single())
        : unwrap(await client.from("places").insert({ ...body, published: false }).select("id").single());
      $("#site-id").value = saved.id;
      unwrap(await client.from("place_translations").upsert(["fr", "en"].map((lang) => ({
        place_id: saved.id, lang, ...Object.fromEntries(TEXTS.map((field) => [field, form.elements[`${field}_${lang}`].value.trim()]))
      })), { onConflict: "place_id,lang" }));
      if (!id) unwrap(await client.from("places").update({ published }).eq("id", saved.id));
      closeForm();
      await refresh();
      window.VB.saved();
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });

  $$("[data-open-site-form]").forEach((button) => button.addEventListener("click", () => openForm()));
  $$("[data-close-site-form]").forEach((button) => button.addEventListener("click", closeForm));
  modal.addEventListener("mousedown", (event) => { if (event.target === modal) closeForm(); });

  // ---- Navigation ----
  function show(section) {
    $$(".view-section").forEach((view) => {
      view.hidden = view.dataset.view !== section;
      view.classList.toggle("is-visible", !view.hidden);
    });
    $$(".nav-item").forEach((item) => item.classList.toggle("is-active", item.dataset.section === section));
    [$("#page-title").textContent, $("#page-subtitle").textContent] = SUBTITLES[section];
    toggleMenu(false);
    if (section === "dashboard") sitesMap?.invalidateSize();
  }

  function toggleMenu(open) {
    $("#admin-sidebar").classList.toggle("is-open", open);
    $("#mobile-menu-button").setAttribute("aria-expanded", String(open));
  }

  $$(".nav-item[data-section]").forEach((item) => item.addEventListener("click", () => show(item.dataset.section)));
  $$("[data-go-section]").forEach((item) => item.addEventListener("click", (event) => {
    event.preventDefault();
    show(item.dataset.goSection);
  }));
  $(".sidebar-promo a").addEventListener("click", (event) => { event.preventDefault(); show("dashboard"); });
  $(".notification-button").addEventListener("click", () => show("activity"));
  $("#mobile-menu-button").addEventListener("click", () => toggleMenu(!$("#admin-sidebar").classList.contains("is-open")));

  $("#global-search").addEventListener("input", render);
  $("#site-search").addEventListener("input", renderSites);
  $("#site-category-filter").addEventListener("change", renderSites);
  $(".section-site-search").addEventListener("input", renderSites);
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      $("#global-search").focus();
    }
    if (event.key === "Escape") closeForm();
  });

  $("#logout-button").addEventListener("click", () => window.VB.logout().catch((error) => toast(error.message)));

  // ---- Data ----
  async function refresh() {
    const [lists, places, translations, photos, rates] = await Promise.all([
      window.VB.rpc("admin_lists"), ...["places", "place_translations", "photos", "rates"].map(async (name) => unwrap(await client.from(name).select("*")))
    ]);
    const { partners, users, reviews, bookings, business_bookings: businessBookings } = lists;
    for (const person of [...partners, ...users]) person.avatar = window.VB.media(person.avatar);
    const sites = places.map((place) => {
      const texts = Object.fromEntries(translations.filter((item) => item.place_id === place.id).map((item) => [item.lang, item]));
      const words = texts[window.VB.lang] || texts.fr || texts.en || {};
      const photo = photos.filter((item) => item.place_id === place.id).sort((x, y) => x.sort - y.sort)[0];
      const rate = rates.find((item) => item.place_id === place.id) || rates.find((item) => item.place_id === null);
      return { ...place, texts, price: rate?.base_price ?? null, name: words.name || place.slug, summary: words.summary || "", image: window.VB.media(photo?.url) };
    }).sort((x, y) => x.name.localeCompare(y.name));
    Object.assign(state, { sites, partners, users, reviews });
    const stats = {
      sites: sites.filter((item) => item.published).length, tourists: users.filter((item) => item.role === "tourist").length,
      partners: partners.filter((item) => item.status === "approved").length, pending: partners.filter((item) => item.status === "pending").length
    };
    document.dispatchEvent(new CustomEvent("vb-admin", { detail: { sites, photos, bookings, businessBookings, refresh } }));

    for (const name of ["sites", "tourists", "partners", "pending"]) $(`#stat-${name}`).textContent = stats[name];

    const filter = $("#site-category-filter");
    const selected = filter.value;
    const categories = [...new Set(sites.map((site) => site.category))].sort();
    filter.replaceChildren(new Option("All Categories", ""), ...categories.map((name) => new Option(t(LABELS[name]), name)));
    filter.value = categories.includes(selected) ? selected : "";

    render();
    renderMap();
  }

  if (!window.VB_USER) return; // already leaving for the sign-in page
  const showMe = () => {
    if (!window.VB_USER) return;
    $("#sidebar-admin-name").textContent = window.VB_USER.name;
    $("#sidebar-avatar").replaceChildren(avatar(window.VB_USER));
  };
  document.addEventListener("vb-user", showMe);
  showMe();
  // The other script must be ready to receive the data.
  document.addEventListener("DOMContentLoaded", () => refresh().catch((error) => toast(error.message)));
})();
