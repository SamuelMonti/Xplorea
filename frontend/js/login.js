"use strict";

// Sign-in page. Also: links received by email, forgotten password, and the partner's ID card number.
(() => {
  const { el, saved, popup } = window.VB;
  const { client, remember, loadUser, link, server, upload, unwrap } = window.VB_DB;
  const { askToConfirm, HOME, next, onSubmit, notice, mailbox, heading, linkTo } = window.VB_AUTH;
  const $ = (id) => document.getElementById(id);
  const FORMS = ["login-form", "forgot-form", "password-form", "identity-form", "business-choices"];

  function show(id, title, intro) {
    for (const name of FORMS) $(name).hidden = name !== id;
    $("switch").hidden = id !== "login-form";
    heading(title, intro);
    $(id).querySelector("input, button")?.focus();
  }
  const showLogin = () => show("login-form", "Welcome back", "Sign in to continue exploring Bertoua.");

  // The picture chosen at sign-up is saved the first time the person is signed in.
  async function savePicture(email) {
    let waiting;
    try { waiting = JSON.parse(localStorage.getItem("vb-picture")); } catch { return; }
    if (!waiting || waiting.email !== email.toLowerCase()) return;
    try {
      const avatar = await upload(`avatars/${window.VB_USER.id}`, waiting.picture);
      unwrap(await client.from("profiles").update({ avatar }).eq("id", window.VB_USER.id));
      localStorage.removeItem("vb-picture");
      await loadUser();
    } catch (error) { console.error("Picture not saved:", error.message); }
  }

  // After signing in: finish what is missing, then open the right page.
  async function enter() {
    const user = await loadUser();
    if (!user) { showLogin(); return; }
    const { data } = await client.auth.getSession();
    if (!user.avatar) await savePicture(data.session.user.email);

    if (user.role === "partner") {
      const { needed, firstTime } = await server("/api/identity");
      if (needed) {
        $("identity-hint").textContent = firstTime ? "Your account does not have an ID card number yet. Please add it now." : "Partners also confirm their ID card number.";
        show("identity-form", "Confirm who you are", "Kept encrypted. Only the administrator can see it, to check who you are.");
        return;
      }
      const businesses = await window.VB.api("/api/partners/mine");
      if (businesses.length > 1 && !next) {
        // Partners with several businesses choose which one to open.
        $("business-choices").replaceChildren(...businesses.map((business) => el("button", {
          type: "button", onclick: () => { location.href = `partner.html?business=${business.id}`; }
        }, business.business_name)));
        show("business-choices", "Choose a business", "Which business do you want to manage?");
        return;
      }
    }
    location.href = next || HOME[user.role];
  }

  onSubmit($("login-form"), async () => {
    remember($("login-form").elements.remember.checked);
    const { error } = await client.auth.signInWithPassword({ email: $("login-email").value.trim(), password: $("login-password").value });
    if (error?.code === "email_not_confirmed") { askToConfirm($("login-email").value.trim(), false); return; }
    if (error) throw error;
    await enter();
  });

  $("forgot").addEventListener("click", () => {
    $("forgot-email").value = $("login-email").value;
    show("forgot-form", "Forgot password?", "Enter your email address: we will send you a link to choose a new password.");
  });
  $("forgot-back").addEventListener("click", showLogin);
  onSubmit($("forgot-form"), async () => {
    const { error } = await client.auth.resetPasswordForEmail($("forgot-email").value.trim(), { redirectTo: linkTo("login.html") });
    if (error) throw error;
    popup("Check your emails", "If an account exists with this address, a link has just been sent.");
    notice("info", el("p", {}, "If an account exists with this address, a link has just been sent."), mailbox());
  });

  onSubmit($("password-form"), async () => {
    const { error } = await client.auth.updateUser({ password: $("new-password").value });
    if (error) throw error;
    saved();
    await enter();
  });

  onSubmit($("identity-form"), async () => {
    await server("/api/identity", "POST", { idCard: $("identity-number").value });
    saved();
    await enter();
  });
  $("identity-leave").addEventListener("click", () => window.VB.logout());

  // Just arrived from the sign-up page.
  let created = null;
  let toConfirm = false;
  try {
    created = sessionStorage.getItem("vb-created");
    toConfirm = sessionStorage.getItem("vb-confirm") === "yes";
    sessionStorage.removeItem("vb-created");
    sessionStorage.removeItem("vb-confirm");
  } catch { /* no message */ }
  if (created) {
    $("login-email").value = created;
    $("login-password").focus();
    if (toConfirm) {
      askToConfirm(created, true);
      popup("Check your emails", "We sent you a link to confirm your account.");
    } else popup("Your information has been saved.", "Sign in to open your account.");
  }

  (async () => {
    const { data } = await client.auth.getSession();
    history.replaceState(null, "", location.pathname + location.search); // removes the link's secrets from the address bar
    if (link.error) {
      showLogin();
      notice("error", "This link has expired or was already used. Ask for a new one.");
    } else if (data.session && link.type === "recovery") {
      show("password-form", "Choose a new password", "Then you will be signed in.");
    } else if (data.session) {
      if (link.type === "signup") {
        // The person has just clicked the link in the confirmation email.
        notice("info", el("strong", {}, "Your email address is confirmed."), el("p", {}, "Thank you! Your account is opening..."));
        await new Promise((done) => setTimeout(done, 2500));
      }
      try { await enter(); } catch (error) { showLogin(); notice("error", error.message); }
    }
  })();
})();
