"use strict";

// Sign-up page.
(() => {
  const { el, readImage, lang } = window.VB;
  const { client, remember } = window.VB_DB;
  const { onSubmit, notice, linkTo } = window.VB_AUTH;
  const $ = (id) => document.getElementById(id);
  const form = $("register-form");

  if (new URLSearchParams(location.search).get("next")?.startsWith("reserve")) {
    notice("info", el("strong", {}, "To book a visit, create your account first."));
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
    if (!isPartner) businessList.replaceChildren();
    else if (!businessList.children.length) addBusiness();
  }
  document.querySelectorAll('input[name="role"]').forEach((input) => input.addEventListener("change", showRole));
  if (new URLSearchParams(location.search).get("role") === "partner") $("role-partner").checked = true;
  showRole();

  // ---- Send ----
  onSubmit(form, async () => {
    const role = form.elements.role.value;
    const email = $("register-email").value.trim();
    const password = $("register-password").value;
    const businesses = [...businessList.children].map((row) => ({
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
        data: { full_name: $("register-name").value.trim(), phone: $("register-phone").value.trim(), role: role === "partner" ? "partner" : "tourist", lang, ...(role === "partner" ? { businesses } : {}) }
      }
    });
    if (error) throw error;
    // Supabase can answer "fine" for an address that already has an account, without saving the new password.
    if (data.user?.identities?.length === 0) throw new Error("An account with this email already exists.");
    // The picture is saved at the first sign-in (login.js).
    try { localStorage.setItem("vb-picture", JSON.stringify({ email: email.toLowerCase(), picture })); } catch { /* it can be added later from the menu */ }
    // No session: the address must first be confirmed with the link sent by email.
    // Otherwise a session is opened at once: close it, so the person signs in on the next page.
    if (data.session) await client.auth.signOut({ scope: "local" });
    try { sessionStorage.setItem("vb-created", email); if (!data.session) sessionStorage.setItem("vb-confirm", "yes"); } catch { /* the sign-in page opens without the message */ }
    location.href = linkTo("login.html");
  });
})();
