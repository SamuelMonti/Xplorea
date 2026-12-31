// The exact folder of the map pins: Leaflet can guess it wrongly when its style arrives late.
if (window.L) L.Icon.Default.imagePath = "vendor/leaflet/images/";

const { api: apiRequest } = window.VB;

let businesses = [];
let currentPartnerId = null;
let currentPartner = null;
let dashboardMap = null;
let partnerMap = null;
let partnerMarker = null;
let dashboardMarker = null;
let newPhoto = null; // a photo chosen but not saved yet

const dom = {
    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebarOverlay"),
    mobileMenu: document.getElementById("mobileMenu"),
    logoutButton: document.getElementById("logoutButton"),

    validationBadge: document.getElementById("validationBadge"),
    profileValidationBadge: document.getElementById("profileValidationBadge"),
    headerPartnerName: document.getElementById("headerPartnerName"),

    businessSwitcher: document.getElementById("businessSwitcher"),
    businessDialog: document.getElementById("businessDialog"),
    businessForm: document.getElementById("businessForm"),
    businessFormStatus: document.getElementById("businessFormStatus"),

    welcomeTitle: document.getElementById("welcomeTitle"),
    profileViews: document.getElementById("profileViews"),
    touristContacts: document.getElementById("touristContacts"),
    averageRating: document.getElementById("averageRating"),
    totalReviews: document.getElementById("totalReviews"),

    profileSummaryImage: document.getElementById("profileSummaryImage"),
    profileSummaryName: document.getElementById("profileSummaryName"),
    profileSummaryType: document.getElementById("profileSummaryType"),

    partnerProfileForm: document.getElementById("partnerProfileForm"),
    businessName: document.getElementById("businessName"),
    partnerType: document.getElementById("partnerType"),
    businessDescription: document.getElementById("businessDescription"),
    phoneNumber: document.getElementById("phoneNumber"),
    price: document.getElementById("price"),
    imageUrl: document.getElementById("imageUrl"),
    openingHours: document.getElementById("openingHours"),
    latitude: document.getElementById("latitude"),
    longitude: document.getElementById("longitude"),
    partnerPhotoPreview: document.getElementById("partnerPhotoPreview"),
    partnerPhotoFile: document.getElementById("partnerPhotoFile"),
    whatsappLink: document.getElementById("whatsappLink"),
    saveStatus: document.getElementById("saveStatus"),

    locationLatitude: document.getElementById("locationLatitude"),
    locationLongitude: document.getElementById("locationLongitude"),
    saveLocationButton: document.getElementById("saveLocationButton"),
    locationSaveStatus: document.getElementById("locationSaveStatus"),

    dashboardReviews: document.getElementById("dashboardReviews"),
    partnerReviews: document.getElementById("partnerReviews"),
    reviewCountLabel: document.getElementById("reviewCountLabel"),
    reviewsSectionRating: document.getElementById("reviewsSectionRating"),
    reviewsSectionStars: document.getElementById("reviewsSectionStars"),
    reviewsSectionCount: document.getElementById("reviewsSectionCount"),

    toastContainer: document.getElementById("toastContainer"),
    dashboardSearch: document.getElementById("dashboardSearch")
};

function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.textContent = message;

    dom.toastContainer.appendChild(toast);

    window.setTimeout(() => {
        toast.remove();
    }, 3200);
}

function formatRating(rating) {
    const value = Number(rating);

    return Number.isFinite(value) ? value.toFixed(1) : "0.0";
}

function renderStars(rating) {
    const numericRating = Math.round(Number(rating) || 0);
    const filled = "★".repeat(numericRating);
    const empty = "☆".repeat(5 - numericRating);

    return filled + empty;
}

