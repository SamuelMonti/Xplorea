"use strict";

// The website as an application: installation, offline message, sharing.
(() => {
  const { el, toast } = window.VB;
  const root = document.documentElement;
  // Inside the Android application, or opened from the home screen: no need to offer the application again.
  const installed = /XploreaApp\//.test(navigator.userAgent) || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (installed) root.setAttribute("data-app", "");

  if ("serviceWorker" in navigator && window.isSecureContext) navigator.serviceWorker.register("/sw.js").catch(() => { /* the website works without it */ });

  // ---- Connection lost ----
  const banner = el("div", { class: "vb-offline", role: "status", hidden: true }, "You are offline. Changes cannot be saved for now.");
  const connection = () => { banner.hidden = navigator.onLine; };
  document.body.append(banner);
  addEventListener("online", connection);
  addEventListener("offline", connection);
  connection();

  // ---- Download the application (welcome page) ----
  function guide(title, steps, note) {
    const dialog = el("dialog", { class: "vb-dialog", "aria-labelledby": "vb-guide-title" }, el("h2", { id: "vb-guide-title" }, title),
      el("ol", { class: "vb-steps" }, ...steps.map((step) => el("li", {}, step))), note ? el("p", {}, note) : null,
      el("div", { class: "vb-actions" }, el("button", { class: "vb-button", type: "button", onclick: () => dialog.close() }, "I understand")));
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    dialog.showModal();
  }
  const helpAndroid = () => guide("Install Xplorea on Android", [
    "Wait for the end of the download, then open the file xplorea.apk.",
    "If Android asks, allow your browser to install applications, then come back.",
    "Touch Install, then Open."
  ], "Android shows this question for every application that does not come from the Play Store.");
  const helpIphone = () => guide("Install Xplorea on iPhone or iPad", [
    "Open this page in Safari.",
    "Touch the Share button (a square with an arrow).",
    "Choose “Add to Home Screen”, then Add."
  ], "Xplorea then opens full screen from its own icon, like any other application.");

  // People who are signed in do not see the welcome page: the same choice opens from their dashboard.
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-get-app]")) return;
    const dialog = el("dialog", { class: "vb-dialog", "aria-labelledby": "vb-get-title" }, el("h2", { id: "vb-get-title" }, "Xplorea on your phone"),
      el("div", { class: "vb-app-buttons" },
        el("a", { class: "vb-app-button", href: "downloads/xplorea.apk", download: "xplorea.apk", onclick: () => { dialog.close(); helpAndroid(); } }, el("span", {}, el("small", {}, "Android"), el("strong", {}, "Download the app (.apk)"))),
        el("button", { class: "vb-app-button", type: "button", onclick: () => { dialog.close(); helpIphone(); } }, el("span", {}, el("small", {}, "iPhone and iPad"), el("strong", {}, "Add to the home screen")))),
      el("div", { class: "vb-actions" }, el("button", { class: "vb-button vb-button-plain", type: "button", onclick: () => dialog.close() }, "Close")));
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  });

  const android = document.getElementById("get-android");
  const iphone = document.getElementById("get-iphone");
  const install = document.getElementById("install-now");
  if (!android) return;

  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (apple) android.before(iphone);
  // The link still downloads the file; this explains what to touch next.
  android.addEventListener("click", helpAndroid);
  iphone.addEventListener("click", helpIphone);

  // Browsers that can install the website themselves (Chrome, Edge, Samsung).
  let question = null;
  addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    question = event;
    install.hidden = false;
  });
  install.addEventListener("click", async () => {
    install.hidden = true;
    await question?.prompt();
    question = null;
  });
  addEventListener("appinstalled", () => { install.hidden = true; toast("Xplorea is installed."); });
})();
