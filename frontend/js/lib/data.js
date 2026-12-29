"use strict";

// Reads and saves the website's data. The pages call VB.api("/api/...") as before; this file
// turns each call into a Supabase request, or sends it to our own server when a secret is needed.
(() => {
  const { client, media } = window.VB_DB;
  const problem = (message, status) => Object.assign(new Error(message), { status });

  const AUTH_MESSAGES = {
    invalid_credentials: "Wrong email or password.",
    email_not_confirmed: "Your email address is not confirmed yet. Open the link we sent you.",
    user_already_exists: "An account with this email already exists.",
    email_exists: "An account with this email already exists.",
    weak_password: "Password is too easy to guess. Use at least 8 characters.",
    same_password: "Choose a password different from the old one.",
    email_address_invalid: "Email address is not valid.",
    validation_failed: "Email address is not valid.",
    over_email_send_rate_limit: "An email was just sent. Please wait a few minutes before asking again.",
    email_not_sent: "The email could not be sent. Please try again later.",
    email_test_mode: "The email service is in test mode: it only delivers to the address of its owner.",
    over_request_rate_limit: "Too many attempts. Please try again in 15 minutes.",
    otp_expired: "This link has expired or was already used. Ask for a new one.",
    session_not_found: "Please sign in first."
  };

  // Turns any Supabase error into one clear sentence.
  function explain(error) {
    if (AUTH_MESSAGES[error.code]) return problem(AUTH_MESSAGES[error.code], error.status);
    if (/^Error sending .*email/i.test(error.message)) return problem(AUTH_MESSAGES.email_not_sent, 500);
    if (/fetch|network/i.test(error.message) || error.name === "AuthRetryableFetchError") return problem("Could not reach the server. Please try again.");
    if (error.code === "P0001") return Object.assign(problem(error.message, 400), { full: error.hint === "FULL" });
    if (error.code === "PGRST301" || error.status === 401) return problem("Please sign in first.", 401);
    if (error.code === "42501") return problem(/^permission denied|row-level security/.test(error.message) ? "You do not have access to this." : error.message, 403);
    if (error.code === "23505") return problem("This already exists.", 409);
    if (error.code === "23503") return problem("This is still used elsewhere, so it cannot be deleted.", 409);
    if (error.code === "23514" || error.code === "22P02" || error.code === "23502") return problem("One of the fields is not valid.", 400);
    console.error(error);
    return problem("Something went wrong on the server.", 500);
  }
  function unwrap({ data, error, status }) {
    if (error) throw explain(Object.assign(error, { status: error.status || status }));
    return data;
  }
  const rpc = async (name, args) => unwrap(await client.rpc(name, args));

  // Our own server: ID cards, emails, chat.
  async function server(url, method = "GET", body) {
    const { data } = await client.auth.getSession();
    let response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {})
        },
        body: body && JSON.stringify(body)
      });
    } catch {
      throw problem("Could not reach the server. Please try again.");
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw problem(result.error || "Something went wrong on the server.", response.status);
    return result;
  }

  // Saves a picture (already shrunk by VB.readImage) and returns its place in the storage.
  async function upload(folder, dataUrl) {
    const [head, body] = dataUrl.split(",");
    const bytes = Uint8Array.from(atob(body), (letter) => letter.charCodeAt(0));
    const type = /data:([^;]+)/.exec(head)[1];
    const name = `${folder}/${crypto.randomUUID()}.${type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error } = await client.storage.from("media").upload(name, new Blob([bytes], { type }), { contentType: type });
    if (error) throw problem("The picture could not be saved.", 400);
    return name;
  }
  const removeFile = (name) => { if (name && !/^(https?:|images\/)/.test(name)) client.storage.from("media").remove([name]).catch(() => {}); };

  const me = () => window.VB_USER || (() => { throw problem("Please sign in first.", 401); })();
  const lang = () => document.documentElement.lang;
  const text = (place) => place[lang()] || place.fr || place.en || { name: place.slug };

  // ---- Shapes the older pages expect ----
  const CATEGORIES = { nature: "Natural Site", scenic: "Scenic Site", culture: "Culture & Local Life", history: "Culture & Heritage" };
  const compact = (row) => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null && value !== undefined));
  const oldPlace = (place) => compact({
    id: place.id, slug: place.slug, name: text(place).name, category: CATEGORIES[place.category], description: text(place).summary,
    latitude: place.latitude, longitude: place.longitude, image_url: media(place.photos[0]?.url), price: place.price,
    average_rating: place.rating, review_count: place.comments, km: place.km
  });
  const oldBusiness = (item) => compact({
    ...item, id: `partner-${item.id}`, category: item.type, image_url: media(item.image_url), average_rating: item.rating, review_count: item.comments
  });
  const listAll = async () => {
    const [places, businesses] = await Promise.all([rpc("list_places"), rpc("list_businesses")]);
    return [...places.map(oldPlace), ...businesses.map(oldBusiness)];
  };
  const target = (id) => (String(id).startsWith("partner-") ? { p_business: Number(id.slice(8)) } : { p_place: Number(id) });
  const oldReviews = async (id) => (await rpc("list_comments", target(id))).filter((item) => item.rating).map((item) => ({ ...item, comment: item.body }));
  const ownBusiness = (row) => ({ ...row, image_url: media(row.image_url), validated: row.status === "approved" });
  const optional = (value) => (value === "" || value === undefined || value === null ? null : value);

  const ROUTES = [
    ["GET", /^sites$/, listAll],
    ["GET", /^sites\/([\w-]+)$/, async (id) => (await listAll()).find((item) => String(item.id) === id)],
    ["GET", /^sites\/([\w-]+)\/reviews$/, async (id) => ({ reviews: await oldReviews(id) })],
    ["POST", /^sites\/([\w-]+)\/reviews$/, async (id, body) => {
      await rpc("save_comment", { ...target(id), p_body: body.comment, p_rating: body.rating });
      return { reviews: await oldReviews(id) };
    }],

    ["GET", /^partners\/mine$/, async () => unwrap(await client.from("businesses").select("*").eq("user_id", me().id).order("id")).map(ownBusiness)],
    ["POST", /^partners$/, async (body) => ({
      partner: ownBusiness(unwrap(await client.from("businesses").insert({ user_id: me().id, business_name: body.businessName.trim(), type: body.type }).select().single()))
    })],
    ["PUT", /^partners\/(\d+)$/, async (id, body) => {
      const before = unwrap(await client.from("businesses").select("image_url").eq("id", id).single());
      let image = optional(body.imageUrl);
      if (image?.startsWith("data:")) image = await upload(`business/${me().id}`, image);
      else if (image && image === media(before.image_url)) image = before.image_url;
      else if (image && !image.startsWith("https://")) throw problem("Image URL must start with https://");
      const [row] = unwrap(await client.from("businesses").update({
        business_name: body.businessName, type: body.type, description: optional(body.description), phone: optional(body.phone),
        price: body.price === null ? null : Math.round(body.price), image_url: image, opening_hours: optional(body.openingHours),
        latitude: optional(body.latitude), longitude: optional(body.longitude)
      }).eq("id", id).select());
      if (!row) throw problem("Business not found.", 404);
      if (image !== before.image_url) removeFile(before.image_url);
      return { partner: ownBusiness(row) };
    }],
    ["GET", /^partners\/(\d+)\/reviews$/, async (id) => ({
      reviews: (await oldReviews(`partner-${id}`)).map((item) => ({ ...item, user_name: item.author }))
    })],
    ["GET", /^partners\/(\d+)\/stats$/, async (id) => {
      const row = unwrap(await client.from("businesses").select("views,contacts").eq("id", id).single());
      const reviews = await oldReviews(`partner-${id}`);
      return { ...row, totalReviews: reviews.length, averageRating: reviews.reduce((sum, item) => sum + item.rating, 0) / (reviews.length || 1) };
    }],

    ["PATCH", /^admin\/partners\/(\d+)$/, (id, body) => rpc("admin_set_partner", { p_id: Number(id), p_status: body.status })],
    ["GET", /^admin\/partners\/(\d+)\/id-card$/, (id) => server(`/api/admin/id-card/${id}`)],
    ["DELETE", /^admin\/reviews\/(\d+)$/, async (id) => unwrap(await client.from("comments").delete().eq("id", id))],

    ["PUT", /^auth\/avatar$/, async (body) => {
      const avatar = await upload(`avatars/${me().id}`, body.avatar);
      const before = unwrap(await client.from("profiles").select("avatar").eq("id", me().id).single());
      unwrap(await client.from("profiles").update({ avatar }).eq("id", me().id));
      removeFile(before.avatar);
      return { avatar: (await window.VB_DB.loadUser()).avatar };
    }]
  ];

  async function api(url, method = "GET", body) {
    const path = url.replace(/^\/api\//, "");
    for (const [wanted, pattern, run] of ROUTES) {
      const match = wanted === method && pattern.exec(path);
      if (match) return run(...match.slice(1), body);
    }
    return server(url, method, body);
  }

  Object.assign(window.VB_DB, { api, rpc, unwrap, explain, server, upload, removeFile, text });
})();
