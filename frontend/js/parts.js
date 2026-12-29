"use strict";

// Pieces used by several public pages: cards, maps, comments, and the loading / empty / error messages.
(() => {
  const { el, t, lang, rpc, media, avatar, toast, saved, money, date } = window.VB;
  const { client, unwrap, text } = window.VB_DB;

  const CATEGORIES = { nature: "Nature", scenic: "Scenic sites", history: "History", culture: "Culture" };
  const TYPES = { Hotel: "Hotels", Restaurant: "Restaurants", Guide: "Tour guides", Artisan: "Artisans", Transport: "Transport", Other: "Other services" };

  const loading = (message = "Loading...") => el("div", { class: "vb-state vb-loading", role: "status" }, message);
  const empty = (title, message) => el("div", { class: "vb-state", role: "status" }, el("strong", {}, title), message);
  function failed(error, retry) {
    return el("div", { class: "vb-state", role: "alert" }, el("strong", {}, "This part could not be loaded."), el("p", {}, error.message),
      retry ? el("button", { class: "vb-button", type: "button", onclick: retry }, "Try again") : null);
  }

  const mapsLink = (item) => `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`;
  const routeLink = (item) => `https://www.google.com/maps/dir/?api=1&destination=${item.latitude},${item.longitude}`;
  const mapFrame = (item, name) => el("iframe", {
    class: "vb-map", loading: "lazy", referrerpolicy: "strict-origin-when-cross-origin", title: `${t("Google map")}: ${name}`,
    src: `https://maps.google.com/maps?q=${item.latitude},${item.longitude}&z=11&hl=${lang}&output=embed`
  });
  const distance = (km) => (km === null || km === undefined ? null : km < 1 ? el("span", {}, "In Bertoua") : el("span", {}, `${km} km from Bertoua`));

  function photo(url, name) {
    return url ? el("img", { src: media(url), alt: "", loading: "lazy" }) : el("span", { class: "vb-nophoto", "aria-hidden": "true" }, [...name][0].toUpperCase());
  }
  function mapButton(item, name, place) {
    if (item.latitude === null || item.longitude === null) return null;
    const button = el("button", { class: "vb-button vb-button-plain", type: "button", "aria-expanded": "false" }, "Google map");
    button.addEventListener("click", () => {
      const open = !place.firstChild;
      place.replaceChildren(...(open ? [mapFrame(item, name)] : []));
      button.setAttribute("aria-expanded", String(open));
    });
    return button;
  }

  function placeCard(item, showMap = false) {
    const words = text(item);
    const map = el("div", {}, showMap ? mapFrame(item, words.name) : null);
    const href = `destination.html?slug=${item.slug}`;
    return el("article", { class: "vb-card" },
      el("a", { class: "vb-card-photo", href, tabindex: "-1", "aria-hidden": "true" }, photo(item.photos[0]?.url, words.name),
        item.is_test ? el("span", { class: "vb-test" }, "TEST") : null,
        item.photos[0] ? el("small", { translate: "no" }, `© ${item.photos[0].author}`) : null),
      el("div", { class: "vb-card-body" },
        el("h3", {}, el("a", { href, translate: "no" }, words.name)),
        el("div", { class: "vb-facts" }, el("span", {}, CATEGORIES[item.category]), distance(item.km),
          item.rating ? el("span", { translate: "no" }, `★ ${item.rating} (${item.comments})`) : null),
        el("p", { translate: "no" }, words.summary),
        showMap && words.origin ? el("p", {}, el("strong", {}, "Origin"), " ", el("span", { translate: "no" }, words.origin)) : null,
        showMap && words.history ? el("p", {}, el("strong", {}, "History"), " ", el("span", { translate: "no" }, words.history)) : null,
        map,
        el("div", { class: "vb-actions" },
          el("a", { class: "vb-button", href }, "Discover"),
          el("a", { class: "vb-button vb-button-hot", href: `reserve.html?slug=${item.slug}`, "data-vb-book": true }, "Book"),
          showMap ? null : mapButton(item, words.name, map))));
  }

  function businessCard(item, showMap = false) {
    const map = el("div", {}, showMap && item.latitude !== null && item.longitude !== null ? mapFrame(item, item.name) : null);
    let digits = String(item.phone || "").replace(/\D/g, "").replace(/^00/, "");
    if (/^[26]\d{8}$/.test(digits)) digits = `237${digits}`;
    const count = () => window.VB_DB.server(`/api/partners/${item.id}/contact`, "POST").catch(() => {});
    return el("article", { class: "vb-card" },
      el("div", { class: "vb-card-photo" }, photo(item.image_url, item.name)),
      el("div", { class: "vb-card-body" },
        el("h3", { translate: "no" }, item.name),
        el("div", { class: "vb-facts" }, el("span", {}, TYPES[item.type]), distance(item.km),
          item.rating ? el("span", { translate: "no" }, `★ ${item.rating} (${item.comments})`) : null),
        item.description ? el("p", { translate: "no" }, item.description) : null,
        item.opening_hours ? el("p", {}, el("strong", {}, "Opening hours"), " ", el("span", { translate: "no" }, item.opening_hours)) : null,
        item.price === null ? null : el("p", {}, el("strong", {}, "Price"), " ", el("span", { translate: "no" }, money(item.price))),
        item.km === null ? el("p", {}, "This business has not shown its position on the map yet.") : null,
        map,
        el("div", { class: "vb-actions" },
          digits ? el("a", { class: "vb-button", href: `https://wa.me/${digits}`, target: "_blank", rel: "noopener", onclick: count }, "WhatsApp") : null,
          digits ? el("a", { class: "vb-button vb-button-plain", href: `tel:+${digits}`, onclick: count }, "Call") : null,
          showMap ? null : mapButton(item, item.name, map))));
  }

  // ---- Photos in a large window ----
  function openPhoto(item) {
    const caption = item[`caption_${lang}`];
    const dialog = el("dialog", { class: "vb-dialog vb-lightbox", "aria-label": caption },
      el("div", { class: "vb-dialog-heading" }, el("h2", { translate: "no" }, caption),
        el("button", { class: "vb-tool", type: "button", "aria-label": "Close", onclick: () => dialog.close() }, "✕")),
      el("img", { src: media(item.url), alt: caption }),
      item.author || item.license ? el("p", { class: "vb-credit" }, el("span", { translate: "no" }, `© ${item.author} · ${item.license} `),
        item.source_url ? el("a", { href: item.source_url, target: "_blank", rel: "noopener" }, "Original photo") : null) : null);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  }
  const gallery = (photos) => photos.map((item) => el("button", { type: "button", onclick: () => openPhoto(item) },
    el("img", { src: media(item.url), alt: "", loading: "lazy" }), el("span", { translate: "no" }, item[`caption_${lang}`])));

  // ---- Comments: read, write, like, share ----
  function commentCard(item, reload) {
    const place = item[`place_${lang}`] || item.place_fr || item.business_name;
    const like = el("button", { class: "vb-mini", type: "button", "aria-pressed": String(item.liked), "aria-label": "Like" });
    const drawLike = () => {
      like.setAttribute("aria-pressed", String(item.liked));
      like.replaceChildren(el("span", { "aria-hidden": "true" }, item.liked ? "♥" : "♡"), String(item.likes));
    };
    drawLike();
    like.addEventListener("click", async () => {
      if (!window.VB_USER) { toast("Sign in to like a comment.", "error"); return; }
      like.disabled = true;
      try { Object.assign(item, await rpc("toggle_like", { p_comment: item.id })); drawLike(); } catch (error) { toast(error.message, "error"); }
      like.disabled = false;
    });
    async function share() {
      const url = new URL(`visit.html?comment=${item.id}#comments`, location.href).href;
      const message = `${item.body || place || "Xplorea"} – ${item.author}`;
      if (navigator.share) {
        try { await navigator.share({ title: "Xplorea", text: message, url }); } catch { /* closed by the person */ }
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`, "_blank", "noopener");
    }
    return el("li", { class: `vb-comment${String(item.id) === new URLSearchParams(location.search).get("comment") ? " is-wanted" : ""}` },
      el("header", {}, avatar({ name: item.author, avatar: media(item.avatar) }),
        el("div", {}, el("strong", { translate: "no" }, item.author), item.role === "partner" ? " " : null, item.role === "partner" ? el("span", { class: "vb-tag" }, "Partner") : null,
          el("small", { translate: "no" }, [place, date(item.created_at, { dateStyle: "medium" })].filter(Boolean).join(" · ")))),
      item.rating ? el("span", { class: "stars", role: "img", "aria-label": `${item.rating} out of 5 stars` }, "★".repeat(item.rating) + "☆".repeat(5 - item.rating)) : null,
      item.body ? el("p", { translate: "no" }, item.body) : null,
      el("footer", {}, like, el("button", { class: "vb-mini", type: "button", onclick: share }, "Share"),
        item.mine ? el("button", { class: "vb-mini", type: "button", onclick: async () => {
          if (!confirm(t("Delete this comment?"))) return;
          try { unwrap(await client.from("comments").delete().eq("id", item.id)); reload(); } catch (error) { toast(error.message, "error"); }
        } }, "Delete") : null));
  }

  function comments(box, placeId = null) {
    const list = el("ul", { class: "vb-comments" });
    const status = el("p", { class: "vb-status", role: "status" });
    const reload = async () => {
      try {
        const found = await rpc("list_comments", placeId ? { p_place: placeId } : {});
        const wanted = new URLSearchParams(location.search).get("comment");
        found.sort((a, b) => (String(b.id) === wanted) - (String(a.id) === wanted));
        list.replaceChildren(...found.slice(0, 12).map((item) => commentCard(item, reload)));
        if (!found.length) list.replaceChildren(el("li", { class: "vb-state" }, "No comments yet. Be the first!"));
      } catch (error) {
        list.replaceChildren(el("li", {}, failed(error, reload)));
      }
    };
    const stars = el("fieldset", { class: "vb-stars" }, ...[5, 4, 3, 2, 1].flatMap((value) => [
      el("input", { type: "radio", name: "rating", id: `vb-star-${value}`, value }),
      el("label", { for: `vb-star-${value}`, title: `${value} out of 5 stars`, "aria-label": `${value} out of 5 stars` }, "★")
    ]));
    const form = el("form", { class: "vb-form" }, el("strong", {}, "Share your opinion"), stars,
      el("label", { for: "vb-comment-text" }, "Your comment"), el("textarea", { id: "vb-comment-text", name: "body", rows: "4", maxlength: "1000", required: !placeId }),
      el("div", {}, el("button", { class: "vb-button", type: "submit" }, "Publish")), status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      const rating = Number(new FormData(form).get("rating")) || null;
      if (placeId && !rating) { status.textContent = "Please choose a number of stars."; return; }
      button.disabled = true;
      try {
        await rpc("save_comment", { p_body: form.elements.body.value, p_rating: rating, ...(placeId ? { p_place: placeId } : {}) });
        form.reset();
        status.textContent = "";
        saved();
        await reload();
      } catch (error) { status.textContent = error.message; }
      button.disabled = false;
    });
    // The welcome page is closed to signed-in people: they write their comment in "My bookings".
    const back = placeId ? location.pathname.split("/").pop() + location.search : "my-bookings.html?comment=new";
    const guest = el("p", {}, el("a", { class: "vb-button", href: `login.html?next=${encodeURIComponent(back)}` }, "Sign in to write a comment"));
    const draw = () => box.replaceChildren(list, window.VB_USER ? form : guest);
    draw();
    list.append(el("li", {}, loading()));
    document.addEventListener("vb-user", draw);
    window.VB_DB.ready.then(reload);
  }

  // A picture that changes every few seconds, with a pause button.
  function slideshow(box, items, seconds) {
    const images = items.map((item) => el("img", { src: media(item.url), alt: "", loading: "lazy" }));
    const caption = el("p", { translate: "no" });
    const pause = el("button", { type: "button" });
    let current = 0;
    let timer = null;
    const show = (index) => {
      current = index;
      images.forEach((image, position) => image.classList.toggle("is-active", position === index));
      caption.textContent = `${items[index][`caption_${lang}`]} · © ${items[index].author}`;
    };
    const run = (on) => {
      clearInterval(timer);
      timer = on ? setInterval(() => show((current + 1) % items.length), seconds * 1000) : null;
      pause.textContent = on ? "❚❚" : "►";
      pause.setAttribute("aria-label", on ? "Pause the slideshow" : "Play the slideshow");
    };
    pause.addEventListener("click", () => run(!timer));
    box.replaceChildren(...images, caption, pause);
    show(0);
    run(true);
  }

  const plain = (value) => String(value || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

  window.VB_PARTS = {
    CATEGORIES, TYPES, loading, empty, failed, mapsLink, routeLink, mapFrame, distance, photo, placeCard, businessCard, gallery, openPhoto, comments, slideshow, plain
  };
})();
