"use strict";

// Soft fade-in when a page opens and when sections come into view.
// Without this script, or if the person prefers less motion, everything is simply visible.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-shown");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -6% 0px" });

  const TARGETS = "[data-vb-reveal], [data-vb-reveal-each] > *";
  function watch(node) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const items = [...node.querySelectorAll(TARGETS)];
    if (node.matches(TARGETS)) items.push(node);
    for (const item of items) {
      if (item.classList.contains("vb-reveal")) continue;
      const position = item.parentElement?.matches("[data-vb-reveal-each]") ? [...item.parentElement.children].indexOf(item) : 0;
      item.style.setProperty("--vb-delay", `${Math.min(position % 6, 5) * 70}ms`);
      item.classList.add("vb-reveal");
      observer.observe(item);
    }
  }
  watch(document.body);
  new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach(watch))).observe(document.body, { childList: true, subtree: true });
})();
