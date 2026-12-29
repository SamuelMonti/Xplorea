"use strict";

// Admin: bookings, visits, prices, guides, photos and FAQ.
// The database refuses these changes to anyone who is not an administrator (see supabase/schema.sql).
(() => {
  const { el, t, lang, rpc, media, date, money, toast, saved, readImage } = window.VB;
  const { client, unwrap, upload, removeFile, server } = window.VB_DB;
  let sites = [];
  let guides = [];
  let refreshAll = () => {};
  const siteName = (id) => sites.find((item) => item.id === id)?.name || "—";
  const user = (value) => el("span", { translate: "no" }, value === null || value === "" || value === undefined ? "—" : String(value));
  const places = (first) => [["", first], ...sites.map((item) => [item.id, item.name])];

  // Cameroon is always one hour ahead of UTC.
  const toInput = (value) => new Date(new Date(value).getTime() + 3600000).toISOString().slice(0, 16);
  const fromInput = (value) => `${value}:00+01:00`;

  const TABLES = {
    slots: {
      title: "Visits", add: "Add a visit", order: "starts_at",
      columns: [["Place", (row) => user(siteName(row.place_id))], ["Date", (row) => user(date(row.starts_at, { dateStyle: "medium", timeStyle: "short" }))],
        ["Guide", (row) => user(guides.find((item) => item.id === row.guide_id)?.name)], ["Places", (row) => user(row.capacity)], ["Status", (row) => ({ open: "Open", closed: "Closed", cancelled: "Cancelled" })[row.status]]],
      fields: [["place_id", "Place", "select", () => places().slice(1)], ["starts_at", "Date and time (Cameroon)", "datetime-local"],
        ["guide_id", "Guide", "select", () => [["", "No guide yet"], ...guides.map((item) => [item.id, item.name])], false],
        ["capacity", "Number of places (7 at most)", "number", { min: 1, max: 7, value: 7 }], ["status", "Status", "select", () => [["open", "Open"], ["closed", "Closed"]]]],
      actions: (row) => (row.status === "cancelled" || new Date(row.starts_at) < new Date() ? [] : [["Cancel the visit", async () => {
        if (!confirm(t("Cancel this visit? Everyone who booked is told, and paid bookings are marked for a refund."))) return;
        await rpc("admin_cancel_slot", { p_id: row.id });
        server("/api/emails", "POST").catch(() => {});
      }]]),
      editable: (row) => row.status !== "cancelled"
    },
    rates: {
      title: "Prices", add: "Add a price", order: "id",
      columns: [["Place", (row) => (row.place_id === null ? "All other places" : user(siteName(row.place_id)))], ["Per person", (row) => user(money(row.base_price))],
        ["With other travellers", (row) => user(`+${row.shared_pct}%`)], ["Only my group", (row) => user(`+${row.private_pct}%`)], ["From 4 / 6 people", (row) => user(`−${row.four_plus_pct}% / −${row.six_plus_pct}%`)], ["Test", (row) => (row.is_test ? "Yes" : "No")]],
      fields: [["place_id", "Place", "select", () => places("All other places"), false], ["base_price", "Price per person (FCFA)", "number", { min: 0, max: 10000000 }],
        ["shared_pct", "Extra % with other travellers", "number", { min: 0, max: 300, value: 10 }], ["private_pct", "Extra % for a private visit", "number", { min: 0, max: 300, value: 40 }],
        ["four_plus_pct", "Discount % from 4 people", "number", { min: 0, max: 90, value: 5 }], ["six_plus_pct", "Discount % from 6 people", "number", { min: 0, max: 90, value: 10 }], ["is_test", "Test price", "checkbox"]],
      deletable: (row) => row.place_id !== null
    },
    guides: {
      title: "Guides", add: "Add a guide", order: "name",
      columns: [["Name", (row) => user(row.name)], ["Phone", (row) => user(row.phone)], ["Languages", (row) => user(row.languages)], ["Active", (row) => (row.active ? "Yes" : "No")]],
      fields: [["name", "Name", "text", { maxlength: 120 }], ["phone", "Phone", "tel", { maxlength: 40 }, false], ["languages", "Languages", "text", { maxlength: 60, value: "fr, en" }], ["active", "Active", "checkbox", { checked: true }]]
    },
    photos: {
      title: "Photos", add: "Add a photo", order: "id",
      columns: [["Photo", (row) => el("img", { class: "admin-photo", src: media(row.url), alt: "", loading: "lazy" })], ["Name", (row) => user(row[`caption_${lang}`])], ["Place", (row) => user(row.place_id === null ? null : siteName(row.place_id))], ["Author", (row) => user([row.author, row.license].filter(Boolean).join(" · "))]],
      fields: [["url", "Picture (JPEG, PNG or WebP)", "file"], ["place_id", "Place", "select", () => places("Gallery only"), false], ["caption_fr", "Name in French", "text", { maxlength: 200 }], ["caption_en", "Name in English", "text", { maxlength: 200 }],
        ["author", "Author", "text", { maxlength: 160 }], ["license", "Licence", "text", { maxlength: 60 }, false], ["source_url", "Link to the original", "url", { maxlength: 1000, pattern: "https://.*" }, false], ["sort", "Order", "number", { min: 0, max: 10000, value: 100 }]]
    },
    faqs: {
      title: "FAQ", add: "Add a question", order: "sort",
      columns: [["Question", (row) => user(row[`question_${lang}`])], ["Order", (row) => user(row.sort)], ["Visible", (row) => (row.published ? "Yes" : "No")]],
      fields: [["question_fr", "Question in French", "text", { maxlength: 300 }], ["answer_fr", "Answer in French", "textarea", { maxlength: 3000 }], ["question_en", "Question in English", "text", { maxlength: 300 }], ["answer_en", "Answer in English", "textarea", { maxlength: 3000 }],
        ["sort", "Order", "number", { min: 0, max: 10000, value: 100 }], ["published", "Visible on the website", "checkbox", { checked: true }]]
    }
  };

  const small = (label, style, run) => {
    const button = el("button", { class: `action-button action-${style}`, type: "button" }, label);
    button.addEventListener("click", async () => {
      button.disabled = true;
      try { await run(); } catch (error) { toast(error.message, "error"); }
      button.disabled = false;
    });
    return button;
  };
  function table(name, title, add, columns, rows) {
    document.querySelector(`[data-table="${name}"]`).replaceChildren(
      el("div", { class: "panel-heading" }, el("div", {}, el("h2", {}, title)), add),
      el("div", { class: "table-scroll" }, el("table", {},
        el("thead", {}, el("tr", {}, ...columns.map(([label]) => el("th", {}, label)))),
        el("tbody", {}, ...(rows.length ? rows.map((row) => el("tr", {}, ...columns.map(([, cell]) => el("td", {}, cell(row)))))
          : [el("tr", {}, el("td", { class: "table-message", colspan: columns.length }, "Nothing here yet"))])))));
  }

  // ---- One form for every table ----
  function openEditor(name, row) {
    const { fields, add } = TABLES[name];
    const inputs = {};
    const status = el("p", { role: "status" });
    const rowsOfForm = fields.map(([key, label, type, options, required = type !== "checkbox"]) => {
      const id = `edit-${key}`;
      const value = row ? row[key] : options?.value;
      let input;
      if (type === "select") {
        input = el("select", { id, required });
        for (const [option, text] of options()) input.add(new Option(t(text), option, false, String(value ?? "") === String(option)));
      } else if (type === "textarea") {
        input = el("textarea", { id, rows: 5, required, ...options });
        input.value = value ?? "";
      } else if (type === "file") {
        input = el("input", { id, type, accept: "image/jpeg,image/png,image/webp", required: !row });
      } else {
        const { checked, ...rest } = options || {};
        input = el("input", { id, type, required, ...rest });
        if (type === "checkbox") input.checked = row ? row[key] : Boolean(checked);
        else input.value = type === "datetime-local" && value ? toInput(value) : value ?? "";
      }
      inputs[key] = [input, type];
      return type === "checkbox" ? el("label", { class: "form-check" }, input, el("span", {}, label)) : el("div", {}, el("label", { for: id }, label), input);
    });
    const form = el("form", {}, ...rowsOfForm, status, el("div", { class: "vb-actions" }, el("button", { class: "vb-button", type: "submit" }, "Save"),
      el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => dialog.close() }, "Cancel")));
    const dialog = el("dialog", { class: "vb-dialog" }, el("div", { class: "vb-dialog-heading" }, el("h2", {}, row ? "Edit" : add)), form);
    dialog.addEventListener("close", () => dialog.remove());

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      status.textContent = "Please wait...";
      try {
        const values = {};
        for (const [key, [input, type]] of Object.entries(inputs)) {
          if (type === "file") { if (input.files[0]) values[key] = await upload("places", await readImage(input.files[0], 1400, false)); }
          else if (type === "checkbox") values[key] = input.checked;
          else if (type === "datetime-local") values[key] = fromInput(input.value);
          else if (input.value === "") values[key] = ["author", "license"].includes(key) ? "" : null;
          else values[key] = input.value;
        }
        unwrap(row ? await client.from(name).update(values).eq("id", row.id) : await client.from(name).insert(values));
        if (row && values.url) removeFile(row.url);
        dialog.close();
        saved();
        await refreshAll();
      } catch (error) { status.textContent = error.message; }
      button.disabled = false;
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  async function drawTable(name) {
    const { title, add, order, columns, actions, editable = () => true, deletable = () => true } = TABLES[name];
    const rows = unwrap(await client.from(name).select("*").order(order));
    if (name === "guides") guides = rows;
    if (name === "slots") rows.sort((a, b) => (new Date(a.starts_at) < new Date()) - (new Date(b.starts_at) < new Date()));
    table(name, title, el("button", { class: "button button-primary", type: "button", onclick: () => openEditor(name) }, add), [...columns, ["Actions", (row) => el("div", { class: "row-actions" },
      editable(row) ? small("Edit", "edit", () => openEditor(name, row)) : null,
      ...(actions?.(row) || []).map(([label, run]) => small(label, "reject", async () => { await run(); await refreshAll(); })),
      deletable(row) ? small("Delete", "delete", async () => {
        if (!confirm(t("Delete this line?"))) return;
        unwrap(await client.from(name).delete().eq("id", row.id));
        if (name === "photos") removeFile(row.url);
        await refreshAll();
      }) : null)]], rows);
  }

  const PAYMENTS = { unpaid: "To pay", paid: "Paid", refund_due: "To refund", refunded: "Refunded" };
  const GROUPS = { family: "Family", friends: "Friends", couple: "Couple", solo: "Alone" };
  function drawBookings(bookings) {
    const pay = (row, status) => async () => { await rpc("admin_set_payment", { p_id: row.id, p_status: status }); await refreshAll(); };
    table("bookings", "Bookings", null, [
      ["Visitor", (row) => el("div", { class: "partner-name", translate: "no" }, el("strong", {}, row.name), el("small", {}, `${row.email} · ${row.phone}`))],
      ["Visit", (row) => el("div", { class: "partner-name", translate: "no" }, el("strong", {}, row.place), el("small", {}, date(row.starts_at, { dateStyle: "medium", timeStyle: "short" })))],
      ["People", (row) => el("span", {}, el("span", {}, `${row.people} · `), row.hours ? el("span", {}, row.hours === 1 ? "1 hour" : `${row.hours} hours`) : null, row.hours ? " · " : null, el("span", {}, GROUPS[row.group_type]), " · ", el("span", {}, row.mode === "private" ? "Private visit" : "Shared visit"))],
      ["Total", (row) => user(money(row.total_price))], ["Status", (row) => (row.status === "cancelled" ? "Cancelled" : "Booked")], ["Payment", (row) => PAYMENTS[row.payment_status]],
      ["Actions", (row) => el("div", { class: "row-actions" },
        row.status === "confirmed" && row.payment_status === "unpaid" ? small("Mark as paid", "approve", pay(row, "paid")) : null,
        row.status === "confirmed" && row.payment_status === "paid" ? small("Mark as not paid", "edit", pay(row, "unpaid")) : null,
        row.payment_status === "refund_due" ? small("Mark as refunded", "approve", pay(row, "refunded")) : null)]
    ], bookings);
  }

  const ANSWERS = { pending: "Waiting for the partner", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled" };
  function drawBusinessBookings(bookings) {
    table("business-bookings", "Partner bookings", el("small", {}, "Partners answer their own bookings."), [
      ["Visitor", (row) => el("div", { class: "partner-name", translate: "no" }, el("strong", {}, row.name), el("small", {}, `${row.email} · ${row.phone}`))],
      ["Partner", (row) => user(row.business)], ["Date", (row) => user(date(`${row.visit_date}T12:00:00+01:00`, { dateStyle: "medium" }))],
      ["People", (row) => user(row.people)], ["Status", (row) => ANSWERS[row.status]]
    ], bookings);
  }

  document.addEventListener("vb-admin", async ({ detail }) => {
    ({ sites, refresh: refreshAll } = detail);
    try {
      drawBookings(detail.bookings);
      drawBusinessBookings(detail.businessBookings);
      await drawTable("guides");
      await Promise.all(["slots", "rates", "photos", "faqs"].map(drawTable));
    } catch (error) { toast(error.message, "error"); }
  });
})();
