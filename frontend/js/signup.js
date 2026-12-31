"use strict";

// Sign-up page.
(() => {
  const { el, readImage, lang } = window.VB;
  const { client, remember } = window.VB_DB;
  const { onSubmit, notice, linkTo } = window.VB_AUTH;
  const $ = (id) => document.getElementById(id);
  const form = $("register-form");

  // Why the person was sent here.
  const wanted = new URLSearchParams(location.search).get("next");
  if (wanted) {
    notice("info", el("strong", {}, wanted.startsWith("reserve") ? "To book a visit, create your account first."
      : /^(comments|destination\.)/.test(wanted) ? "To give your opinion, create your account first."
        : wanted.includes("chat=") ? "To talk to the assistant, create your account first." : "To see this page, create your account first."));
  }

  // ---- Picture ----
  let picture = null;
  $("register-picture").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      picture = await readImage(file, 256, true);
      $("picture-preview").src = picture;
      $("picture-preview").hidden = false;
      $("picture-empty").hidden = true;
      $("register-status").textContent = "";
    } catch (error) {
      $("register-status").textContent = error.message;
    }
  });

  // ---- Businesses ----
  const businessList = $("business-list");
  let rows = 0;
  function addBusiness() {
    if (businessList.children.length >= 10) return;
    const row = $("business-template").content.cloneNode(true).firstElementChild;
    rows++;
    for (const [index, field] of [".business-name", ".business-type"].entries()) {
      row.querySelector(field).id = `business-${rows}-${index}`;
      row.querySelectorAll("label")[index].htmlFor = `business-${rows}-${index}`;
    }
    row.querySelector(".remove-business").addEventListener("click", () => row.remove());
    businessList.append(row);
    return row;
  }
  $("add-business").addEventListener("click", () => addBusiness()?.querySelector("input").focus());
  function showRole() {
    const isPartner = $("role-partner").checked;
    $("partner-fields").hidden = !isPartner;
    $("guide-hint").hidden = !$("role-guide").checked;
    if (!isPartner) businessList.replaceChildren();
    else if (!businessList.children.length) addBusiness();
  }
  document.querySelectorAll('input[name="role"]').forEach((input) => input.addEventListener("change", showRole));
  const asked = new URLSearchParams(location.search).get("role");
  if (["guide", "partner"].includes(asked)) $(`role-${asked}`).checked = true;
  showRole();

  // ---- Send ----
  onSubmit(form, async () => {
    const role = form.elements.role.value;
    const email = $("register-email").value.trim();
    const password = $("register-password").value;
    // A guide is a partner whose only service is guiding, under their own name.
    const businesses = role === "guide" ? [{ name: $("register-name").value.trim(), type: "Guide" }] : [...businessList.children].map((row) => ({
      name: row.querySelector(".business-name").value.trim(), type: row.querySelector(".business-type").value
    }));
    if (!picture) throw new Error("Please add your picture.");
    if (password !== $("confirm-password").value) throw new Error("Passwords do not match.");
    if (new Set(password).size < 4 || password.toLowerCase() === email.toLowerCase()) throw new Error("Password is too easy to guess.");
    if (role === "partner" && !businesses.length) throw new Error("Add at least one business.");

    remember(true);
    const { data, error } = await client.auth.signUp({
      email, password,
      options: {
        emailRedirectTo: linkTo("login.html"),
        data: { full_name: $("register-name").value.trim(), phone: $("register-phone").value.trim(), role: role === "visitor" ? "tourist" : "partner", lang, ...(role === "visitor" ? {} : { businesses }) }
      }
    });
    if (error) throw error;
    // Supabase can answer "fine" for an address that already has an account, without saving the new password.
    if (data.user?.identities?.length === 0) throw new Error("An account with this email already exists.");
    // The picture is saved as soon as the account opens (login.js).
    try { localStorage.setItem("vb-picture", JSON.stringify({ email: email.toLowerCase(), picture })); } catch { /* it can be added later from the menu */ }
    // With a session, login.js opens the dashboard at once (partners first give their ID card number).
    // Without one, Supabase asks for the address to be confirmed with the link sent by email.
    if (!data.session) {
      // Somebody else (the administrator, for example) was signed in here: their dashboard must not open instead.
      await client.auth.signOut({ scope: "local" });
      try { sessionStorage.setItem("vb-created", email); sessionStorage.setItem("vb-confirm", "yes"); } catch { /* the sign-in page opens without the message */ }
    }
    location.href = linkTo("login.html");
  });
})();
