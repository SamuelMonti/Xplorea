"use strict";

// Home page: about slideshow, destinations, gallery, comments, FAQ and questions to the assistant.
(() => {
  const { el, lang, rpc, api } = window.VB;
  const { client, unwrap } = window.VB_DB;
  const parts = window.VB_PARTS;
  const $ = (id) => document.getElementById(id);

  // Shows "loading", then the content, or a clear message with a "Try again" button.
  async function fill(box, load) {
    box.replaceChildren(parts.loading());
    try { box.replaceChildren(...await load()); } catch (error) { box.replaceChildren(parts.failed(error, () => fill(box, load))); }
  }

  fill($("home-destinations"), async () => (await rpc("list_places")).filter((item) => item.photos.length).slice(0, 6).map((item) => parts.placeCard(item)));

  fill($("home-gallery"), async () => {
    const photos = unwrap(await client.from("photos").select("*").order("id"));
    const ABOUT = ["entree-de-bertoua", "danse-bertoua", "rochers-dja", "marche-abong-mbang", "buffles-lobeke", "riviere-sangha", "hutte-dja"];
    const chosen = ABOUT.map((name) => photos.find((item) => item.url.includes(name))).filter(Boolean);
    const seven = [...chosen, ...photos.filter((item) => !chosen.includes(item))].slice(0, 7);
    if (seven.length) parts.slideshow($("about-slides"), seven, 5);
    if (!photos.length) return [parts.empty("No photos yet.", "")];
    const SHOWN = 24;
    if (photos.length > SHOWN) {
      const more = el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => {
        $("home-gallery").append(...parts.gallery(photos.slice(SHOWN)));
        more.remove();
      } }, "Show all photos");
      $("gallery-more").replaceChildren(more);
    }
    return parts.gallery(photos.slice(0, SHOWN));
  });

  parts.comments($("home-comments"));

  fill($("home-faq"), async () => unwrap(await client.from("faqs").select("*").eq("published", true).order("sort")).map((item) =>
    el("details", { name: "faq", translate: "no" }, el("summary", {}, item[`question_${lang}`]), el("p", {}, item[`answer_${lang}`]))));

  // The assistant is for people who have an account: the others are first asked to create one.
  function askAssistant(question = "") {
    const next = `tourist.html?chat=open${question ? `&q=${encodeURIComponent(question.trim().slice(0, 300)).replace(/[!'()*~]/g, (letter) => `%${letter.charCodeAt(0).toString(16)}`)}` : ""}`;
    if (window.VB_USER) location.href = next;
    else window.VB.askForAccount(next, "To talk to the assistant, you need an account. It is free and takes one minute.");
  }
  document.querySelectorAll("[data-ask-ai]").forEach((button) => button.addEventListener("click", () => {
    askAssistant(button.hasAttribute("data-question") ? button.textContent.trim() : "");
  }));

  const form = $("ask-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!window.VB_USER) { askAssistant(form.elements.question.value); return; }
    const button = form.querySelector("button");
    const answer = $("ask-answer");
    button.disabled = true;
    answer.hidden = false;
    answer.translate = true;
    answer.textContent = "Please wait...";
    try {
      const result = await api("/api/chat", "POST", { message: form.elements.question.value, lang });
      answer.translate = false;
      answer.textContent = result.answer;
    } catch (error) { answer.textContent = error.message; }
    button.disabled = false;
  });

  // The sections above fill in after the page opens, which moves the part a link points to.
  const target = location.hash.length > 1 && $(location.hash.slice(1));
  if (target) {
    let still = true;
    for (const name of ["wheel", "touchstart", "keydown"]) addEventListener(name, () => { still = false; }, { once: true, passive: true });
    const keep = new ResizeObserver(() => { if (still) target.scrollIntoView({ behavior: "instant" }); });
    keep.observe(document.body);
    setTimeout(() => keep.disconnect(), 4000);
  }
})();
