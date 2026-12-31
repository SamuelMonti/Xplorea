"use strict";

// The exact folder of the map pins: Leaflet can guess it wrongly when its style arrives late.
if (window.L) L.Icon.Default.imagePath = "vendor/leaflet/images/";

const { t, api, el } = window.VB;
const BERT0UA_CENTER = [4.5779, 13.6846];
const BERT0UA_ZOOM = 13;

const elements = {
  searchForm: document.getElementById("site-search-form"),
  searchInput: document.getElementById("site-search"),
  filters: document.getElementById("category-filters"),
  siteList: document.getElementById("site-list"),
  siteCount: document.getElementById("site-count"),
  sitesEmpty: document.getElementById("sites-empty"),
  recommendForm: document.getElementById("recommend-form"),
  interest: document.getElementById("interest-select"),
  budget: document.getElementById("budget-select"),
  duration: document.getElementById("duration-select"),
  recommendFeedback: document.getElementById("recommend-feedback"),
  sortButton: document.getElementById("sort-button"),
  locateButton: document.getElementById("locate-button"),
  chatLauncher: document.getElementById("chat-launcher"),
  chatPanel: document.getElementById("chat-panel"),
  chatClose: document.getElementById("chat-close"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatMessages: document.getElementById("chat-messages"),
  mapPanel: document.querySelector(".map-panel"),
  pinButton: document.getElementById("pin-button")
};

let sites = [];
let selectedCategory = "all";
let recommendationOrder = [];
let sortByName = false;
let routeLayer = null;
let userMarker = null;
let map;
const siteMarkers = new Map();

const routeStatus = document.createElement("div");
routeStatus.className = "map-location-pill";
routeStatus.setAttribute("role", "status");
routeStatus.hidden = true;
routeStatus.style.top = "60px";
routeStatus.style.maxWidth = "calc(100% - 36px)";
routeStatus.style.whiteSpace = "normal";
elements.mapPanel.append(routeStatus);

function setRouteStatus(message, isError = false) {
  routeStatus.textContent = message;
  routeStatus.hidden = !message;
  routeStatus.style.color = isError ? "#a33b35" : "";
  routeStatus.style.borderColor = isError ? "#e8b8b4" : "";
}

function initializeMap() {
  if (!window.L) {
    throw new Error("Leaflet did not load.");
  }

  map = L.map("map").setView(BERT0UA_CENTER, BERT0UA_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  map.on("click", ({ latlng }) => { if (choosingPin) setPin(latlng.wrap()); });
}

function hasCoordinates(site) {
  if (site.latitude === null || site.longitude === null) return false;
  const latitude = Number(site.latitude);
  const longitude = Number(site.longitude);

  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= -90
    && latitude <= 90
    && longitude >= -180
    && longitude <= 180;
}

// Businesses have ids like "partner-3"; sites have plain numbers.
const isPartner = (site) => String(site.id).startsWith("partner-");

function getCategory(site) {
  return String(site.category || "Other").trim();
}

function categoryMatches(site, category) {
  if (category === "all") return true;

  const value = getCategory(site).toLowerCase();

  if (category === "natural") {
    return value.includes("natural") || value.includes("nature");
  }
  if (category === "culture") {
    return value.includes("culture") || value.includes("heritage") || value.includes("histor");
  }
  if (category === "hotel") {
    return value.includes("hotel") || value.includes("lodg") || value.includes("accommodation");
  }
  if (category === "restaurant") {
    return value.includes("restaurant") || value.includes("food") || value.includes("cuisine");
  }
  if (category === "guide") {
    return value.includes("guide");
  }

  return value === category;
}

function getPrice(site) {
  const value = site.price ?? site.price_level;

  if (value === null || value === undefined || value === "") {
    return "Price not listed";
  }

  if (typeof value === "number" || (typeof value === "string" && /^\d+(\.\d+)?$/.test(value))) {
    return `${Number(value).toLocaleString()} FCFA`;
  }

  return String(value);
}

function getDuration(site) {
  if (site.duration === null || site.duration === undefined || site.duration === "") {
    return "Duration varies";
  }

  return typeof site.duration === "number"
    ? `${site.duration} hours`
    : String(site.duration);
}

function popupContent(site) {
  const container = document.createElement("div");
  container.className = "site-popup";

  if (site.image_url) {
    const image = document.createElement("img");
    image.src = String(site.image_url);
    image.alt = String(site.name || "Attraction");
    image.width = 180;
    image.height = 95;
    image.style.cssText = "display:block;width:180px;height:95px;object-fit:cover;border-radius:6px;margin-bottom:7px";
    image.addEventListener("error", () => image.remove(), { once: true });
    container.append(image);
  }

  const name = document.createElement("strong");
  name.translate = !site.name;
  name.textContent = String(site.name || "Unnamed place");
  container.append(name);

  const price = document.createElement("div");
  price.textContent = getPrice(site);
  container.append(price);

  const details = document.createElement("button");
  details.type = "button";
  details.className = "view-map-button";
  details.textContent = "Details & book";
  details.addEventListener("click", () => openDetails(site));
  container.append(details);

  return container;
}

function addSiteMarker(site) {
  if (!hasCoordinates(site)) return;

  const marker = L.marker([Number(site.latitude), Number(site.longitude)])
    .addTo(map)
    .bindPopup(popupContent(site));

  marker.on("click", () => { countView(site); showTrip(site); });
  siteMarkers.set(String(site.id), marker);
}

// Opens the map wide enough to see every place at once. The top is kept free for the buttons over the map.
function showAllPlaces() {
  if (!siteMarkers.size || routeLayer || pin) return;
  map.invalidateSize({ animate: false });
  map.fitBounds(L.latLngBounds([...siteMarkers.values()].map((marker) => marker.getLatLng())), {
    paddingTopLeft: [28, 88], paddingBottomRight: [28, 34], maxZoom: BERT0UA_ZOOM, animate: false
  });
}

function createCard(site) {
  const card = document.createElement("article");
  card.className = "site-card";
  card.dataset.siteId = String(site.id);

  const imageContainer = document.createElement("div");
  imageContainer.className = "site-card-image";

  if (site.image_url) {
    const image = document.createElement("img");
    image.src = String(site.image_url);
    image.alt = String(site.name || "Attraction");
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    imageContainer.append(image);
  }

  const content = document.createElement("div");
  content.className = "site-card-content";

  const category = document.createElement("p");
  category.className = "site-card-category";
  category.textContent = getCategory(site);

  const title = document.createElement("h3");
  title.className = "site-card-title";
  title.translate = !site.name;
  title.textContent = String(site.name || "Unnamed place");

  const rating = document.createElement("div");
  rating.className = "site-card-rating";

  const ratingValue = Number(site.rating ?? site.average_rating);
  if (Number.isFinite(ratingValue) && ratingValue >= 0 && ratingValue <= 5) {
    const stars = document.createElement("span");
    stars.className = "stars";
    stars.setAttribute("aria-label", `${ratingValue.toFixed(1)} out of 5 stars`);
    stars.textContent = `${"★".repeat(Math.round(ratingValue))}${"☆".repeat(5 - Math.round(ratingValue))}`;

    const number = document.createElement("span");
    number.textContent = ratingValue.toFixed(1);

    rating.append(stars, number);
  } else {
    rating.textContent = "Not yet rated";
  }

  const metadata = document.createElement("div");
  metadata.className = "site-card-meta";

  const price = document.createElement("span");
  price.textContent = getPrice(site);

  const duration = document.createElement("span");
  duration.textContent = getDuration(site);

  metadata.append(price, duration);

  const actions = document.createElement("div");
  actions.className = "site-card-actions";

  const viewButton = document.createElement("button");
  viewButton.className = "view-map-button";
  viewButton.type = "button";
  viewButton.dataset.action = "view";
  viewButton.dataset.siteId = String(site.id);
  viewButton.textContent = "Map";

  const routeButton = document.createElement("button");
  routeButton.className = "route-button";
  routeButton.type = "button";
  routeButton.dataset.action = "route";
  routeButton.dataset.siteId = String(site.id);
  routeButton.textContent = "Route";
  routeButton.disabled = !hasCoordinates(site);
  if (routeButton.disabled) {
    routeButton.title = "This place has no valid map coordinates.";
  }

  const detailsButton = document.createElement("button");
  detailsButton.className = "contact-button";
  detailsButton.type = "button";
  detailsButton.dataset.action = "details";
  detailsButton.dataset.siteId = String(site.id);
  detailsButton.textContent = "Details & book";

  actions.append(detailsButton, viewButton, routeButton);
  content.append(category, title, rating, metadata, actions);
  card.append(imageContainer, content);

  return card;
}

function getVisibleSites() {
  const query = elements.searchInput.value.trim().toLocaleLowerCase();

  return sites.filter((site) => {
    if (!categoryMatches(site, selectedCategory)) return false;
    if (!query) return true;

    const searchableText = [
      site.name,
      site.category,
      site.description,
      site.history
    ].filter(Boolean).join(" ").toLocaleLowerCase();

    return searchableText.includes(query);
  });
}

function renderSites() {
  const visibleSites = getVisibleSites();

  if (sortByName) {
    visibleSites.sort((first, second) =>
      String(first.name || "").localeCompare(String(second.name || ""))
    );
  } else if (recommendationOrder.length > 0) {
    const rank = new Map(recommendationOrder.map((id, index) => [id, index]));
    visibleSites.sort((first, second) => {
      const firstRank = rank.get(String(first.id)) ?? Number.MAX_SAFE_INTEGER;
      const secondRank = rank.get(String(second.id)) ?? Number.MAX_SAFE_INTEGER;
      return firstRank - secondRank;
    });
  }

  elements.siteCount.textContent = String(visibleSites.length);
  elements.siteList.replaceChildren();
  elements.sitesEmpty.hidden = visibleSites.length !== 0;

  for (const site of visibleSites) {
    elements.siteList.append(createCard(site));
  }
}

function showSiteLoadError(message) {
  elements.siteList.replaceChildren();

  const error = document.createElement("p");
  error.className = "loading-state";
  error.setAttribute("role", "alert");
  error.textContent = message;
  elements.siteList.append(error);

  elements.siteCount.textContent = "0";
  elements.sitesEmpty.hidden = true;
}

async function loadSites() {
  try {
    const result = await api("/api/sites");
    if (!Array.isArray(result)) {
      throw new Error("The sites service returned an unexpected response.");
    }

    sites = result;
    for (const site of sites) addSiteMarker(site);
    showAllPlaces();
    renderSites();
  } catch (error) {
    console.error("Could not load tourist sites:", error);
    showSiteLoadError(
      "Could not load places. Please refresh the page."
    );
  }
}

function setSelectedCategory(category) {
  selectedCategory = category;

  for (const button of elements.filters.querySelectorAll("[data-category]")) {
    const active = button.dataset.category === category;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  renderSites();
}

function focusSite(site) {
  if (!hasCoordinates(site)) {
    setRouteStatus("This place has no valid map coordinates.", true);
    return;
  }

  countView(site);
  showMapOnPhone();
  const marker = siteMarkers.get(String(site.id));
  map.setView([Number(site.latitude), Number(site.longitude)], 15);

  if (marker) marker.openPopup();
  showTrip(site);
}

function parseDurationHours(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;

  const text = String(value).toLowerCase();
  if (text.includes("half day")) return 4;
  if (text.includes("full day")) return 8;
  if (text.includes("multi-day") || text.includes("multi day")) return 24;

  const amount = Number(text.match(/\d+(\.\d+)?/)?.[0]);
  if (!Number.isFinite(amount)) return null;
  if (text.includes("min")) return amount / 60;
  if (text.includes("day")) return amount * 8;

  return amount;
}

function getBudgetTier(site) {
  const value = site.price_level ?? site.price;

  if (value === null || value === undefined || value === "") return null;

  const text = String(value).toLowerCase();
  if (text.includes("low") || text.includes("free") || text.includes("budget")) return 1;
  if (text.includes("medium") || text.includes("moderate")) return 2;
  if (text.includes("high") || text.includes("premium") || text.includes("luxury")) return 3;

  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;

  if (amount <= 3) return Math.max(1, amount);
  if (amount <= 5000) return 1;
  if (amount <= 20000) return 2;
  return 3;
}

function scoreSite(site, interest, budget, availableHours) {
  let score = 0;
  const category = getCategory(site).toLowerCase();
  const description = String(site.description || "").toLowerCase();
  const history = String(site.history || "").toLowerCase();
  const searchableText = `${category} ${description} ${history}`;

  const interestKeywords = {
    nature: ["natural", "nature", "park", "wildlife", "forest", "waterfall"],
    culture: ["culture", "cultural", "heritage", "history", "market", "cave"],
    adventure: ["adventure", "hiking", "trek", "cave", "wildlife"],
    relaxation: ["relax", "lake", "beach", "quiet", "scenic"],
    food: ["food", "restaurant", "market", "cuisine", "local"]
  };

  if (interest) {
    const keywords = interestKeywords[interest] || [interest];
    score += keywords.some((keyword) => searchableText.includes(keyword)) ? 4 : 0;
  }

  if (budget) {
    const targetTier = { low: 1, medium: 2, high: 3 }[budget];
    const siteTier = getBudgetTier(site);
    if (siteTier !== null) {
      score += siteTier <= targetTier ? 2 : -1;
    }
  }

  if (availableHours !== null) {
    const siteHours = parseDurationHours(site.duration);
    if (siteHours !== null) {
      score += siteHours <= availableHours ? 2 : -2;
    }
  }

  return score;
}

function handleRecommendations(event) {
  event.preventDefault();

  if (sites.length === 0) {
    elements.recommendFeedback.textContent = "Places aren’t available yet. Check the backend connection and try again.";
    return;
  }

  const interest = elements.interest.value;
  const budget = elements.budget.value;
  const durationChoice = elements.duration.value;
  const availableHours = {
    short: 3,
    "half-day": 5,
    "full-day": 10,
    "multi-day": 48
  }[durationChoice] ?? null;

  const recommendations = sites
    .map((site) => ({
      site,
      score: scoreSite(site, interest, budget, availableHours)
    }))
    .sort((first, second) =>
      second.score - first.score
      || String(first.site.name || "").localeCompare(String(second.site.name || ""))
    )
    .slice(0, 3);

  recommendationOrder = recommendations.map(({ site }) => String(site.id));
  elements.searchInput.value = "";
  setSelectedCategory("all");

  const names = recommendations.map(({ site }) => String(site.name || "Unnamed place"));
  elements.recommendFeedback.textContent = `Top picks for you: ${names.join(" · ")}`;
}

// ---- Distance and time ----
// The trip starts from the visitor's pin, else their GPS position, else the centre of Bertoua.
let pin = null;
let choosingPin = false;
let gps = null;
let gpsFailedAt = 0;
let selectedSite = null;
let tripNumber = 0;

const formatDistance = (meters) => `${(meters / 1000).toFixed(1)} km`;
function formatTime(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}

// The browser asks the visitor first. While they have not answered, the page goes on without it.
function askPosition(patience) {
  if (gps && Date.now() - gps.at < 60000) return Promise.resolve(gps);
  if (!navigator.geolocation) return Promise.reject(Object.assign(new Error("Your browser does not support GPS location."), { code: 0 }));
  const answer = new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      gps = { latitude: coords.latitude, longitude: coords.longitude, at: Date.now() };
      gpsFailedAt = 0;
      showUser();
      resolve(gps);
    }, (error) => { gpsFailedAt = Date.now(); reject(error); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });
  const late = new Promise((_, reject) => { setTimeout(() => reject(Object.assign(new Error("late"), { code: 3 })), patience); });
  answer.then(() => { if (selectedSite && !pin && tripFrom === "the centre of Bertoua") showTrip(selectedSite); }, () => {});
  return Promise.race([answer, late]);
}
let tripFrom = "";

function showUser() {
  if (userMarker) map.removeLayer(userMarker);
  userMarker = L.circleMarker([gps.latitude, gps.longitude], {
    radius: 7, color: "#ffffff", weight: 2, fillColor: "#237a55", fillOpacity: 1
  }).addTo(map).bindPopup("Your location");
}

async function startOfTrip() {
  if (pin) return { ...pin.getLatLng(), from: "your pin" };
  if (Date.now() - gpsFailedAt > 60000) {
    try {
      const { latitude, longitude } = await askPosition(6000);
      return { lat: latitude, lng: longitude, from: "your position" };
    } catch { /* no position: start from the town */ }
  }
  return { lat: BERT0UA_CENTER[0], lng: BERT0UA_CENTER[1], from: "the centre of Bertoua" };
}

function sayTrip(message, isError = false) {
  setRouteStatus(message, isError);
  document.getElementById("details-trip").textContent = message;
}

// Shows the road, its length and the time by car.
async function showTrip(site, button = null) {
  selectedSite = site;
  const number = ++tripNumber;
  if (routeLayer) { map.removeLayer(routeLayer); routeLayer = null; }
  if (!hasCoordinates(site)) {
    sayTrip("This place has no valid map coordinates.", true);
    return;
  }

  sayTrip("Calculating the distance and time...");
  if (button) button.disabled = true;
  try {
    const start = await startOfTrip();
    if (number !== tripNumber) return;
    tripFrom = start.from;
    const end = L.latLng(Number(site.latitude), Number(site.longitude));
    try {
      const response = await fetch(`https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`,
        { signal: AbortSignal.timeout(12000) });
      const result = await response.json();
      const road = result.routes?.[0];
      if (!response.ok || result.code !== "Ok" || !road?.geometry) throw new Error("No route");
      if (number !== tripNumber) return;
      routeLayer = L.geoJSON(road.geometry, { style: { color: "#237a55", weight: 5, opacity: 0.85 } }).addTo(map);
      map.fitBounds(routeLayer.getBounds().extend(end), { padding: [45, 45], maxZoom: 15 });
      sayTrip(`${site.name}: ${formatDistance(road.distance)} · ${formatTime(road.duration)} by car, from ${start.from}`);
    } catch (error) {
      if (number !== tripNumber) return;
      console.error("Could not calculate the road:", error);
      sayTrip(`${site.name}: ${formatDistance(end.distanceTo(start))} in a straight line from ${start.from}. The time by road is not available right now.`);
    }
  } finally {
    if (button) button.disabled = false;
  }
}

function showMapOnPhone() {
  if (matchMedia("(max-width: 760px)").matches) elements.mapPanel.scrollIntoView({ block: "start" });
}

async function locateUser() {
  gpsFailedAt = 0;
  setRouteStatus("Finding you...");
  try {
    const { latitude, longitude } = await askPosition(15000);
    map.setView([latitude, longitude], 15);
    userMarker.openPopup();
    setRouteStatus("");
  } catch (error) {
    setRouteStatus(error.code === 0 ? error.message
      : error.code === 1 ? "Location access was denied. Allow it in your browser, or use Add pin."
        : error.code === 3 ? "Getting your location took too long. Please try again."
          : "Your current location could not be determined.", true);
  }
}

// ---- The visitor's own starting point ----
function choosePin(active) {
  choosingPin = active;
  elements.pinButton.setAttribute("aria-pressed", String(active));
  elements.mapPanel.classList.toggle("is-choosing", active);
  elements.pinButton.textContent = active ? "Cancel" : pin ? "Remove pin" : "Add pin";
}

function setPin(position) {
  pin = L.marker(position, { draggable: true, title: "Your starting point" }).addTo(map).bindPopup("Your starting point");
  pin.on("dragend", () => { if (selectedSite) showTrip(selectedSite); });
  choosePin(false);
  if (selectedSite) showTrip(selectedSite);
  else setRouteStatus("Pin placed. Now click a place to see the distance and the time.");
}

elements.pinButton.addEventListener("click", () => {
  if (pin) {
    pin.remove();
    pin = null;
    choosePin(false);
    if (selectedSite) showTrip(selectedSite); else setRouteStatus("");
  } else {
    choosePin(!choosingPin);
    setRouteStatus(choosingPin ? "Click the map where your trip starts." : "");
  }
});

function setChatOpen(isOpen) {
  elements.chatPanel.classList.toggle("is-open", isOpen);
  elements.chatPanel.setAttribute("aria-hidden", String(!isOpen));
  elements.chatLauncher.setAttribute("aria-expanded", String(isOpen));

  if (isOpen) elements.chatInput.focus();
}

function appendChatMessage(message, sender, translate = false) {
  const bubble = document.createElement("div");
  bubble.className = `chat-message chat-message-${sender}`;
  bubble.translate = translate;
  bubble.textContent = message;
  elements.chatMessages.append(bubble);
  elements.chatMessages.scrollTop = elements.chatMessages.scrollHeight;
  return bubble;
}

async function sendChatMessage(event) {
  event.preventDefault();

  const message = elements.chatInput.value.trim();
  if (!message) return;

  appendChatMessage(message, "user");
  elements.chatInput.value = "";

  const sendButton = elements.chatForm.querySelector('button[type="submit"]');
  sendButton.disabled = true;

  try {
    const result = await api("/api/chat", "POST", { message, lang: window.VB.lang });
    const answer = result.answer ?? result.reply;

    if (typeof answer !== "string" || !answer.trim()) {
      throw new Error("The chat service returned no answer.");
    }

    appendChatMessage(answer, "ai");
  } catch (error) {
    console.error("Could not send chat message:", error);
    appendChatMessage(
      "I couldn't reach the chat service just now. Please try again in a moment.",
      "ai",
      true
    );
  } finally {
    sendButton.disabled = false;
    elements.chatInput.focus();
  }
}

elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderSites();
});

