"use strict";

// Write the address of your pages between the quotes. A link stays switched off while it is empty.
// For WhatsApp: https://wa.me/ followed by the number with 237, for example https://wa.me/2376XXXXXXXX
const SOCIAL = {
  facebook: "",
  whatsapp: "",
  instagram: ""
};

for (const box of document.querySelectorAll("[data-social]")) {
  const address = SOCIAL[box.dataset.social];
  if (/^https:\/\//.test(address)) {
    const link = window.VB.el("a", { href: address, target: "_blank", rel: "noopener" });
    link.append(...box.childNodes);
    box.replaceWith(link);
  } else {
    box.append(window.VB.el("span", { class: "vb-tag" }, "Coming soon"));
  }
}
