"use strict";

// ---- Slideshow: five images and texts, changing every 7 seconds ----
(() => {
  const SECONDS = 7;
  const images = [...document.querySelectorAll(".hero-image")];
  const texts = [...document.querySelectorAll(".hero-text")];
  const dots = [...document.querySelectorAll(".hero-dot")];
  const pause = document.getElementById("hero-pause");
  let current = 0;
  let timer = null;

  // Images after the first are only downloaded shortly before they are needed.
  function load(index) {
    const image = images[index];
    if (image.dataset.src) {
      image.src = image.dataset.src;
      delete image.dataset.src;
    }
  }

  function show(index) {
    current = index;
    load(index);
    load((index + 1) % images.length);
    for (const group of [images, texts, dots]) {
      group.forEach((item, position) => item.classList.toggle("is-active", position === index));
    }
    texts.forEach((item, position) => item.setAttribute("aria-hidden", String(position !== index)));
  }

  function play() {
    clearInterval(timer);
    timer = setInterval(() => show((current + 1) % images.length), SECONDS * 1000);
    pause.textContent = "❚❚";
    pause.setAttribute("aria-label", "Pause the slideshow");
  }

  function stop() {
    clearInterval(timer);
    timer = null;
    pause.textContent = "►";
    pause.setAttribute("aria-label", "Play the slideshow");
  }

  pause.addEventListener("click", () => (timer ? stop() : play()));
  dots.forEach((dot, index) => dot.addEventListener("click", () => {
    show(index);
    if (timer) play(); // gives the chosen image its full 7 seconds
  }));

  addEventListener("load", () => load(1));
  play();
})();

// ---- Search and planner ----
(() => {
  const searchInput = document.getElementById("search-input");
  const cards = [...document.querySelectorAll(".card")];
  const noResults = document.getElementById("no-results");

  document.getElementById("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = searchInput.value.trim().toLowerCase();
    let visible = 0;
    for (const card of cards) {
      card.hidden = Boolean(query) && !card.dataset.search.includes(query) && !card.textContent.toLowerCase().includes(query);
      if (!card.hidden) visible++;
    }
    noResults.hidden = visible > 0;
    document.getElementById("discover").scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("planner-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const interest = document.getElementById("interest-input").value.trim().toLowerCase();
    document.getElementById("planner-result").textContent =
      `Great choice! Start with our ${interest} ideas above, then check the map for places nearby.`;
  });
})();