elements.searchInput.addEventListener("input", renderSites);

elements.filters.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (button) setSelectedCategory(button.dataset.category);
});

elements.siteList.addEventListener("click", (event) => {
  const actionButton = event.target.closest("button[data-action]");
  if (actionButton) {
    const site = sites.find((item) => String(item.id) === actionButton.dataset.siteId);
    if (!site) return;

    if (actionButton.dataset.action === "route") {
      countView(site);
      showMapOnPhone();
      showTrip(site, actionButton);
    } else if (actionButton.dataset.action === "details") {
      openDetails(site);
    } else {
      focusSite(site);
    }
    return;
  }

  const card = event.target.closest(".site-card");
  if (card) {
    const site = sites.find((item) => String(item.id) === card.dataset.siteId);
    if (site) focusSite(site);
  }
});

elements.recommendForm.addEventListener("submit", handleRecommendations);

elements.sortButton.addEventListener("click", () => {
  sortByName = !sortByName;
  recommendationOrder = [];
  renderSites();
});

document.querySelectorAll("[data-nav-filter]").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll("[data-nav-filter]").forEach((other) => other.classList.toggle("nav-link-active", other === link));
    setSelectedCategory(link.dataset.navFilter);
  });
});

elements.locateButton.addEventListener("click", locateUser);
elements.chatLauncher.addEventListener("click", () => setChatOpen(true));
elements.chatClose.addEventListener("click", () => setChatOpen(false));
elements.chatForm.addEventListener("submit", sendChatMessage);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setChatOpen(false);
});

