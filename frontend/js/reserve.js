"use strict";

// Booking form. Places left and prices come from the database and refresh by themselves;
// the database decides again when the form is sent, so a visit can never go over 7 people.
(() => {
  const { el, t, rpc, date, money, popup } = window.VB;
  const parts = window.VB_PARTS;
  const $ = (id) => document.getElementById(id);
  const form = $("booking");
  const query = new URLSearchParams(location.search);
  let places = [];
  let slots = [];
  let asked = 0;

  const value = (name) => new FormData(form).get(name);
  const place = () => places.find((item) => String(item.id) === form.elements.place.value);
  const slot = () => slots.find((item) => String(item.id) === value("slot"));
  const people = () => Number(form.elements.people.value);
  const hours = () => Number(form.elements.hours.value);

  // Is there room for this group, at this time?
  const fits = (item) => item && people() <= item.left && (value("mode") !== "private" || item.private_ok);

  function drawSlots() {
    const chosen = value("slot");
    const had = document.activeElement?.name === "slot";
    $("slots").replaceChildren(...slots.map((item) => el("div", { class: "vb-choice" },
      el("input", { type: "radio", name: "slot", id: `slot-${item.id}`, value: item.id, required: true, checked: String(item.id) === chosen }),
      el("label", { for: `slot-${item.id}` }, el("strong", { translate: "no" }, date(item.starts_at, { dateStyle: "medium", timeStyle: "short" })),
        item.left ? el("span", {}, item.left === 1 ? "1 place left" : `${item.left} places left`) : el("span", { class: "vb-full" }, "Full: waiting list")))));
    if (had) form.querySelector(`#slot-${chosen}`)?.focus();
    if (!slots.length) $("slots").replaceChildren(parts.empty("No visit planned yet", "Choose another place or come back soon."));
  }

  async function drawSummary() {
    const now = ++asked;
    const item = slot();
    const waiting = Boolean(item) && !fits(item);
    $("full-note").hidden = !waiting;
    $("send").textContent = waiting ? "Join the waiting list" : "Confirm my booking";
    $("send").disabled = !item;
    $("sum-when").textContent = item ? date(item.starts_at) : "—";
    $("sum-hours").textContent = hours() === 1 ? "1 hour" : `${hours()} hours`;
    $("sum-guide").textContent = item?.guide || "—";
    if (!place()) return;
    try {
      const total = await rpc("quote", { p_place: place().id, p_people: people(), p_mode: value("mode") });
      if (now !== asked) return;
      $("sum-total").textContent = total === null ? "—" : money(total);
      $("sum-each").textContent = total === null ? "" : `${money(Math.round(total / people()))} ${t("per person")}`;
    } catch (error) { if (now === asked) $("sum-total").textContent = "—"; }
  }

  async function loadSlots() {
    if (!place()) return;
    const wanted = place().id;
    try {
      const found = await rpc("list_slots", { p_place: wanted });
      if (place()?.id !== wanted) return;
      slots = found;
      drawSlots();
      drawSummary();
    } catch (error) { if (!slots.length) $("slots").replaceChildren(parts.failed(error, loadSlots)); }
  }

  // The group decides the number of people: a couple is 2, and nobody else can be more than 7.
  function matchGroup(changed) {
    const group = value("group");
    if (changed === "people") {
      if (group === "couple" && people() !== 2) form.elements.group.value = "friends";
      if (people() === 1) form.elements.group.value = "solo";
      else if (group === "solo") form.elements.group.value = "friends";
    } else if (group === "couple") form.elements.people.value = "2";
    else if (group === "solo") form.elements.people.value = "1";
    else if (people() === 1) form.elements.people.value = "2";
  }

  form.addEventListener("change", (event) => {
    if (event.target.name === "place") {
      slots = [];
      $("slots").replaceChildren(parts.loading());
      history.replaceState(null, "", `?slug=${place().slug}`);
      loadSlots();
    }
    if (event.target.name === "people" || event.target.name === "group") matchGroup(event.target.name);
    drawSummary();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!slot()) return;
    const waiting = !fits(slot());
    const status = $("status");
    $("send").disabled = true;
    status.textContent = "Please wait...";
    try {
      const made = await rpc(waiting ? "join_waitlist" : "create_booking", {
        p_slot: slot().id, p_people: people(), p_group: value("group"), p_mode: value("mode"), p_phone: form.elements.phone.value.trim(), p_hours: hours()
      });
      // The confirmation is only shown once the booking has been read back from the database.
      const stored = await rpc("my_bookings").then(({ bookings, waitlist }) => (waiting ? waitlist.some((item) => item.id === made)
        : bookings.some((item) => item.id === made.id && item.status === "confirmed")), () => false);
      if (!waiting) window.VB_DB.server("/api/emails", "POST").catch(() => {});
      status.textContent = "";
      if (stored) popup(waiting ? "You are on the waiting list" : "Your booking is confirmed!", waiting ? "We will tell you if a place becomes free." : "It has been saved. See you soon in the East!");
      form.replaceChildren(el("div", { class: "vb-state" }, el("strong", {}, waiting ? "You are on the waiting list" : "Your visit is booked!"),
        el("p", {}, waiting ? "If a place becomes free, you will get a notification on this website. You will have 2 hours to accept it."
          : "You will find it in My bookings. Payment will be made later: we will tell you how."),
        el("a", { class: "vb-button", href: "my-bookings.html" }, "See my bookings")));
      form.scrollIntoView({ block: "center" });
      clearInterval(timer);
    } catch (error) {
      status.textContent = error.message;
      await loadSlots();
      $("send").disabled = !slot();
    }
  });

  let timer;
  async function start() {
    const user = window.VB_USER || await window.VB_DB.ready;
    if (!user) {
      const dialog = window.VB.askForAccount(`reserve.html${location.search}`);
      dialog.addEventListener("close", () => { location.href = "destinations.html"; });
      return;
    }
    if (user.phone) form.elements.phone.value = user.phone;
    try {
      places = await rpc("list_places");
    } catch (error) { $("slots").replaceChildren(parts.failed(error, start)); return; }
    form.elements.place.replaceChildren(...places.map((item) => new Option(window.VB_DB.text(item).name, item.id, false, item.slug === query.get("slug"))));
    if (!places.length) { $("slots").replaceChildren(parts.empty("Nothing here yet", "No place of this kind has been published yet.")); return; }
    await loadSlots();
    timer = setInterval(() => { if (!document.hidden) loadSlots(); }, 10000);
  }
  start();
})();
