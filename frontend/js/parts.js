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

  // ---- Comments: read, write, thumbs up and down, answer, share ----
  // Invented people, shown until five real comments exist. The "Example" label must stay: these are not real opinions.
  const EXAMPLES = [
    ["aicha", "Aïcha M.", 5, "J’ai préparé mon week-end à Bertoua en quelques minutes. La carte et les distances sont très pratiques.", "I planned my weekend in Bertoua in a few minutes. The map and the distances are very handy."],
    ["jean", "Jean-Paul N.", 5, "Site clair et facile à utiliser, même sur mon téléphone. J’ai trouvé un guide rapidement.", "Clear and easy to use, even on my phone. I found a guide quickly."],
    ["clarisse", "Clarisse E.", 4, "J’aime beaucoup les photos et l’histoire de chaque lieu. Cela donne envie de voyager dans l’Est.", "I love the photos and the story of each place. It makes me want to travel in the East."],
    ["ibrahim", "Ibrahim S.", 5, "La réservation est simple et on voit tout de suite les places qui restent. Bravo !", "Booking is simple and you see at once how many places are left. Well done!"],
    ["sandrine", "Sandrine T.", 4, "Une belle façon de découvrir notre région. J’attends encore plus de restaurants !", "A lovely way to discover our region. I am waiting for even more restaurants!"]
  ].map(([picture, author, rating, fr, en]) => ({ example: true, author, rating, body: lang === "fr" ? fr : en, picture: `images/examples/${picture}.svg` }));

  const starsOf = (rating) => el("span", { class: "stars", role: "img", "aria-label": `${rating} out of 5 stars` }, "★".repeat(rating) + "☆".repeat(5 - rating));
  // Everybody sees who is speaking: a user, a guide, a partner or the administrator.
  const KINDS = { tourist: "User", guide: "Guide", partner: "Partner", admin: "Administrator" };
  const personOf = (item, line) => [avatar({ name: item.author, avatar: item.picture || media(item.avatar) }),
    el("div", {}, el("strong", { translate: "no" }, item.author), " ",
      item.example ? el("span", { class: "vb-tag" }, "Example") : KINDS[item.role] ? el("span", { class: `vb-tag vb-kind-${item.role}` }, KINDS[item.role]) : null,
      line ? el("small", { translate: "no" }, line) : null)];
  const day = (item) => date(item.created_at, { dateStyle: "medium" });

  function thumbIcon() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", "M7 10v11H3V10zM7 10l5-8c2 0 3 1 3 3l-1 4h6c1 0 2 1 2 2l-2 8c0 1-1 2-2 2H7");
    svg.append(path);
    return svg;
  }

  // Only people with an account can react. The others go to the sign-up form.
  function needAccount(page = "comments.html?comment=new") {
    if (window.VB_USER) return false;
    location.href = `signup.html?next=${encodeURIComponent(page)}`;
    return true;
  }

  async function shareComment(item, place) {
    const url = new URL(`visit.html?comment=${item.id}#comments`, location.href).href;
    const message = `${item.body || place || "Xplorea"} – ${item.author}`;
    if (navigator.share) {
      try { await navigator.share({ title: "Xplorea", text: message, url }); } catch { /* closed by the person */ }
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${message}\n${url}`)}`, "_blank", "noopener");
  }

  async function deleteComment(id, after) {
    if (!confirm(t("Delete this comment?"))) return;
    try { unwrap(await client.from("comments").delete().eq("id", id)); after(); } catch (error) { toast(error.message, "error"); }
  }

  // One comment. "copy" is the second, hidden half of the moving line: same card, but skipped by the keyboard and screen readers.
  function commentCard(item, { reload, open, copy = false }) {
    const place = item[`place_${lang}`] || item.place_fr || item.business_name;
    const off = copy ? { tabindex: "-1" } : {};
    const wanted = !item.example && String(item.id) === new URLSearchParams(location.search).get("comment");
    const card = el("li", { class: `vb-comment${wanted ? " is-wanted" : ""}`, "aria-hidden": copy ? "true" : null, "data-copy": copy },
      el("header", {}, ...personOf(item, item.example ? null : [place, day(item)].filter(Boolean).join(" · "))),
      item.rating ? starsOf(item.rating) : null,
      item.body ? el("p", { translate: "no" }, item.body) : null);
    if (item.example) return card;

    const thumbs = [[1, "likes", "Thumb up"], [-1, "dislikes", "Thumb down"]].map(([value, field, label]) => {
      const count = el("b", { translate: "no" });
      const button = el("button", { class: "vb-mini", type: "button", "data-thumb": value, "aria-label": label, title: label, ...off }, thumbIcon(), count);
      const draw = () => { count.textContent = item[field]; button.setAttribute("aria-pressed", String(item.my_thumb === value)); };
      button.addEventListener("click", async () => {
        if (needAccount(`comments.html?comment=${item.id}`)) return;
        button.disabled = true;
        try {
          Object.assign(item, await rpc("set_thumb", { p_comment: item.id, p_value: value }));
          item.draws.forEach((again) => again());
        } catch (error) { toast(error.message, "error"); }
        button.disabled = false;
      });
      (item.draws ??= []).push(draw);
      draw();
      return button;
    });
    card.append(el("footer", {}, ...thumbs,
      open ? el("button", { class: "vb-mini", type: "button", onclick: () => open(item), ...off }, el("span", {}, "Answer"), item.replies.length ? el("b", { translate: "no" }, item.replies.length) : null) : null,
      el("button", { class: "vb-mini", type: "button", onclick: () => shareComment(item, place), ...off }, "Share"),
      item.mine ? el("button", { class: "vb-mini", type: "button", onclick: () => deleteComment(item.id, reload), ...off }, "Delete") : null));
    return card;
  }

  // The whole comment with its answers, in a window.
  function openTalk(item, reload) {
    const body = el("div", { class: "vb-talk" });
    const status = el("p", { class: "vb-status", role: "status" });
    const dialog = el("dialog", { class: "vb-dialog", "aria-labelledby": "vb-talk-title" },
      el("div", { class: "vb-dialog-heading" }, el("h2", { id: "vb-talk-title" }, "Answers"),
        el("button", { class: "vb-tool", type: "button", "aria-label": "Close", onclick: () => dialog.close() }, "✕")), body);
    const again = async () => {
      const [fresh] = await rpc("list_comments", { p_id: item.id });
      if (fresh) { item = fresh; draw(); } else dialog.close();
      reload();
    };
    function draw() {
      const text = el("textarea", { id: "vb-answer", rows: "3", maxlength: "1000", required: true });
      const form = el("form", {}, el("label", { for: "vb-answer" }, "Your answer"), text, el("button", { class: "vb-button", type: "submit" }, "Send my answer"), status);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = form.querySelector("button");
        button.disabled = true;
        status.textContent = "Please wait...";
        try {
          await rpc("reply_comment", { p_comment: item.id, p_body: text.value });
          status.textContent = "";
          await again();
        } catch (error) { status.textContent = error.message; button.disabled = false; }
      });
      body.replaceChildren(commentCard(item, { reload: again }),
        item.replies.length ? el("ul", { class: "vb-replies" }, ...item.replies.map((reply) => el("li", {},
          el("header", {}, ...personOf(reply, day(reply))), el("p", { translate: "no" }, reply.body),
          reply.mine ? el("button", { class: "vb-mini", type: "button", onclick: () => deleteComment(reply.id, again) }, "Delete") : null)))
          : el("p", {}, "No answer yet."),
        window.VB_USER ? form : el("p", {}, el("a", { class: "vb-button", href: `signup.html?next=${encodeURIComponent(`comments.html?comment=${item.id}`)}` }, "Create my account to answer")));
    }
    draw();
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  }

  function comments(box, placeId = null) {
    const list = el("div", {}, loading());
    const summary = el("div", { class: "vb-rating" });
    const status = el("p", { class: "vb-status", role: "status" });
    const query = new URLSearchParams(location.search).get("comment");
    let paused = false;
    let first = true;

    const reload = async () => {
      let found;
      try {
        found = await rpc("list_comments", placeId ? { p_place: placeId } : {});
      } catch (error) { list.replaceChildren(failed(error, reload)); return; }
      const open = (item) => openTalk(item, reload);
      found.sort((a, b) => (String(b.id) === query) - (String(a.id) === query));
      const rated = found.filter((item) => item.rating);
      const shown = found.slice(0, 20);
      if (!placeId) shown.push(...EXAMPLES.slice(0, Math.max(0, 5 - shown.length)));

      const average = rated.reduce((sum, item) => sum + item.rating, 0) / (rated.length || 1);
      summary.replaceChildren(...(rated.length ? [starsOf(Math.round(average)), el("strong", { translate: "no" }, `${average.toFixed(1)} / 5`),
        el("span", {}, rated.length === 1 ? "1 review" : `${rated.length} reviews`)] : []));

      if (shown.length < 4) {
        list.replaceChildren(shown.length ? el("ul", { class: "vb-comments" }, ...shown.map((item) => commentCard(item, { reload, open })))
          : el("div", { class: "vb-state" }, "No comments yet. Be the first!"));
      } else {
        // The line is written twice, so it can start again without a jump.
        const track = el("ul", { class: "vb-marquee-track" }, ...[false, true].flatMap((copy) => shown.map((item) => commentCard(item, { reload, open, copy }))));
        const line = el("div", { class: "vb-marquee" }, track);
        line.style.setProperty("--vb-marquee-time", `${shown.length * 9}s`);
        const pause = el("button", { class: "vb-mini", type: "button" });
        const draw = () => {
          line.classList.toggle("is-paused", paused);
          pause.textContent = paused ? "►" : "❚❚";
          pause.setAttribute("aria-label", paused ? "Move the comments" : "Stop the comments");
        };
        pause.addEventListener("click", () => { paused = !paused; draw(); });
        draw();
        summary.append(pause);
        list.replaceChildren(line);
      }
      const wanted = first && found.find((item) => String(item.id) === query);
      first = false;
      if (wanted) open(wanted);
    };

    const stars = el("fieldset", { class: "vb-stars" }, el("legend", { class: "visually-hidden" }, "Your mark out of 5"), ...[5, 4, 3, 2, 1].flatMap((value) => [
      el("input", { type: "radio", name: "rating", id: `vb-star-${value}`, value }),
      el("label", { for: `vb-star-${value}`, title: `${value} out of 5 stars`, "aria-label": `${value} out of 5 stars` }, "★")
    ]));
    const form = el("form", { class: "vb-form" }, el("strong", {}, placeId ? "Share your opinion" : "Give your opinion about Xplorea"), stars,
      el("label", { for: "vb-comment-text" }, "Your comment"), el("textarea", { id: "vb-comment-text", name: "body", rows: "4", maxlength: "1000", required: !placeId }),
      el("div", {}, el("button", { class: "vb-button", type: "submit" }, "Publish")), status);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      const rating = Number(new FormData(form).get("rating")) || null;
      if (!rating) { status.textContent = "Please choose a number of stars."; return; }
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
    const guest = el("div", { class: "vb-invite" }, el("strong", {}, "Have you tried Xplorea?"), el("p", {}, "Create your account to give your opinion, react to the comments and answer them."),
      el("a", { class: "vb-button", href: `signup.html?next=${encodeURIComponent(placeId ? location.pathname.split("/").pop() + location.search : "comments.html?comment=new")}` }, "Give my opinion"));
    const draw = () => box.replaceChildren(summary, list, window.VB_USER ? form : guest);
    draw();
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