// ---- Reviews ----
const reviewUi = Object.fromEntries(["dialog", "title", "count", "list"].map((name) => [name, document.getElementById(`reviews-${name}`)]));
const reviewForm = document.getElementById("review-form");
const reviewComment = document.getElementById("review-comment");
const reviewSubmit = document.getElementById("review-submit");
const reviewStatus = document.getElementById("review-status");
let reviewedSite = null;

function showReviews(reviews) {
  reviewUi.count.textContent = `${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`;
  reviewUi.list.replaceChildren(...reviews.map((review) => el("li", {},
    el("strong", { translate: "no" }, review.mine ? t("You") : review.author), " ",
    el("span", { class: "stars", role: "img", "aria-label": `${review.rating} out of 5 stars` }, "★".repeat(review.rating) + "☆".repeat(5 - review.rating)), " ",
    el("time", {}, new Date(review.created_at).toLocaleDateString(window.VB.lang)),
    review.comment ? el("p", { translate: "no" }, review.comment) : null)));
  if (!reviews.length) reviewUi.list.append(el("li", {}, "No reviews yet. Be the first!"));

  const mine = reviews.find((review) => review.mine);
  reviewSubmit.textContent = mine ? "Update my review" : "Send my review";
  return mine;
}

async function openReviews(site) {
  const role = window.VB_USER?.role;
  reviewedSite = site;
  reviewForm.reset();
  reviewForm.hidden = role !== "tourist";
  document.getElementById("review-guest").hidden = role === "tourist";
  document.getElementById("review-sign-in").hidden = Boolean(role);
  document.getElementById("review-guest-text").textContent = role
    ? "Only user accounts can write reviews here." : "Sign in as a user to write a review.";
  reviewUi.title.textContent = site.name;
  reviewUi.count.textContent = "";
  reviewUi.list.replaceChildren(el("li", {}, "Loading reviews..."));
  reviewStatus.textContent = "";
  reviewUi.dialog.showModal();

  try {
    const { reviews } = await api(`/api/sites/${site.id}/reviews`);
    if (reviewedSite !== site) return;
    const mine = showReviews(reviews);
    if (mine) {
      reviewForm.elements.rating.value = String(mine.rating);
      reviewComment.value = mine.comment;
    }
  } catch (error) {
    reviewUi.list.replaceChildren(el("li", {}, error.message));
  }
}

reviewForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const site = reviewedSite;
  const rating = Number(reviewForm.elements.rating.value);
  if (!rating) {
    reviewStatus.textContent = "Please choose a number of stars.";
    return;
  }
  reviewSubmit.disabled = true;
  try {
    const { reviews } = await api(`/api/sites/${site.id}/reviews`, "POST", { rating, comment: reviewComment.value });
    showReviews(reviews);
    reviewStatus.textContent = "Thank you! Your review is online.";
    const updated = await api(`/api/sites/${site.id}`);
    sites = sites.map((item) => (item.id === site.id ? updated : item));
    renderSites();
  } catch (error) {
    reviewStatus.textContent = error.message;
  } finally {
    reviewSubmit.disabled = false;
  }
});

// ---- Contact and view counters ----
const contactDialog = document.getElementById("contact-dialog");
const seen = new Set();

// These feed the partner's figures. A failure must never disturb the visitor.
function count(site, action) {
  if (!isPartner(site) || seen.has(`${action}${site.id}`)) return;
  seen.add(`${action}${site.id}`);
  api(`/api/partners/${site.id.slice(8)}/${action}`, "POST").catch(() => {});
}
const countView = (site) => count(site, "view");

function openContact(site) {
  countView(site);
  let digits = String(site.phone || "").replace(/\D/g, "").replace(/^00/, "");
  if (/^[26]\d{8}$/.test(digits)) digits = `237${digits}`; // Cameroon number without the country code

  document.getElementById("contact-title").textContent = site.name;
  document.getElementById("contact-text").textContent = digits
    ? "Contact this business directly." : "This business has not added a phone number yet.";
  document.getElementById("contact-phone").textContent = digits ? site.phone : "";
  document.getElementById("contact-actions").hidden = !digits;
  document.getElementById("contact-whatsapp").href = `https://wa.me/${digits}`;
  document.getElementById("contact-call").href = `tel:+${digits}`;
  document.getElementById("contact-actions").onclick = (event) => {
    if (event.target.closest("a")) count(site, "contact");
  };
  contactDialog.showModal();
}

