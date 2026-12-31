"use strict";

// Shared by every page: language, dark mode, the account menu, and small helpers.
// Loaded in <head>, so the page never flashes in the wrong language or colours.
(() => {
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private browsing */ } };
  const root = document.documentElement;

  // ---- Dark and light mode ----
  const savedTheme = read("vb-theme");
  root.dataset.theme = ["dark", "light"].includes(savedTheme) ? savedTheme
    : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

  // ---- Language ----
  // The pages are written in English. In French, every text found in js/lang-fr.js is
  // replaced as it appears, including texts added later by the other scripts.
  // Text written by users is inside translate="no" and is left alone.
  const savedLang = read("vb-lang");
  const lang = ["fr", "en"].includes(savedLang) ? savedLang : (navigator.language || "").startsWith("fr") ? "fr" : "en";
  root.lang = lang;
  const { words = {}, patterns = [] } = window.VB_FR || {};

  function lookUp(text) {
    if (Object.hasOwn(words, text)) return words[text];
    for (const [pattern, replacement] of patterns) {
      const match = pattern.exec(text);
      if (match) return replacement.replace(/\$(\d)/g, (_, index) => words[match[index]] ?? match[index]);
    }
    return null;
  }

  function t(text) {
    if (lang === "en") return text;
    return lookUp(text.replace(/\s+/g, " ").trim()) ?? text;
  }

  const ATTRIBUTES = ["placeholder", "aria-label", "title", "alt"];
  const skipped = (element) => !element || element.closest('[translate="no"], script, style');

  function translateText(node) {
    const text = node.data.replace(/\s+/g, " ").trim();
    if (!text || skipped(node.parentElement)) return;
    const result = lookUp(text);
    if (result !== null && result !== text) {
      node.data = node.data.match(/^\s*/)[0] + result + node.data.match(/\s*$/)[0];
    }
  }

  function translateAttributes(element) {
    if (skipped(element)) return;
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      const result = value && lookUp(value.trim());
      if (result && result !== value) element.setAttribute(name, result);
    }
  }

  function translateTree(node) {
    if (node.nodeType === Node.TEXT_NODE) return translateText(node);
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    translateAttributes(node);
    node.childNodes.forEach(translateTree);
  }

  if (lang === "fr") {
    translateTree(root);
    new MutationObserver((changes) => {
      for (const change of changes) {
        if (change.type === "childList") change.addedNodes.forEach(translateTree);
        else if (change.type === "characterData") translateText(change.target);
        else translateAttributes(change.target);
      }
    }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  }

  // ---- Helpers ----
  const { api, client, media, rpc } = window.VB_DB;

  // Creates an element. Text is never read as HTML, so it cannot run as code.
  function el(tag, attributes = {}, ...children) {
    const node = document.createElement(tag);
    for (const [name, value] of Object.entries(attributes)) {
      if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
      else if (value !== null && value !== undefined && value !== false) node.setAttribute(name, value === true ? "" : value);
    }
    node.append(...children.filter((child) => child !== null && child !== undefined));
    return node;
  }

  // Shrinks a chosen photo in the browser. This saves data and removes hidden
  // information such as where the photo was taken.
  async function readImage(file, maxSize, square) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
      image.src = url;
      await image.decode();
      const { naturalWidth: width, naturalHeight: height } = image;
      const side = Math.min(width, height);
      const [sourceWidth, sourceHeight] = square ? [side, side] : [width, height];
      const scale = Math.min(1, maxSize / Math.max(sourceWidth, sourceHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, (width - sourceWidth) / 2, (height - sourceHeight) / 2, sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.82);
    } catch {
      throw new Error("Picture must be a JPEG, PNG or WebP image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toUpperCase();

  function avatar(person) {
    return person.avatar
      ? el("img", { class: "vb-avatar", src: person.avatar, alt: "" })
      : el("span", { class: "vb-avatar", translate: "no", "aria-hidden": "true" }, initials(person.name));
  }

  async function logout() {
    await client.auth.signOut({ scope: "local" });
    location.href = "visit.html";
  }

  const HOME = window.VB_DB.HOME;

  // The "Logout" button shown to visitors and partners. It goes back to the welcome page.
  const logoutButton = () => el("button", { type: "button", class: "vb-logout vb-member-only", "data-vb-logout": true, "aria-label": "Logout", title: "Logout" },
    el("span", { class: "vb-logout-icon", "aria-hidden": "true" }), el("span", { class: "vb-logout-text" }, "Logout"));

  // ---- Messages ----
  // A small animated message, for example after data has been saved.
  let toastTimer;
  function toast(message, kind = "ok") {
    document.querySelector(".vb-toast")?.remove();
    const box = el("div", { class: `vb-toast vb-toast-${kind}`, role: kind === "ok" ? "status" : "alert" },
      el("span", { class: "vb-toast-mark", "aria-hidden": "true" }, kind === "ok" ? "✓" : "!"), el("span", {}, message));
    document.body.append(box);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.remove(), 5000);
  }
  const saved = () => toast("Your information has been saved.");

  // A message in the middle of the page that closes by itself after 3 seconds.
  function popup(title, ...lines) {
    document.querySelector(".vb-popup")?.remove();
    const box = el("div", { class: "vb-popup", role: "status" }, el("div", { class: "vb-popup-card" },
      el("span", { class: "vb-toast-mark", "aria-hidden": "true" }, "✓"), el("strong", {}, title), ...lines.map((line) => el("p", {}, line)),
      el("span", { class: "vb-popup-time", "aria-hidden": "true" })));
    document.body.append(box);
    const timer = setTimeout(() => box.remove(), 3000);
    box.addEventListener("click", () => { clearTimeout(timer); box.remove(); });
  }

  const date = (value, options = { dateStyle: "full", timeStyle: "short" }) =>
    new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", { timeZone: "Africa/Douala", ...options }).format(new Date(value));
  const money = (value) => `${Number(value).toLocaleString(lang === "fr" ? "fr-FR" : "en-GB")} FCFA`;

  // ---- Booking needs an account ----
  function askForAccount(next, reason = "To book a visit, you need an account. It is free and takes one minute.") {
    const after = encodeURIComponent(next);
    const dialog = el("dialog", { class: "vb-dialog vb-account-dialog", "aria-labelledby": "vb-need-title" },
      el("h2", { id: "vb-need-title" }, "Create your account first"),
      el("p", {}, reason),
      el("div", { class: "vb-actions" },
        el("a", { class: "vb-button", href: `signup.html?next=${after}` }, "Create my account"),
        el("a", { class: "vb-button vb-button-plain", href: `login.html?next=${after}` }, "I already have an account")));
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
    return dialog;
  }
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[data-vb-book]");
    if (!link || window.VB_USER) return;
    event.preventDefault();
    askForAccount(link.getAttribute("href"));
  });

  // ---- Header buttons ----
  function buildTools(place) {
    const other = lang === "fr" ? "en" : "fr";
    const language = el("button", {
      type: "button", class: "vb-tool", translate: "no", lang: other,
      "aria-label": other === "fr" ? "Passer en français" : "Switch to English",
      onclick: () => { write("vb-lang", other); location.reload(); }
    }, other.toUpperCase());

    const theme = el("button", { type: "button", class: "vb-tool" });
    const show = () => {
      const dark = root.dataset.theme === "dark";
      theme.textContent = dark ? "☀" : "☾";
      theme.setAttribute("aria-label", t(dark ? "Switch to light mode" : "Switch to dark mode"));
      theme.title = theme.getAttribute("aria-label");
    };
    theme.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      write("vb-theme", root.dataset.theme);
      show();
    });
    show();
    place.replaceChildren(language, theme);
  }

  // ---- My profile: picture, name and phone. Only for people who have an account. ----
  async function openProfile() {
    const user = window.VB_USER;
    if (!user) { location.href = "login.html"; return; }
    const { data } = await client.auth.getSession();
    const picture = el("span", { class: "vb-profile-picture" }, avatar(user));
    const file = el("input", { type: "file", id: "profile-picture", class: "vb-hidden-file", accept: "image/jpeg,image/png,image/webp" });
    const name = el("input", { id: "profile-name", type: "text", maxlength: 120, autocomplete: "name", required: true, value: user.name });
    const phone = el("input", { id: "profile-phone", type: "tel", maxlength: 40, autocomplete: "tel", pattern: "[+0-9 .\\(\\)\\-]{6,40}", value: user.phone || "" });
    const status = el("p", { role: "status" });
    const save = el("button", { class: "vb-button", type: "submit" }, "Save");
    const form = el("form", {},
      el("div", { class: "vb-profile-top" }, picture, el("div", {}, file, el("label", { class: "vb-button vb-button-plain", for: "profile-picture" }, "Change my picture"))),
      el("label", { for: "profile-name" }, "Full name"), name, el("label", { for: "profile-phone" }, "Phone number"), phone,
      el("label", { for: "profile-email" }, "Email address"), el("input", { id: "profile-email", type: "email", readonly: true, value: data.session?.user.email || "" }),
      status, el("div", { class: "vb-actions" }, save, el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => dialog.close() }, "Close")));
    if (user.role !== "admin") form.append(el("div", { class: "vb-danger" }, el("button", { class: "vb-delete", type: "button", onclick: () => { dialog.close(); askToDelete(); } }, "Delete my account")));
    const dialog = el("dialog", { class: "vb-dialog", "aria-labelledby": "profile-title" }, el("div", { class: "vb-dialog-heading" }, el("h2", { id: "profile-title" }, "My profile")), form);
    dialog.addEventListener("close", () => dialog.remove());

    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      status.textContent = "Please wait...";
      try {
        await api("/api/auth/avatar", "PUT", { avatar: await readImage(file.files[0], 256, true) });
        picture.replaceChildren(avatar(window.VB_USER));
        status.textContent = "Picture saved.";
      } catch (error) { status.textContent = error.message; }
      file.value = "";
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      save.disabled = true;
      status.textContent = "Please wait...";
      try {
        // "Saved" is only shown when the database answers with the changed line.
        window.VB_DB.unwrap(await client.from("profiles").update({ full_name: name.value.trim().replace(/\s+/g, " "), phone: phone.value.trim() || null }).eq("id", user.id).select("id").single());
        await window.VB_DB.loadUser();
        dialog.close();
        saved();
      } catch (error) { status.textContent = error.message; }
      save.disabled = false;
    });
    document.body.append(dialog);
    dialog.showModal();
  }

  function askToDelete() {
    const sure = el("input", { type: "checkbox", id: "delete-sure", required: true });
    const status = el("p", { role: "status" });
    const button = el("button", { class: "vb-button vb-delete-now", type: "submit" }, "Delete my account");
    const dialog = el("dialog", { class: "vb-dialog", "aria-labelledby": "delete-title" }, el("h2", { id: "delete-title" }, "Delete my account"),
      el("form", { onsubmit: async (event) => {
        event.preventDefault();
        button.disabled = true;
        status.textContent = "Please wait...";
        try {
          // The pictures first: once the account is gone, nobody could remove them.
          const files = client.storage.from("media");
          for (const folder of ["avatars", "business"]) {
            const { data } = await files.list(`${folder}/${window.VB_USER.id}`, { limit: 100 });
            if (data?.length) await files.remove(data.map((file) => `${folder}/${window.VB_USER.id}/${file.name}`));
          }
          await rpc("delete_my_account");
          await client.auth.signOut({ scope: "local" }).catch(() => {});
          location.replace("visit.html");
        } catch (error) { status.textContent = error.message; button.disabled = false; }
      } }, el("p", {}, "Your profile, bookings, comments and businesses will be deleted for ever."),
      el("label", { class: "vb-check", for: "delete-sure" }, sure, el("span", {}, "I understand that this cannot be undone.")), status,
      el("div", { class: "vb-actions" }, button, el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => dialog.close() }, "Keep my account"))));
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function buildAccount(place) {
    const user = window.VB_USER;
    if (!user) {
      place.classList.remove("vb-account");
      place.replaceChildren(
        el("a", { class: "vb-signin vb-signin-plain", href: "login.html" }, "Login"),
        el("a", { class: "vb-signin", href: "signup.html" }, "Sign up"));
      return;
    }

    const message = el("p", { class: "vb-menu-message", role: "status" });
    const count = el("span", { class: "vb-count", hidden: true });
    const menu = el("div", { class: "vb-menu", hidden: true },
      el("strong", { translate: "no" }, user.name),
      el("a", { href: HOME[user.role] }, "My dashboard"),
      el("a", { href: "my-bookings.html" }, "My bookings", count),
      el("a", { href: "comments.html" }, "Comments and reviews"),
      el("button", { type: "button", "data-open-profile": true }, "My profile"),
      el("button", { type: "button", class: "vb-web-only", "data-get-app": true }, "Download the app"),
      el("button", { type: "button", onclick: () => logout().catch((error) => { message.textContent = error.message; }) }, "Sign out"),
      message);
    const button = el("button", {
      type: "button", class: "vb-account-button", "aria-label": "My account", "aria-expanded": "false"
    }, avatar(user));
    // New notifications, for example a place that has become free.
    client.from("notifications").select("id").is("read_at", null).limit(9).then(({ data }) => {
      if (!data?.length) return;
      count.textContent = String(data.length);
      count.hidden = false;
      button.append(el("span", { class: "vb-dot", role: "img", "aria-label": "New notifications" }));
    });
    const toggle = (open) => {
      menu.hidden = !open;
      button.setAttribute("aria-expanded", String(open));
    };

    button.addEventListener("click", () => toggle(menu.hidden));
    place.vbClose = () => toggle(false);
    place.classList.add("vb-account");
    place.replaceChildren(button, menu);
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-vb-tools]").forEach(buildTools);
    const places = document.querySelectorAll("[data-vb-account]");
    let shown;
    const draw = () => {
      const now = JSON.stringify(window.VB_USER);
      if (now === shown) return;
      shown = now;
      places.forEach(buildAccount);
      const home = document.documentElement.hasAttribute("data-member") ? HOME[window.VB_USER.role] : "visit.html";
      document.querySelectorAll("[data-vb-home]").forEach((link) => { link.href = home; });
    };
    draw();
    document.addEventListener("vb-user", draw);
    document.querySelectorAll("[data-vb-logout-place]").forEach((place) => place.replaceWith(logoutButton()));
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-vb-logout]")) logout().catch((error) => toast(error.message, "error"));
    });
    document.addEventListener("click", (event) => {
      if (!event.target.closest("[data-open-profile]")) return;
      places.forEach((place) => place.vbClose?.());
      openProfile();
    });
    document.addEventListener("click", (event) => places.forEach((place) => { if (!place.contains(event.target)) place.vbClose?.(); }));
    places.forEach((place) => place.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      place.vbClose?.();
      place.querySelector("button")?.focus();
    }));
  });

  window.VB = { lang, t, api, el, readImage, avatar, logout, HOME, toast, saved, popup, date, money, media, rpc, askForAccount };
})();
