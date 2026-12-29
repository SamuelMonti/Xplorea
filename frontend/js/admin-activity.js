"use strict";

// Admin: alerts. The database writes a line in "admin_alerts" for every change, on the website or in Supabase.
// This page looks for new lines every few seconds, shows them and reloads the dashboard.
(() => {
  const { el, t, date, toast } = window.VB;
  const { client, unwrap } = window.VB_DB;
  const EVERY = 8000;
  const SHOWN = 100;
  const NAMES = {
    profiles: ["New account", "Account changed", "Account deleted", "♟"], businesses: ["New partner business", "Partner business changed", "Partner business deleted", "♧"],
    bookings: ["New booking", "Booking changed", "Booking deleted", "▤"], business_bookings: ["New request to a partner", "Request to a partner changed", "Request to a partner deleted", "▤"],
    waitlist: ["New person on the waiting list", "Waiting list changed", "Waiting list: line deleted", "◷"], comments: ["New comment", "Comment changed", "Comment deleted", "★"],
    guides: ["New guide", "Guide changed", "Guide deleted", "☺"], places: ["New place", "Place changed", "Place deleted", "◈"],
    place_translations: ["New text for a place", "Text of a place changed", "Text of a place deleted", "◈"], photos: ["New photo", "Photo changed", "Photo deleted", "▣"],
    faqs: ["New FAQ question", "FAQ question changed", "FAQ question deleted", "?"], rates: ["New price", "Price changed", "Price deleted", "₣"], slots: ["New visit", "Visit changed", "Visit deleted", "◷"]
  };
  const ACTIONS = ["insert", "update", "delete"];
  const COLUMNS = {
    full_name: "Name", business_name: "Name", name: "Name", phone: "Phone", avatar: "Picture", image_url: "Picture", url: "Picture", status: "Status", payment_status: "Payment", role: "Role",
    active: "Active", published: "Visible on the website", price: "Price", base_price: "Price", capacity: "Places", rating: "Rating", body: "Comment", description: "Description",
    question_fr: "Question", question_en: "Question", answer_fr: "Answer", answer_en: "Answer", caption_fr: "Caption", caption_en: "Caption", summary: "Description", history: "Description",
    benefits: "Description", practical: "Description", assets: "Description", languages: "Languages", business_id: "Business", people: "People", total_price: "Price", visit_date: "Date", category: "Category",
    sort: "Order", is_test: "Test", mode: "Transport", slug: "Web address", author: "Author", license: "Licence", source_url: "Source", user_id: "Account", place_id: "Place", slot_id: "Visit", primary: "Main photo",
    latitude: "Position", longitude: "Position", opening_hours: "Opening hours", starts_at: "Date", guide_id: "Guide", type: "Type", note: "Note"
  };
  const VALUES = {
    pending: "Pending", approved: "Approved", rejected: "Rejected", confirmed: "Confirmed", cancelled: "Cancelled", declined: "Declined", unpaid: "To pay", paid: "Paid", refund_due: "To refund",
    refunded: "Refunded", tourist: "Visitor", partner: "Partner", admin: "Administrator", open: "Open", closed: "Closed", waiting: "Waiting", offered: "Offered", accepted: "Accepted", expired: "Expired", true: "Yes", false: "No"
  };
  const list = document.getElementById("alert-list");
  const section = document.getElementById("activity-section");
  const title = document.title;
  let refresh = null;
  let known = null;   // the lines already seen by this page
  let busy = false;

  const what = (item) => NAMES[item.table_name]?.[ACTIONS.indexOf(item.action)] || item.table_name;
  const value = (one) => t(VALUES[one] || String(one ?? "—"));
  const changes = (item) => [...new Set(Object.entries(item.changes || {}).map(([column, pair]) => t(COLUMNS[column] || column) + (Array.isArray(pair) ? `: ${value(pair[0])} → ${value(pair[1])}` : "")))].join(", ");
  const who = (item) => (item.source === "signup" ? t("Sign-up on the website") : item.source === "server" ? t("Automatic, by the website") : item.source === "database" ? t("Directly in Supabase") : `${t("On the website, by")} ${item.actor || "—"}`);

  function draw(rows) {
    list.replaceChildren(...rows.map((item) => el("li", { class: `alert-line alert-${item.action}${item.seen_at ? "" : " is-new"}` },
      el("span", { class: "alert-icon", "aria-hidden": "true" }, NAMES[item.table_name]?.[3] || "•"),
      el("div", {}, el("strong", {}, what(item)), item.label ? el("span", { translate: "no" }, item.label) : null,
        item.action === "update" ? el("small", { translate: "no" }, changes(item)) : null,
        el("small", { translate: "no" }, `${who(item)} · ${date(item.created_at, { dateStyle: "medium", timeStyle: "short" })}`)),
      item.seen_at ? null : el("em", {}, "New"))));
    if (!rows.length) list.replaceChildren(el("li", {}, "Nothing has happened yet."));
  }

  function count(rows) {
    const number = rows.filter((item) => !item.seen_at).length;
    for (const badge of document.querySelectorAll("[data-alert-count]")) {
      badge.textContent = number >= SHOWN ? `${SHOWN}+` : String(number);
      badge.hidden = !number;
    }
    document.title = number ? `(${number}) ${title}` : title;
  }

  async function look() {
    if (busy || !window.VB_USER) return;
    busy = true;
    try {
      let rows = unwrap(await client.from("admin_alerts").select("*").order("id", { ascending: false }).limit(SHOWN));
      // The administrator already knows what they did themselves on this website.
      const mine = rows.filter((item) => !item.seen_at && item.actor_id === window.VB_USER.id);
      const now = new Date().toISOString();
      const reading = !section.hidden && !document.hidden;
      const fresh = known ? rows.filter((item) => !known.has(item.id) && (!known.size || item.id > Math.min(...known))) : [];
      const toMark = reading ? rows.filter((item) => !item.seen_at) : mine;
      if (toMark.length) unwrap(await client.from("admin_alerts").update({ seen_at: now }).in("id", toMark.map((item) => item.id)).select("id"));
      const isMine = new Set(mine.map((item) => item.id));
      if (!known || fresh.length || toMark.length) draw(rows.map((item) => (isMine.has(item.id) ? { ...item, seen_at: now } : item)));
      if (toMark.length) rows = rows.map((item) => ({ ...item, seen_at: item.seen_at || (toMark.includes(item) ? now : null) }));
      count(rows);
      known = new Set(rows.map((item) => item.id));
      const others = fresh.filter((item) => item.actor_id !== window.VB_USER.id);
      if (others.length) {
        toast(others.length === 1 ? `${t(what(others[0]))}${others[0].label ? `: ${others[0].label}` : ""}` : `${others.length} ${t("changes in the database")}`);
        await refresh?.();
      }
    } catch (error) {
      if (!known) list.replaceChildren(el("li", {}, error.message));
    }
    busy = false;
  }

  document.addEventListener("vb-admin", ({ detail }) => { refresh = detail.refresh; });
  document.addEventListener("click", (event) => { if (event.target.closest('[data-section="activity"], .notification-button')) look(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) look(); });
  window.VB_DB.ready.then(() => { look(); setInterval(look, EVERY); });
})();
