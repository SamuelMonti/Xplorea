"use strict";

// The signed-in person's bookings, waiting lists and notifications.
(() => {
  const { el, t, lang, rpc, date, money, toast, saved } = window.VB;
  const { client, unwrap, server } = window.VB_DB;
  const parts = window.VB_PARTS;
  const $ = (id) => document.getElementById(id);
  const GROUPS = { family: "Family", friends: "Friends", couple: "Couple", solo: "Alone" };
  const PAYMENTS = { unpaid: "To pay", paid: "Paid", refund_due: "Refund in progress", refunded: "Refunded" };
  const name = (item) => item[`place_${lang}`] || item.place_fr || item.slug;
  const size = (number) => (number === 1 ? "1 person" : `${number} people`);

  function action(label, style, run) {
    const button = el("button", { class: `vb-button ${style}`, type: "button" }, label);
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        if (await run() !== false) { server("/api/emails", "POST").catch(() => {}); await load(); }
      } catch (error) { toast(error.message, "error"); await load(); }
      button.disabled = false;
    });
    return button;
  }

  function bookingRow(item) {
    const past = new Date(item.starts_at) < new Date();
    const cancelled = item.status === "cancelled";
    return el("article", { class: "vb-row" },
      el("div", {}, el("h3", { translate: "no" }, name(item)), el("p", { translate: "no" }, date(item.starts_at)),
        el("p", {}, el("span", {}, size(item.people)), " · ", el("span", {}, GROUPS[item.group_type]), " · ", el("span", {}, item.mode === "private" ? "Private visit" : "Shared visit"), " · ", el("span", { translate: "no" }, money(item.total_price))),
        item.guide && !cancelled ? el("p", {}, el("span", {}, "Your guide:"), " ", el("span", { translate: "no" }, [item.guide, item.guide_phone].filter(Boolean).join(" · "))) : null,
        el("p", {}, el("span", { class: "vb-tag" }, cancelled ? "Cancelled" : past ? "Finished" : "Booked"), " ",
          cancelled && item.payment_status === "unpaid" ? null : el("span", { class: "vb-tag" }, PAYMENTS[item.payment_status])),
        !cancelled && !past && item.payment_status === "unpaid" ? el("p", {}, "Mobile Money payment will open soon. Nothing to pay on this website for now.") : null,
        !cancelled && !past && !item.can_cancel ? el("p", {}, "This visit starts in less than 5 hours: it can no longer be cancelled.") : null),
      item.can_cancel ? el("div", { class: "vb-actions" }, action("Cancel my booking", "vb-button-plain", async () => {
        if (!confirm(t("Cancel this booking?"))) return false;
        const { refund } = await rpc("cancel_booking", { p_id: item.id });
        toast(refund ? "Booking cancelled. You will be refunded." : "Booking cancelled.");
      })) : null);
  }

  function waitRow(item) {
    const offered = item.status === "offered";
    return el("article", { class: `vb-row${offered ? " vb-row-offer" : ""}` },
      el("div", {}, el("h3", { translate: "no" }, name(item)), el("p", { translate: "no" }, `${date(item.starts_at)} · ${money(item.total_price)}`), el("p", {}, size(item.people)),
        offered ? el("p", {}, el("strong", {}, "A place is free! It is kept for you until"), " ", el("strong", { translate: "no" }, date(item.offer_expires_at, { timeStyle: "short" })))
          : el("p", {}, "Waiting for a free place.")),
      el("div", { class: "vb-actions" },
        offered ? action("Accept the place", "vb-button-hot", async () => { await rpc("accept_offer", { p_id: item.id }); saved(); }) : null,
        action(offered ? "Decline" : "Leave the list", "vb-button-plain", () => rpc("leave_waitlist", { p_id: item.id }))));
  }

  const day = (value) => date(`${value}T12:00:00+01:00`, { dateStyle: "full" });
  const ANSWERS = { pending: "Waiting for the partner", confirmed: "Confirmed", declined: "Declined by the partner", cancelled: "Cancelled" };
  const businessRow = (item) => el("article", { class: "vb-row" },
    el("div", {}, el("h3", { translate: "no" }, item.name), el("p", { translate: "no" }, day(item.visit_date)), el("p", {}, size(item.people)),
      item.note ? el("p", { translate: "no" }, item.note) : null, item.phone ? el("p", { translate: "no" }, item.phone) : null,
      el("p", {}, el("span", { class: "vb-tag" }, ANSWERS[item.status]))),
    item.open && ["pending", "confirmed"].includes(item.status) ? el("div", { class: "vb-actions" }, action("Cancel my booking", "vb-button-plain", async () => {
      if (!confirm(t("Cancel this booking?"))) return false;
      await rpc("cancel_request", { p_id: item.id });
      toast("Booking cancelled.");
    })) : null);

  const NOTES = { business_confirmed: "The partner confirmed your booking", business_declined: "The partner declined your booking", booking_confirmed: "Your visit is booked", booking_cancelled: "Your booking is cancelled", visit_cancelled: "This visit was cancelled by the team", place_free: "A place is free: accept it above" };

  async function load() {
    try {
      const [{ bookings, waitlist, businesses }, notes] = await Promise.all([rpc("my_bookings"),
        client.from("notifications").select("id,kind,data,read_at,created_at").order("id", { ascending: false }).limit(10).then(unwrap)]);
      $("waiting-part").hidden = !waitlist.length;
      $("waiting").replaceChildren(...waitlist.map(waitRow));
      $("bookings").replaceChildren(...(bookings.length ? bookings.map(bookingRow)
        : [parts.empty("No bookings yet", el("p", {}, el("a", { class: "vb-button", href: "destinations.html" }, "Choose a destination")))]));
      $("business-part").hidden = !businesses.length;
      $("business").replaceChildren(...businesses.map(businessRow));
      $("notes-part").hidden = !notes.length;
      $("notes").replaceChildren(...notes.map((note) => el("article", { class: "vb-row" }, el("div", {},
        el("strong", {}, NOTES[note.kind] || note.kind), note.read_at ? null : " ", note.read_at ? null : el("span", { class: "vb-tag" }, "New"),
        el("p", { translate: "no" }, `${note.data[`place_${lang}`] || note.data.place_fr} · ${note.data.visit_date ? day(note.data.visit_date) : date(note.data.starts_at)}`)))));
      if (notes.some((note) => !note.read_at)) await client.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    } catch (error) { $("bookings").replaceChildren(parts.failed(error, load)); }
  }

  (async () => {
    $("bookings").replaceChildren(parts.loading());
    const user = await window.VB_DB.ready;
    if (!user) { location.replace(`login.html?next=${encodeURIComponent(`my-bookings.html${location.search}`)}`); return; }
    parts.comments($("site-comments"));
    await load();
    if (new URLSearchParams(location.search).has("comment")) $("comments").scrollIntoView();
    setInterval(() => { if (!document.hidden && !document.querySelector("button:disabled")) load(); }, 30000);
  })();
})();
