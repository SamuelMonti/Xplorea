"use strict";

// Connects the pages to Supabase with the PUBLIC key only (js/lib/env.js, written at build time).
// What a person may read or change is decided by the security rules in supabase/schema.sql.
(() => {
  // env.js comes from the website's own server. It is missing when a page is opened directly or with
  // Live Server: the page is still drawn, and moves to the real address as soon as the server answers.
  if (!window.VB_ENV) {
    const server = "http://localhost:3000";
    window.VB_ENV = { url: `${server}/supabase`, key: "local-public-key", local: true };
    if (["", "localhost", "127.0.0.1"].includes(location.hostname)) {
      const page = location.pathname.split("/").pop() || "visit.html";
      const look = () => fetch(`${server}/js/lib/env.js`, { mode: "no-cors", cache: "no-store" })
        .then(() => location.replace(`${server}/${page}${location.search}${location.hash}`))
        .catch(() => { warn(); setTimeout(look, 3000); });
      const warn = () => {
        if (document.querySelector(".vb-offline") || !document.body) return;
        document.body.append(window.VB.el("div", { class: "vb-offline", role: "status" },
          window.VB.el("strong", {}, "The website is not started."), " ",
          window.VB.el("span", {}, "Double-click start-xplorea.bat: this page will then open by itself.")));
      };
      addEventListener("load", look);
    }
  }
  const { url, key } = window.VB_ENV;
  const store = (area, action, ...args) => { try { return window[area][action](...args); } catch { return null; } };
  const both = ["sessionStorage", "localStorage"];

  // "Remember me" keeps the session after the browser is closed.
  const storage = {
    getItem: (name) => store("sessionStorage", "getItem", name) ?? store("localStorage", "getItem", name),
    setItem: (name, value) => {
      const area = store("localStorage", "getItem", "vb-remember") === "no" ? "sessionStorage" : "localStorage";
      store(area, "setItem", name, value);
    },
    removeItem: (name) => both.forEach((area) => store(area, "removeItem", name))
  };
  const remember = (yes) => store("localStorage", "setItem", "vb-remember", yes ? "yes" : "no");

  // A link in an email brings back either a session or an error, after the # sign.
  const fromLink = new URLSearchParams(location.hash.slice(1));
  const link = { type: fromLink.get("type"), error: fromLink.get("error_code") };

  const client = window.supabase.createClient(url, key, { auth: { storage, storageKey: "vb-auth", flowType: "implicit" } });
  const media = (file) => (file && !/^(https?:|images\/|data:|blob:)/.test(file) ? `${url}/storage/v1/object/public/media/${file}` : file || null);

  // The last known account is used to draw the page at once. It gives no rights at all.
  const USER = "vb-user";
  let known = null;
  try { known = JSON.parse(storage.getItem(USER)); } catch { /* damaged: sign in again */ }
  window.VB_USER = known && storage.getItem("vb-auth") ? known : null;

  // Visitors and partners who are signed in: css/common.css hides the public navigation bar.
  const MEMBERS = ["tourist", "partner"];
  const mark = () => document.documentElement.toggleAttribute("data-member", MEMBERS.includes(window.VB_USER?.role));
  mark();

  function remindUser(profile) {
    window.VB_USER = profile && {
      id: profile.id, name: profile.full_name, phone: profile.phone, role: profile.role, avatar: media(profile.avatar)
    };
    if (window.VB_USER) storage.setItem(USER, JSON.stringify(window.VB_USER));
    else storage.removeItem(USER);
    mark();
    document.dispatchEvent(new Event("vb-user"));
    return window.VB_USER;
  }

  async function loadUser() {
    const { data } = await client.auth.getSession();
    if (!data.session) return remindUser(null);
    const result = await client.from("profiles").select("id,full_name,phone,role,avatar").eq("id", data.session.user.id).maybeSingle();
    if (result.error) {
      if (result.status === 401 || result.status === 403) { await client.auth.signOut({ scope: "local" }); return remindUser(null); }
      throw result.error;
    }
    if (!result.data) { await client.auth.signOut({ scope: "local" }); return remindUser(null); }
    return remindUser(result.data);
  }

  const PAGE_ROLE = { "partner.html": "partner", "admin.html": "admin" };
  const HOME = { tourist: "tourist.html", partner: "partner.html", admin: "admin.html" };
  const page = location.pathname.split("/").pop();
  const wanted = PAGE_ROLE[page];
  // The welcome pages are for people who are not signed in. The others go to their dashboard.
  const welcome = ["", "visit.html", "landin.html", "signup.html"].includes(page);
  // A visitor has no account and only sees the welcome page (and the legal pages). With an account, they become a user, a guide or a partner.
  const members = ["tourist.html", "reserve.html", "my-bookings.html", "comments.html", "destinations.html", "destination.html"].includes(page);
  const guard = (user) => {
    if (members && !user) {
      document.documentElement.hidden = true;
      location.replace(`signup.html?next=${encodeURIComponent(page + location.search)}`);
      return false;
    }
    if (welcome && MEMBERS.includes(user?.role)) {
      document.documentElement.hidden = true;
      const comment = new URLSearchParams(location.search).get("comment"); // a comment shared by someone
      location.replace(comment ? `comments.html?comment=${encodeURIComponent(comment)}` : HOME[user.role]);
      return false;
    }
    if (!wanted || user?.role === wanted) return true;
    location.replace(user ? HOME[user.role] : "login.html");
    return false;
  };
  // A saved session without its account yet: wait for the answer of loadUser.
  if (window.VB_USER || !storage.getItem("vb-auth")) guard(window.VB_USER);

  const ready = loadUser().then((user) => { guard(user); return user; }).catch((error) => {
    console.error("Could not check the account:", error.message);
    return window.VB_USER;
  });
  client.auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT" && window.VB_USER) remindUser(null); });

  // The browser's "back" button can show an old copy of a page: load it again if the person signed in or out since.
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    if (Boolean(storage.getItem("vb-auth")) !== Boolean(window.VB_USER)) location.reload();
    else guard(window.VB_USER);
  });

  window.VB_DB = { client, ready, loadUser, remember, media, link, HOME };
})();