function formatDate(dateValue) {
    if (!dateValue) {
        return "";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(window.VB.lang, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function updateValidationBadge(status) {
    const validated = status === "approved";
    const badgeText = { approved: "Verified Partner", rejected: "Not approved" }[status] || "Pending Validation";

    [dom.validationBadge, dom.profileValidationBadge].forEach((badge) => {
        badge.textContent = badgeText;
        badge.classList.toggle("verified", Boolean(validated));
        badge.classList.toggle("pending", !validated);
    });
}

function updateLocationInputs(latitude, longitude) {
    const normalizedLatitude =
        typeof latitude === "number"
            ? latitude
            : Number(latitude) || 4.5779;

    const normalizedLongitude =
        typeof longitude === "number"
            ? longitude
            : Number(longitude) || 13.6846;

    dom.latitude.value = normalizedLatitude.toFixed(6);
    dom.longitude.value = normalizedLongitude.toFixed(6);

    dom.locationLatitude.value = normalizedLatitude.toFixed(6);
    dom.locationLongitude.value = normalizedLongitude.toFixed(6);
}

function syncCoordinateFields(latitude, longitude) {
    updateLocationInputs(latitude, longitude);

    dom.latitude.value = Number(latitude).toFixed(6);
    dom.longitude.value = Number(longitude).toFixed(6);
    dom.locationLatitude.value = Number(latitude).toFixed(6);
    dom.locationLongitude.value = Number(longitude).toFixed(6);
}

function initializeMaps(initialLatitude = 4.5779, initialLongitude = 13.6846) {
    if (!dashboardMap) {
        dashboardMap = L.map("dashboardMap", {
            scrollWheelZoom: false
        }).setView([initialLatitude, initialLongitude], 13);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(dashboardMap);
    }

    if (!partnerMap) {
        partnerMap = L.map("partnerMap").setView(
            [initialLatitude, initialLongitude],
            13
        );

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(partnerMap);

        partnerMarker = L.marker(
            [initialLatitude, initialLongitude],
            { draggable: true }
        ).addTo(partnerMap);

        partnerMarker.on("dragend", () => {
            const position = partnerMarker.getLatLng();
            syncCoordinateFields(position.lat, position.lng);
        });

        partnerMap.on("click", (event) => {
            partnerMarker.setLatLng(event.latlng);
            syncCoordinateFields(event.latlng.lat, event.latlng.lng);
        });
    }

    setPartnerMapLocation(initialLatitude, initialLongitude);
}

function setPartnerMapLocation(latitude, longitude) {
    if (!partnerMap || !partnerMarker) {
        return;
    }

    partnerMap.setView([latitude, longitude], 13);
    partnerMarker.setLatLng([latitude, longitude]);

    if (dashboardMap) {
        dashboardMap.setView([latitude, longitude], 13);

        if (dashboardMarker) {
            dashboardMarker.setLatLng([latitude, longitude]);
        } else {
            dashboardMarker = L.marker([latitude, longitude]).addTo(dashboardMap);
        }
    }
}

function updateWhatsAppLink(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    dom.whatsappLink.href = digits
        ? `https://wa.me/${digits}`
        : "https://wa.me/";
}

function fillProfileForm(partner) {
    dom.businessName.value = partner.business_name || "";
    dom.partnerType.value = partner.type || "";
    dom.businessDescription.value = partner.description || "";
    dom.phoneNumber.value = partner.phone || "";
    dom.price.value = partner.price != null ? partner.price : "";
    newPhoto = null;
    // Uploaded photos are not links, so the link box stays empty for them.
    dom.imageUrl.value = /^https?:/.test(partner.image_url || "") ? partner.image_url : "";
    dom.openingHours.value = partner.opening_hours || "";

    const latitude =
        partner.latitude != null ? Number(partner.latitude) : 4.5779;
    const longitude =
        partner.longitude != null ? Number(partner.longitude) : 13.6846;

    syncCoordinateFields(latitude, longitude);
    updateWhatsAppLink(partner.phone);

    const photoUrl =
        partner.image_url ||
        "data:image/svg+xml;charset=UTF-8," +
        encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="300"><rect width="500" height="300" fill="#8fa89a"/></svg>`
        );

    dom.partnerPhotoPreview.src = photoUrl;
    dom.profileSummaryImage.src = photoUrl;

    dom.profileSummaryName.textContent =
        partner.business_name || "Partner Name";
    dom.profileSummaryType.textContent = partner.type || "Partner";
    dom.headerPartnerName.textContent =
        partner.business_name || "Partner";
    dom.welcomeTitle.textContent =
        `Welcome back, ${partner.business_name || "Partner"}`;

    updateValidationBadge(partner.status);
}

// Shows one of the partner's businesses everywhere on the page.
async function selectBusiness(id) {
    const partner = businesses.find((item) => item.id === id) || businesses[0];

    if (!partner) {
        openBusinessDialog();
        return;
    }

    currentPartner = partner;
    currentPartnerId = partner.id;
    sessionStorage.setItem("vb-business", String(partner.id));

    dom.businessSwitcher.replaceChildren(...businesses.map((item) =>
        new Option(item.business_name, String(item.id), false, item.id === partner.id)
    ));

    fillProfileForm(partner);
    initializeMaps(
        partner.latitude != null ? Number(partner.latitude) : 4.5779,
        partner.longitude != null ? Number(partner.longitude) : 13.6846
    );
    await Promise.all([loadStats(), loadReviews(), loadBookings()]);
}

async function loadBusinesses() {
    businesses = await apiRequest("/api/partners/mine");
    // Someone who only offers guiding has a guide account.
    if (businesses.length && businesses.every((item) => item.type === "Guide")) {
        document.querySelector(".topbar h1").textContent = "Guide Dashboard";
    }

    const wanted =
        new URLSearchParams(location.search).get("business") ||
        sessionStorage.getItem("vb-business");

    await selectBusiness(Number(wanted));
}

// Saves the whole profile, including the position.
async function saveBusiness(statusElement, doneText, toastText) {
    statusElement.textContent = "Saving...";

    try {
        const result = await apiRequest(`/api/partners/${currentPartnerId}`, "PUT", {
            businessName: dom.businessName.value.trim(),
            type: dom.partnerType.value,
            description: dom.businessDescription.value.trim(),
            phone: dom.phoneNumber.value.trim(),
            price: dom.price.value === "" ? null : Number(dom.price.value),
            imageUrl: newPhoto || dom.imageUrl.value.trim() || uploadedPhoto(),
            openingHours: dom.openingHours.value.trim(),
            latitude: dom.latitude.value,
            longitude: dom.longitude.value
        });

        businesses = businesses.map((item) =>
            item.id === result.partner.id ? result.partner : item
        );
        await selectBusiness(result.partner.id);

        statusElement.textContent = doneText;
        showToast(toastText);

        window.setTimeout(() => {
            statusElement.textContent = "";
        }, 3000);
    } catch (error) {
        statusElement.textContent = "";
        showToast(error.message, "error");
    }
}

function uploadedPhoto() {
    const photo = currentPartner.image_url || "";
    return photo.includes("/storage/v1/object/public/media/") ? photo : "";
}

function saveProfile(event) {
    event.preventDefault();
    return saveBusiness(dom.saveStatus, "Saved successfully", "Profile saved successfully.");
}

function saveLocation() {
    return saveBusiness(dom.locationSaveStatus, "Location saved", "Location saved successfully.");
}

function openBusinessDialog() {
    dom.businessForm.reset();
    dom.businessFormStatus.textContent = "";
    dom.businessDialog.showModal();
}

async function addBusiness(event) {
    event.preventDefault();

    const button = dom.businessForm.querySelector('[type="submit"]');
    button.disabled = true;

    try {
        const { partner } = await apiRequest("/api/partners", "POST", {
            businessName: document.getElementById("newBusinessName").value,
            type: document.getElementById("newBusinessType").value
        });
        businesses.push(partner);
        dom.businessDialog.close();
        await selectBusiness(partner.id);
        switchSection("profile");
        showToast("Business added. Now complete its profile.");
    } catch (error) {
        dom.businessFormStatus.textContent = error.message;
    } finally {
        button.disabled = false;
    }
}

function renderReviews(reviews) {
    const count = reviews.length;
    const average =
        count === 0
            ? 0
            : reviews.reduce(
                (total, review) => total + Number(review.rating || 0),
                0
            ) / count;

    dom.averageRating.textContent = formatRating(average);
    dom.totalReviews.textContent = String(count);
    dom.reviewCountLabel.textContent =
        `${count} ${count === 1 ? "review" : "reviews"}`;
    dom.reviewsSectionRating.textContent = formatRating(average);
    dom.reviewsSectionStars.textContent = renderStars(average);
    dom.reviewsSectionCount.textContent =
        `${count} ${count === 1 ? "review" : "reviews"}`;

    if (count === 0) {
        const emptyMarkup =
            '<div class="empty-state">No user reviews yet.</div>';

        dom.dashboardReviews.innerHTML = emptyMarkup;
        dom.partnerReviews.innerHTML = emptyMarkup;
        return;
    }

    const markup = reviews.map((review) => {
        const touristName =
            review.user_name ||
            review.users?.name ||
            "Tourist";

        const initial =
            touristName
                .trim()
                .charAt(0)
                .toUpperCase() || "T";

        return `
            <article class="review-item">
                <div class="review-avatar" translate="no">${escapeHtml(initial)}</div>

                <div class="review-content">
                    <strong translate="no">${escapeHtml(touristName)}</strong>
                    <p translate="no">${escapeHtml(review.comment || "")}</p>
                    <span class="review-meta">
                        ${formatDate(review.created_at)}
                    </span>
                </div>

                <div class="review-stars" aria-label="${Number(review.rating) || 0} out of 5">
                    ${renderStars(review.rating)}
                </div>
            </article>
        `;
    }).join("");

    dom.dashboardReviews.innerHTML = markup;
    dom.partnerReviews.innerHTML = markup;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

async function loadReviews() {
    if (!currentPartnerId) {
        return;
    }

    try {
        const result = await apiRequest(
            `/api/partners/${currentPartnerId}/reviews`
        );

        renderReviews(Array.isArray(result.reviews) ? result.reviews : []);
    } catch (error) {
        showToast(error.message, "error");
    }
}

async function loadStats() {
    if (!currentPartnerId) {
        return;
    }

    try {
        const stats = await apiRequest(
            `/api/partners/${currentPartnerId}/stats`
        );

        dom.profileViews.textContent =
            Number(stats.views || 0).toLocaleString("fr-FR");
        dom.touristContacts.textContent =
            Number(stats.contacts || 0).toLocaleString("fr-FR");
        dom.averageRating.textContent =
            formatRating(stats.averageRating);
        dom.totalReviews.textContent =
            String(stats.totalReviews || 0);

        dom.reviewCountLabel.textContent =
            `${stats.totalReviews || 0} ${
                Number(stats.totalReviews) === 1 ? "review" : "reviews"
            }`;

        dom.reviewsSectionRating.textContent =
            formatRating(stats.averageRating);
        dom.reviewsSectionStars.textContent =
            renderStars(stats.averageRating);
        dom.reviewsSectionCount.textContent =
            `${stats.totalReviews || 0} ${
                Number(stats.totalReviews) === 1 ? "review" : "reviews"
            }`;
    } catch (error) {
        showToast(error.message, "error");
    }
}

const BOOKING_STATUS = { pending: "Waiting for your answer", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled by the user" };

async function loadBookings() {
    const list = document.getElementById("partnerBookings");
    const count = document.getElementById("bookingsCount");
    const wanted = currentPartnerId;

    try {
        const bookings = await window.VB.rpc("business_requests", { p_business: wanted });
        if (wanted !== currentPartnerId) return;

        list.replaceChildren(...bookings.map(bookingItem));
        if (!bookings.length) {
            list.append(window.VB.el("div", { class: "empty-state" }, "No bookings yet"));
        }

        const waiting = bookings.filter((item) => item.open && item.status === "pending").length;
        count.textContent = String(waiting);
        count.hidden = waiting === 0;
    } catch (error) {
        showToast(error.message, "error");
    }
}

function bookingItem(booking) {
    const { el, avatar, date, media } = window.VB;
    const answer = (label, status, message) => el("button", {
        type: "button",
        class: `booking-answer booking-${status}`,
        onclick: async (event) => {
            event.target.disabled = true;
            try {
                await window.VB.rpc("answer_request", { p_id: booking.id, p_status: status });
                showToast(message);
            } catch (error) {
                showToast(error.message, "error");
            }
            loadBookings();
        }
    }, label);

    return el("article", { class: "review-item" },
        avatar({ name: booking.name, avatar: media(booking.avatar) }),
        el("div", { class: "review-content" },
            el("strong", { translate: "no" }, booking.name),
            el("p", {},
                el("span", { translate: "no" }, date(`${booking.visit_date}T12:00:00+01:00`, { dateStyle: "full" })), " · ",
                el("span", {}, booking.people === 1 ? "1 person" : `${booking.people} people`), " · ",
                el("a", { href: `tel:${booking.phone.replace(/[^+\d]/g, "")}`, translate: "no" }, booking.phone)),
            booking.note ? el("p", { translate: "no" }, booking.note) : null,
            el("span", { class: "review-meta" }, BOOKING_STATUS[booking.status])),
        el("div", { class: "booking-actions" },
            booking.open && booking.status === "pending" ? answer("Confirm", "confirmed", "Booking confirmed.") : null,
            booking.open && ["pending", "confirmed"].includes(booking.status) ? answer("Decline", "declined", "Booking declined.") : null));
}

function switchSection(sectionName) {
    document.querySelectorAll(".dashboard-section").forEach((section) => {
        section.classList.remove("active");
    });

    document.querySelectorAll(".nav-item").forEach((item) => {
        item.classList.toggle(
            "active",
            item.dataset.section === sectionName
        );
    });

    const sectionMap = {
        dashboard: "dashboardSection",
        profile: "profileSection",
        location: "locationSection",
        bookings: "bookingsSection",
        reviews: "reviewsSection"
    };

    const targetSection =
        document.getElementById(sectionMap[sectionName]);

    if (targetSection) {
        targetSection.classList.add("active");
    }

    if (sectionName === "location" && partnerMap) {
        window.setTimeout(() => {
            partnerMap.invalidateSize();
            if (partnerMarker) {
                partnerMap.setView(partnerMarker.getLatLng(), 13);
            }
        }, 100);
    }

    closeMobileSidebar();
}

function openMobileSidebar() {
    dom.sidebar.classList.add("open");
    dom.sidebarOverlay.classList.add("active");
    dom.mobileMenu.setAttribute("aria-expanded", "true");
}

function closeMobileSidebar() {
    dom.sidebar.classList.remove("open");
    dom.sidebarOverlay.classList.remove("active");
    dom.mobileMenu.setAttribute("aria-expanded", "false");
}

document.querySelectorAll(".nav-item").forEach((item) => {
    item.addEventListener("click", () => {
        switchSection(item.dataset.section);
    });
});

document.querySelectorAll("[data-go-section]").forEach((button) => {
    button.addEventListener("click", () => {
        switchSection(button.dataset.goSection);
    });
});

dom.partnerProfileForm.addEventListener("submit", saveProfile);
dom.saveLocationButton.addEventListener("click", saveLocation);

dom.phoneNumber.addEventListener("input", () => {
    updateWhatsAppLink(dom.phoneNumber.value);
});

dom.imageUrl.addEventListener("input", () => {
    if (dom.imageUrl.value.trim()) {
        dom.partnerPhotoPreview.src = dom.imageUrl.value.trim();
        newPhoto = null;
    }
});

dom.partnerPhotoFile.addEventListener("change", async () => {
    const file = dom.partnerPhotoFile.files[0];

    if (!file) {
        return;
    }

    try {
        newPhoto = await window.VB.readImage(file, 1200, false);
        dom.partnerPhotoPreview.src = newPhoto;
        dom.imageUrl.value = "";
        showToast("Photo ready. Click Save Profile to keep it.");
    } catch (error) {
        showToast(error.message, "error");
    }

    dom.partnerPhotoFile.value = "";
});

dom.businessSwitcher.addEventListener("change", () => {
    selectBusiness(Number(dom.businessSwitcher.value));
});

document.getElementById("addBusinessButton").addEventListener("click", openBusinessDialog);
document.getElementById("cancelBusiness").addEventListener("click", () => dom.businessDialog.close());
dom.businessForm.addEventListener("submit", addBusiness);

dom.mobileMenu.addEventListener("click", () => {
    if (dom.sidebar.classList.contains("open")) {
        closeMobileSidebar();
    } else {
        openMobileSidebar();
    }
});

dom.sidebarOverlay.addEventListener("click", closeMobileSidebar);

dom.logoutButton.addEventListener("click", () => {
    window.VB.logout().catch((error) => showToast(error.message, "error"));
});

dom.dashboardSearch.addEventListener("input", () => {
    const searchText = dom.dashboardSearch.value.toLowerCase().trim();

    document.querySelectorAll("#dashboardReviews .review-item").forEach((item) => {
        item.hidden =
            searchText !== "" &&
            !item.textContent.toLowerCase().includes(searchText);
    });
});

window.addEventListener("resize", () => {
    if (window.innerWidth > 820) {
        closeMobileSidebar();
    }

    if (partnerMap) {
        window.setTimeout(() => partnerMap.invalidateSize(), 100);
    }

    if (dashboardMap) {
        window.setTimeout(() => dashboardMap.invalidateSize(), 100);
    }
});

async function initializeDashboard() {
    try {
        await loadBusinesses();

        window.setTimeout(() => {
            if (partnerMap) {
                partnerMap.invalidateSize();
            }

            if (dashboardMap) {
                dashboardMap.invalidateSize();
            }
        }, 150);
    } catch (error) {
        showToast(error.message, "error");
        console.error(error);
    }
}

initializeDashboard();

// New requests appear by themselves.
window.setInterval(() => {
    if (!document.hidden && currentPartnerId) loadBookings();
}, 30000);