// ---- Details and booking ----
const detailsDialog = document.getElementById("details-dialog");
const requestForm = document.getElementById("request-form");
const requestStatus = document.getElementById("request-status");
let detailedSite = null;

function openDetails(site) {
  detailedSite = site;
  countView(site);
  const field = (name) => document.getElementById(`details-${name}`);
  const action = (label, style, onclick) => el("button", { class: `vb-button ${style}`, type: "button", onclick }, label);
  field("title").textContent = site.name;
  field("category").textContent = getCategory(site);
  field("image").hidden = !site.image_url;
  if (site.image_url) field("image").src = site.image_url;
  field("text").textContent = site.description || "";
  field("price").textContent = getPrice(site);
  requestForm.hidden = true;
  requestForm.reset();
  requestStatus.textContent = "";
  field("actions").replaceChildren(
    action("Book", "", () => book(site)),
    action(`Reviews (${site.review_count || 0})`, "vb-button-plain", () => { detailsDialog.close(); openReviews(site); }),
    isPartner(site) ? action("Contact", "vb-button-plain", () => { detailsDialog.close(); openContact(site); })
      : el("a", { class: "vb-button vb-button-plain", href: `destination.html?slug=${site.slug}` }, "Learn more"),
    hasCoordinates(site) ? el("a", {
      class: "vb-button vb-button-plain", target: "_blank", rel: "noopener noreferrer",
      href: `https://www.google.com/maps/dir/?api=1&destination=${site.latitude},${site.longitude}`
    }, "Route in Google Maps") : null);
  detailsDialog.showModal();
  detailsDialog.scrollTop = 0;
  showTrip(site);
}

