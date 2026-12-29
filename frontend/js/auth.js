"use strict";

// Shared by login.html and signup.html.
(() => {
  const { el } = window.VB;
  const HOME = window.VB_DB.HOME;

  document.querySelectorAll(".show-password").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.toggle);
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      button.textContent = show ? "Hide" : "Show";
      button.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });

  // Where to go afterwards. Only pages of this website are accepted.
  const next = new URLSearchParams(location.search).get("next") || "";
  const safeNext = /^[a-z-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? next : "";
  if (safeNext) document.querySelectorAll("[data-keep-next]").forEach((link) => { link.href += `?next=${encodeURIComponent(safeNext)}`; });

  // Runs one form at a time and shows what went wrong, if anything.
  function onSubmit(form, work) {
    const status = form.querySelector(".status");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector(".submit-button");
      button.disabled = true;
      status.textContent = "Please wait...";
      try {
        await work();
        status.textContent = "";
      } catch (error) {
        status.textContent = (error.name === "Error" && !error.code ? error : window.VB_DB.explain(error)).message;
      } finally {
        button.disabled = false;
      }
    });
  }

  function notice(kind, ...content) {
    document.getElementById("notice").replaceChildren(el("div", { class: `notice${kind === "error" ? " notice-error" : ""}` }, ...content));
  }
  // On this computer, without an email service, emails are shown on a page.
  const mailbox = () => (window.VB_ENV.mailbox ? el("p", {}, el("a", { href: "/local/mail" }, "Test mode: open the test mailbox")) : null);
  const heading = (title, intro) => {
    document.getElementById("form-title").textContent = title;
    document.getElementById("form-intro").textContent = intro;
  };
  const linkTo = (page) => new URL(`${page}${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`, location.href).href;

  // "Open the link we sent you", with a button to send it again.
  function askToConfirm(email, sent) {
    const status = el("p", { role: "status" });
    const again = el("button", { type: "button", class: "link-button" }, "Send the link again");
    again.addEventListener("click", async () => {
      again.disabled = true;
      status.textContent = "Please wait...";
      const { error } = await window.VB_DB.client.auth.resend({ type: "signup", email, options: { emailRedirectTo: linkTo("login.html") } });
      status.textContent = error ? window.VB_DB.explain(error).message : "The link has been sent again.";
      again.disabled = false;
    });
    notice(sent ? "info" : "error",
      el("strong", {}, sent ? "One last step: confirm your email address." : "Your email address is not confirmed yet."),
      el("p", {}, "We sent a link to:", " ", el("b", { translate: "no" }, email)),
      el("p", {}, "Open this email and click the button: your dashboard will open. Look in your spam folder too."),
      again, status);
  }

  window.VB_AUTH = { askToConfirm, HOME, next: safeNext, onSubmit, notice, mailbox, heading, linkTo };
})();