// Sites have planned visits with a guide; partners receive a request and answer it.
function book(site) {
  const page = isPartner(site) ? `tourist.html?site=${site.id}` : `reserve.html?slug=${site.slug}`;
  if (!window.VB_USER) {
    detailsDialog.close();
    window.VB.askForAccount(page);
  } else if (isPartner(site)) {
    const day = (add) => new Date(Date.now() + 3600000 + add * 86400000).toISOString().slice(0, 10); // Cameroon time
    const date = document.getElementById("request-date");
    [date.min, date.max] = [day(0), day(365)];
    document.getElementById("request-phone").value ||= window.VB_USER.phone || "";
    requestForm.hidden = false;
    requestForm.scrollIntoView({ block: "nearest" });
    date.focus();
  } else {
    location.href = page;
  }
}

requestForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = requestForm.querySelector("button");
  button.disabled = true;
  requestStatus.textContent = "Please wait...";
  try {
    await window.VB.rpc("request_business", {
      p_business: Number(detailedSite.id.slice(8)), p_date: document.getElementById("request-date").value,
      p_people: Number(document.getElementById("request-people").value), p_phone: document.getElementById("request-phone").value.trim(),
      p_note: document.getElementById("request-note").value.trim()
    });
    detailsDialog.close();
    window.VB.popup("Your booking has been sent.", "The partner will answer it. Follow it in My bookings.");
  } catch (error) {
    requestStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

// ---- The signed-in person ----
function showMe() {
  const user = window.VB_USER;
  document.getElementById("my-strip").hidden = !user;
  if (!user) return;
  document.getElementById("my-picture").replaceChildren(window.VB.avatar(user));
  document.getElementById("my-name").textContent = user.name;
}
document.addEventListener("vb-user", showMe);
showMe();

// On phones the map comes first: the person's profile goes above it (this column is drawn from the bottom up).
const onPhone = matchMedia("(max-width: 760px)");
function placeProfile() {
  const strip = document.getElementById("my-strip");
  if (onPhone.matches) document.getElementById("explore").append(strip);
  else document.querySelector(".explore-panel").prepend(strip);
}
onPhone.addEventListener("change", placeProfile);
placeProfile();

for (const dialog of [reviewUi.dialog, contactDialog, detailsDialog]) {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-close-dialog]")) dialog.close();
  });
}

// Someone who wanted to talk to the assistant on the welcome page finds it open here, with their question.
const arrival = new URLSearchParams(location.search);
if (arrival.has("chat")) {
  elements.chatInput.value = (arrival.get("q") || "").slice(0, 500);
  setChatOpen(true);
}

// Links from the home page can ask for one category.
const wantedCategory = new URLSearchParams(location.search).get("category");
if ([...elements.filters.querySelectorAll("[data-category]")].some((chip) => chip.dataset.category === wantedCategory)) {
  setSelectedCategory(wantedCategory);
  elements.sitesEmpty.hidden = true;
}

try {
  initializeMap();
  loadSites().then(() => {
    const wanted = new URLSearchParams(location.search).get("site");
    const site = sites.find((item) => String(item.id) === wanted);
    if (site) openDetails(site);
  });
} catch (error) {
  console.error("Could not initialize the map:", error);
  showSiteLoadError("The map could not be loaded. Check your internet connection.");
}