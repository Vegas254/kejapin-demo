(() => {
  "use strict";

  const STORAGE_KEY = "kejapin.demo.v1";
  const PROFILE_KEY = "kejapin.profile.v1";
  const properties = KEJAPIN_PROPERTIES;
  const fees = KEJAPIN_UNLOCK_FEES;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const listingsGrid = $("#listings-grid");
  const detailModal = $("#detail-modal");
  const paymentModal = $("#payment-modal");
  const detailContent = $("#detail-content");
  const toast = $("#toast");
  const imageFallback = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 600"><rect width="900" height="600" fill="#e9eefb"/><path d="M0 430 280 250l165 110 175-190 280 210v220H0Z" fill="#d5def6"/><path d="M300 600V325l150-100 150 100v275" fill="#fff"/><path d="M390 600V410h125v190" fill="#9bb1fa"/><circle cx="450" cy="180" r="58" fill="#2d5bff"/><path d="M450 210c-15-20-26-35-26-49a26 26 0 1 1 52 0c0 14-11 29-26 49Z" fill="#fff"/><circle cx="450" cy="161" r="8" fill="#2d5bff"/></svg>')}`;
  let unlocked = loadUnlocks();
  let userProfile = loadProfile();
  let currentProperty = null;
  let mapInstance = null;
  let mapLayer = null;
  let toastTimer = null;
  let paymentInProgress = false;
  let detailReturnFocus = null;
  let paymentReturnFocus = null;
  let selectedLocation = "";
  let selectedSize = "";
  let unlockedOnly = false;

  function loadProfile() {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      return saved && typeof saved.name === "string" && typeof saved.phone === "string" ? saved : null;
    } catch (error) {
      return null;
    }
  }

  function saveProfile(profile) {
    userProfile = profile;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (error) {
      showToast("Your browser couldn't save your profile. You can still continue this visit.");
    }
  }

  function loadUnlocks() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch (error) {
      return {};
    }
  }

  function saveUnlocks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocked));
      return true;
    } catch (error) {
      return false;
    }
  }

  function isUnlocked(property) {
    return Boolean(unlocked[property.id]);
  }

  function formatKes(amount) {
    return `KES ${Number(amount).toLocaleString("en-KE")}`;
  }

  function imageAttrs(url, alt) {
    return `src="${url}" alt="${alt}" loading="lazy" onerror="this.onerror=null;this.src='${imageFallback}'"`;
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
  }

  function updateCounter() {
    const count = Object.keys(unlocked).filter((id) => properties.some((property) => property.id === id)).length;
    $("#unlocked-counter").textContent = `Unlocked (${count})`;
    $("#unlocked-counter").textContent = `Unlocked (${count})`;
    $("#unlocked-counter").setAttribute("aria-pressed", String(unlockedOnly));
    $("#unlocked-counter").classList.toggle("bg-[#2D5BFF]", unlockedOnly);
  }

  function showStage(stage) {
    const stages = {
      welcome: $("#stage-welcome"),
      location: $("#stage-location"),
      listings: $("#stage-listings")
    };
    Object.entries(stages).forEach(([name, element]) => {
      const visible = name === stage;
      element.hidden = !visible;
      element.classList.toggle("hidden", !visible);
    });
    $("#site-footer").hidden = stage !== "listings";
    $("#site-footer").classList.toggle("hidden", stage !== "listings");
    const focusTarget = stage === "welcome" ? $("#login-name") : (stage === "location" ? $("#location-title") : $("#homes-heading"));
    focusTarget.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function updateSelectionCards() {
    $$('[data-location-choice]').forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.locationChoice === selectedLocation));
    });
    $$('[data-size-choice]').forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.sizeChoice === selectedSize));
    });
  }

  function beginHouseHunting(profile) {
    saveProfile(profile);
    selectedLocation = "";
    selectedSize = "";
    updateSelectionCards();
    showStage("location");
  }

  function renderListings() {
    const location = $("#location-filter").value;
    const size = $("#size-filter").value;
    const maxRent = Number($("#rent-filter").value) || Infinity;
    const matching = properties.filter((property) => (!location || property.estate === location) && (!size || property.size === size) && property.rentKes <= maxRent && (!unlockedOnly || isUnlocked(property)));

    $("#match-count").textContent = `${matching.length} matching ${matching.length === 1 ? "home" : "homes"}`;
    $("#empty-state").classList.toggle("hidden", matching.length > 0);
    listingsGrid.classList.toggle("hidden", matching.length === 0);
    listingsGrid.innerHTML = matching.map((property) => {
      const unlockedState = isUnlocked(property);
      const amenities = property.amenities.slice(0, 3).map((item) => `<span class="pill px-2.5 py-1.5 text-[10px] font-bold">${item}</span>`).join("");
      const action = unlockedState
        ? `<button class="primary-btn w-full bg-[#13834f] hover:bg-[#0f7043]" data-open-property="${property.id}">✓ Unlocked · View Directions</button>`
        : `<button class="primary-btn w-full" data-open-property="${property.id}">View &amp; Unlock Pin · ${formatKes(fees[property.size])}</button>`;
      return `<article class="property-card">
        <button class="group relative block w-full cursor-pointer border-0 bg-transparent p-0 text-left" data-open-property="${property.id}" aria-label="View ${property.title} in ${property.estate}">
          <img class="cover-image transition duration-300 group-hover:scale-[1.015]" ${imageAttrs(property.images[0], `${property.title} apartment interior`)}>
          <span class="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1.5 text-[10px] font-extrabold text-[#0B1A4A] shadow-sm">${property.estate}</span>
          <span class="absolute right-3 top-3 rounded-full bg-[#0B1A4A]/85 px-3 py-1.5 text-[10px] font-extrabold text-white">${property.size}</span>
          ${unlockedState ? '<span class="absolute bottom-3 left-3 rounded-full bg-[#13834f] px-3 py-1.5 text-[10px] font-extrabold text-white">PIN UNLOCKED</span>' : ''}
        </button>
        <div class="p-4 sm:p-5">
          <div class="flex items-start justify-between gap-3"><div><h3 class="text-[15px] font-extrabold leading-snug">${property.title}</h3><p class="mt-1 text-[11px] font-semibold text-[#7783a0]">${property.estate} · ${property.size}</p></div><div class="shrink-0 text-right"><p class="text-sm font-extrabold">${formatKes(property.rentKes)}<span class="text-[10px] font-semibold text-[#7783a0]"> / mo</span></p><p class="mt-1 text-[10px] font-semibold text-[#7783a0]">Deposit ${formatKes(property.depositKes)}</p></div></div>
          <p class="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-[#39805b]"><span aria-hidden="true">●</span>${property.verifiedAgo}</p>
          <div class="mt-3 flex flex-wrap gap-1.5">${amenities}</div>
          <div class="mt-4 border-t border-[#edf0f7] pt-3">${action}</div>
        </div>
      </article>`;
    }).join("");
  }

  function resetMap() {
    if (mapInstance) {
      mapInstance.off();
      mapInstance.remove();
      mapInstance = null;
      mapLayer = null;
    }
  }

  function makeMap(property) {
    resetMap();
    const mapElement = $("#property-map", detailContent);
    if (!mapElement || !window.L) {
      mapElement.innerHTML = '<div class="grid h-full place-items-center px-6 text-center text-sm font-bold text-[#667493]">Map tiles are unavailable right now. Listing location details are still available.</div>';
      return;
    }

    const unlockedState = isUnlocked(property);
    const center = unlockedState ? [property.exactLat, property.exactLng] : [property.approxLat, property.approxLng];
    mapInstance = L.map(mapElement, { scrollWheelZoom: false, zoomControl: true }).setView(center, unlockedState ? 16 : 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(mapInstance);

    if (unlockedState) {
      const markerIcon = L.divIcon({
        className: "kejapin-pin-icon",
        html: '<div style="width:34px;height:34px;border:3px solid white;border-radius:50% 50% 50% 0;background:#2D5BFF;transform:rotate(-45deg);box-shadow:0 3px 12px #0b1a4a66;display:grid;place-items:center"><span style="color:white;font-weight:900;font-size:15px;transform:rotate(45deg)">K</span></div>',
        iconSize: [38, 42],
        iconAnchor: [19, 38]
      });
      mapLayer = L.marker([property.exactLat, property.exactLng], { icon: markerIcon }).addTo(mapInstance);
      mapLayer.bindPopup(`<strong>${property.buildingName}</strong><br>Unit ${property.unitNumber}`).openPopup();
      mapInstance.flyTo([property.exactLat, property.exactLng], 16, { duration: 0.6 });
    } else {
      mapLayer = L.circle([property.approxLat, property.approxLng], {
        radius: 400,
        color: "#2D5BFF",
        weight: 2,
        fillColor: "#7C9CFF",
        fillOpacity: 0.25
      }).addTo(mapInstance);
      mapLayer.bindTooltip("Approximate zone — exact pin unlocks after payment", { direction: "top", sticky: true });
      mapLayer.openTooltip();
    }
    setTimeout(() => {
      if (mapInstance) mapInstance.invalidateSize();
    }, 180);
  }

  function renderDetail(property) {
    const unlockedState = isUnlocked(property);
    const fee = fees[property.size];
    const gallery = property.images.map((image, index) => `<img class="${index === 0 ? "active" : ""}" ${imageAttrs(image, `${property.title} photo ${index + 1}`)} data-gallery-image="${index}" tabindex="0" role="button" aria-label="Show photo ${index + 1}">`).join("");
    const amenityItems = property.amenities.map((amenity) => `<li class="flex items-center gap-2 text-xs font-semibold text-[#34476f]"><span class="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e8f7ef] text-[10px] font-extrabold text-[#15824e]">✓</span>${amenity}</li>`).join("");
    const caretakerSection = unlockedState
      ? `<div class="mt-4 rounded-2xl border border-[#ccebd8] bg-[#f2fbf5] p-4"><div class="flex items-center justify-between gap-3"><div><p class="text-[10px] font-extrabold uppercase tracking-[.9px] text-[#288052]">Verified caretaker</p><p class="mt-1 text-sm font-extrabold">${property.caretakerName}</p><p class="mt-0.5 text-xs font-semibold text-[#637b6c]">${property.buildingName} · Unit ${property.unitNumber}</p></div><span class="grid h-10 w-10 place-items-center rounded-full bg-white text-lg">🔑</span></div><p class="mt-3 text-xs font-semibold text-[#536b5c]">+${property.caretakerPhone}</p><div class="mt-3 grid grid-cols-2 gap-2"><a class="muted-btn flex items-center justify-center gap-2 text-xs no-underline" href="tel:+${property.caretakerPhone}">☎ Call caretaker</a><a class="muted-btn flex items-center justify-center gap-2 text-xs no-underline" href="https://wa.me/${property.caretakerPhone}" target="_blank" rel="noopener noreferrer">◉ WhatsApp</a></div></div>`
      : `<div class="mt-4 rounded-2xl border border-[#e4e9f4] bg-[#f8f9fc] p-4"><p class="text-[10px] font-extrabold uppercase tracking-[.9px] text-[#7885a1]">Building & caretaker details</p><div class="mt-3 grid grid-cols-2 gap-3"><div><p class="text-[10px] font-bold text-[#8a95ac]">BUILDING / UNIT</p><p class="locked-blur mt-1 text-xs font-extrabold" aria-label="Locked until pin is unlocked">${property.buildingName} · ${property.unitNumber}</p></div><div><p class="text-[10px] font-bold text-[#8a95ac]">CARETAKER / PHONE</p><p class="locked-blur mt-1 text-xs font-extrabold" aria-label="Locked until pin is unlocked">${property.caretakerName} · +${property.caretakerPhone}</p></div></div><p class="mt-3 text-[10px] font-semibold text-[#7783a0]">Unlock to reveal verified contact details.</p></div>`;
    const directions = unlockedState
      ? `<a class="primary-btn mt-4 flex w-full items-center justify-center gap-2 px-4 text-center text-sm no-underline" href="https://www.google.com/maps/dir/?api=1&amp;destination=${property.exactLat},${property.exactLng}" target="_blank" rel="noopener noreferrer">↗ Take Me to the House (Google Maps)</a>`
      : `<button class="mt-4 min-h-[48px] w-full cursor-not-allowed rounded-xl border border-[#dfe4ef] bg-[#f2f4f8] px-4 text-sm font-bold text-[#9aa4b8]" type="button" disabled>Exact directions available after unlock</button><button class="primary-btn mt-2 w-full px-4 text-sm" data-start-payment="${property.id}">Unlock Exact Pin · ${formatKes(fee)}</button>`;

    detailContent.innerHTML = `<div class="gallery-main rounded-2xl"><img id="gallery-current" ${imageAttrs(property.images[0], property.title)}><span class="absolute bottom-3 right-3 rounded-full bg-[#0B1A4A]/75 px-3 py-1.5 text-[10px] font-bold text-white">Photos · 1/${property.images.length}</span></div>
      <div class="gallery-thumbs mt-2 flex gap-2">${gallery}</div>
      <div class="mt-5 flex flex-wrap items-start justify-between gap-3"><div><div class="flex flex-wrap gap-2"><span class="pill px-3 py-1.5 text-[10px] font-extrabold">${property.estate}</span><span class="pill px-3 py-1.5 text-[10px] font-extrabold">${property.size}</span><span class="rounded-full bg-[#eef9f2] px-3 py-1.5 text-[10px] font-extrabold text-[#25804e]">${property.verifiedAgo}</span></div><h3 class="mt-3 text-xl font-extrabold tracking-[-.5px]">${property.title}</h3></div><div class="text-right"><p class="text-base font-extrabold">${formatKes(property.rentKes)}<span class="text-[10px] font-semibold text-[#7783a0]"> / mo</span></p><p class="mt-1 text-[11px] font-semibold text-[#7783a0]">Deposit ${formatKes(property.depositKes)}</p></div></div>
      <div class="mt-5 grid gap-5 sm:grid-cols-[1fr_1.1fr]"><section><h4 class="text-xs font-extrabold">Home essentials</h4><ul class="mt-3 grid grid-cols-2 gap-x-2 gap-y-3">${amenityItems}</ul>${caretakerSection}</section><section><div class="mb-2 flex items-center justify-between"><h4 class="text-xs font-extrabold">${unlockedState ? "Exact location" : "Approximate location"}</h4><span class="text-[10px] font-bold ${unlockedState ? "text-[#25804e]" : "text-[#7180a3]"}">${unlockedState ? "PIN UNLOCKED" : "400m privacy zone"}</span></div><div id="property-map" role="img" aria-label="${unlockedState ? "Exact property location map" : "Approximate property area map"}"></div><p class="mt-2 text-[10px] leading-4 text-[#7180a3]">${unlockedState ? "Pin shown at the verified building entrance." : "The approximate zone protects the home's privacy until you unlock the exact pin."}</p>${directions}</section></div>`;
    $("#detail-title").textContent = `${property.estate} · ${property.size}`;
    makeMap(property);
  }

  function openDetail(propertyId) {
    const property = properties.find((item) => item.id === propertyId);
    if (!property) return;
    detailReturnFocus = document.activeElement;
    currentProperty = property;
    renderDetail(property);
    detailModal.hidden = false;
    detailModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      if (mapInstance) mapInstance.invalidateSize();
    }, 240);
    $(".close-modal", detailModal).focus({ preventScroll: true });
  }

  function closeDetail() {
    const returnTarget = detailReturnFocus;
    detailReturnFocus = null;
    detailModal.hidden = true;
    detailModal.classList.add("hidden");
    resetMap();
    currentProperty = null;
    if (paymentModal.classList.contains("hidden")) document.body.style.overflow = "";
    if (returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
    else if (!$("#stage-listings").hidden) $("#homes-heading").focus({ preventScroll: true });
    else $("#login-name").focus({ preventScroll: true });
  }

  function openPayment(property) {
    if (!property || paymentInProgress) return;
    paymentReturnFocus = document.activeElement;
    currentProperty = property;
    const fee = fees[property.size];
    $("#payment-property-name").textContent = property.title;
    $("#payment-property-size").textContent = `${property.estate} · ${property.size}`;
    $("#payment-fee").textContent = formatKes(fee);
    $("#pay-button").textContent = `Pay ${formatKes(fee)} with M-Pesa`;
    $("#phone-number").value = userProfile?.phone || "";
    $("#phone-error").classList.add("hidden");
    $("#phone-error").textContent = "";
    $("#payment-status").classList.add("hidden");
    $("#payment-success").classList.add("hidden");
    $("#pay-button").disabled = false;
    $("#pay-button").classList.remove("opacity-60", "cursor-not-allowed");
    paymentModal.hidden = false;
    paymentModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    $("#phone-number").focus({ preventScroll: true });
  }

  function closePayment() {
    if (paymentInProgress) return;
    const returnTarget = paymentReturnFocus;
    paymentReturnFocus = null;
    paymentModal.hidden = true;
    paymentModal.classList.add("hidden");
    if (detailModal.classList.contains("hidden")) document.body.style.overflow = "";
    if (returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
    else if (!detailModal.hidden) $(".close-modal", detailModal).focus({ preventScroll: true });
  }

  function normalizeKenyanPhone(value) {
    const normalized = value.trim().replace(/[\s()-]/g, "");
    if (/^(07|01)\d{8}$/.test(normalized)) return `254${normalized.slice(1)}`;
    if (/^\+254[17]\d{8}$/.test(normalized)) return normalized.slice(1);
    return null;
  }

  function createReceipt() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let suffix = "";
    for (let index = 0; index < 8; index += 1) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    return `KP${suffix}`;
  }

  function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }

  async function simulatePayment(event) {
    event.preventDefault();
    if (paymentInProgress || !currentProperty) return;
    const phone = normalizeKenyanPhone($("#phone-number").value);
    const phoneError = $("#phone-error");
    if (!phone) {
      phoneError.textContent = "Enter a valid Kenyan number, for example 0712 345 678.";
      phoneError.classList.remove("hidden");
      $("#phone-number").focus();
      return;
    }
    phoneError.classList.add("hidden");
    paymentInProgress = true;
    const button = $("#pay-button");
    button.disabled = true;
    button.classList.add("opacity-60", "cursor-not-allowed");
    const status = $("#payment-status");
    status.classList.remove("hidden");
    const fee = fees[currentProperty.size];

    status.textContent = "Sending STK Push...";
    await wait(1500);
    status.textContent = `Enter M-Pesa PIN to confirm ${formatKes(fee)}...`;
    await wait(2000);

    const receipt = createReceipt();
    status.classList.add("hidden");
    $("#receipt-number").textContent = `Receipt #${receipt} · ${formatKes(fee)} paid`;
    $("#payment-success").classList.remove("hidden");
    unlocked[currentProperty.id] = { receipt, fee, phone: `+${phone}`, unlockedAt: new Date().toISOString() };
    const persisted = saveUnlocks();
    updateCounter();
    renderListings();

    await wait(1000);
    paymentModal.hidden = true;
    paymentModal.classList.add("hidden");
    paymentReturnFocus = null;
    paymentInProgress = false;
    button.disabled = false;
    button.classList.remove("opacity-60", "cursor-not-allowed");
    document.body.style.overflow = "hidden";
    if (currentProperty) renderDetail(currentProperty);
    $(".close-modal", detailModal).focus({ preventScroll: true });
    showToast(persisted ? `Pin unlocked · Receipt #${receipt}` : "Pin unlocked for this visit, but browser storage is unavailable.");
  }

  function resetFilters() {
    $("#location-filter").value = "";
    $("#size-filter").value = "";
    $("#rent-filter").value = "";
    selectedLocation = "";
    selectedSize = "";
    unlockedOnly = false;
    updateSelectionCards();
    updateCounter();
    renderListings();
  }

  $("#login-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = $("#login-name").value.trim();
    const phone = normalizeKenyanPhone($("#login-phone").value);
    const phoneError = $("#login-phone-error");
    if (!name) {
      $("#login-name").focus();
      return;
    }
    if (!phone) {
      phoneError.textContent = "Enter a valid Kenyan number, for example 0712 345 678.";
      phoneError.classList.remove("hidden");
      $("#login-phone").focus();
      return;
    }
    phoneError.classList.add("hidden");
    beginHouseHunting({ name, phone: `+${phone}`, guest: false });
  });

  $("#continue-guest").addEventListener("click", () => {
    beginHouseHunting({ name: "Demo Guest", phone: "", guest: true });
  });

  $("#back-to-welcome").addEventListener("click", () => showStage("welcome"));
  $("#home-link").addEventListener("click", (event) => {
    event.preventDefault();
    if ($( "#stage-welcome").hidden) showStage("welcome");
  });
  $("#back-to-location").addEventListener("click", () => {
    selectedLocation = $("#location-filter").value;
    selectedSize = $("#size-filter").value;
    updateSelectionCards();
    showStage("location");
  });

  $("#location-options").addEventListener("click", (event) => {
    const option = event.target.closest("[data-location-choice]");
    if (!option) return;
    selectedLocation = option.dataset.locationChoice;
    updateSelectionCards();
  });

  $("#size-options").addEventListener("click", (event) => {
    const option = event.target.closest("[data-size-choice]");
    if (!option) return;
    selectedSize = option.dataset.sizeChoice;
    updateSelectionCards();
  });

  $("#show-matching-houses").addEventListener("click", () => {
    $("#location-filter").value = selectedLocation;
    $("#size-filter").value = selectedSize;
    $("#rent-filter").value = "";
    unlockedOnly = false;
    updateCounter();
    renderListings();
    showStage("listings");
  });

  $("#unlocked-counter").addEventListener("click", () => {
    if (unlockedOnly) {
      unlockedOnly = false;
      updateCounter();
      renderListings();
      return;
    }
    if (Object.keys(unlocked).length === 0) {
      showToast("Unlock a home's exact pin to see it in this list.");
      return;
    }
    unlockedOnly = true;
    if ($( "#stage-listings").hidden) showStage("listings");
    $("#location-filter").value = "";
    $("#size-filter").value = "";
    $("#rent-filter").value = "";
    updateCounter();
    renderListings();
  });

  $("#reset-filters").addEventListener("click", resetFilters);

  listingsGrid.addEventListener("click", (event) => {
    const target = event.target.closest("[data-open-property]");
    if (target) openDetail(target.dataset.openProperty);
  });

  detailContent.addEventListener("click", (event) => {
    const paymentButton = event.target.closest("[data-start-payment]");
    if (paymentButton) {
      const property = properties.find((item) => item.id === paymentButton.dataset.startPayment);
      openPayment(property);
      return;
    }
    const thumb = event.target.closest("[data-gallery-image]");
    if (thumb && currentProperty) {
      const index = Number(thumb.dataset.galleryImage);
      const activeImage = $("#gallery-current", detailContent);
      activeImage.src = currentProperty.images[index];
      activeImage.alt = `${currentProperty.title} photo ${index + 1}`;
      $$("[data-gallery-image]", detailContent).forEach((image) => image.classList.toggle("active", image === thumb));
      const counter = $(".gallery-main span", detailContent);
      counter.textContent = `Photos · ${index + 1}/${currentProperty.images.length}`;
    }
  });

  detailContent.addEventListener("keydown", (event) => {
    if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-gallery-image]")) {
      event.preventDefault();
      event.target.click();
    }
  });

  ["#location-filter", "#size-filter", "#rent-filter"].forEach((selector) => $(selector).addEventListener("change", renderListings));
  $("#empty-reset").addEventListener("click", resetFilters);
  $("#payment-form").addEventListener("submit", simulatePayment);
  $("#close-payment").addEventListener("click", closePayment);
  $(".close-modal", detailModal).addEventListener("click", closeDetail);
  detailModal.addEventListener("click", (event) => {
    if (event.target === detailModal) closeDetail();
  });
  paymentModal.addEventListener("click", (event) => {
    if (event.target === paymentModal) closePayment();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      const activeModal = !paymentModal.hidden ? paymentModal : (!detailModal.hidden ? detailModal : null);
      if (activeModal) {
        const focusable = $$('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', activeModal)
          .filter((element) => element.getClientRects().length > 0);
        if (focusable.length) {
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    }
    if (event.key === "Escape" && !paymentInProgress) {
      if (!paymentModal.classList.contains("hidden")) closePayment();
      else if (!detailModal.classList.contains("hidden")) closeDetail();
    }
  });

  $("#reset-demo").addEventListener("click", () => {
    if (paymentInProgress) return;
    let storageCleared = true;
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(PROFILE_KEY);
    } catch (error) {
      storageCleared = false;
    }
    unlocked = {};
    userProfile = null;
    unlockedOnly = false;
    $("#login-name").value = "";
    $("#login-phone").value = "";
    $("#login-phone-error").textContent = "";
    $("#login-phone-error").classList.add("hidden");
    $("#location-filter").value = "";
    $("#size-filter").value = "";
    $("#rent-filter").value = "";
    selectedLocation = "";
    selectedSize = "";
    detailModal.hidden = true;
    detailModal.classList.add("hidden");
    paymentModal.hidden = true;
    paymentModal.classList.add("hidden");
    detailReturnFocus = null;
    paymentReturnFocus = null;
    resetMap();
    currentProperty = null;
    document.body.style.overflow = "";
    updateSelectionCards();
    updateCounter();
    renderListings();
    showStage("welcome");
    showToast(storageCleared ? "Demo reset · All pins are locked again." : "Demo reset for this visit; browser storage could not be cleared.");
  });

  if (userProfile && !userProfile.guest) {
    $("#login-name").value = userProfile.name;
    $("#login-phone").value = userProfile.phone;
  }
  detailModal.hidden = true;
  paymentModal.hidden = true;
  updateSelectionCards();
  showStage("welcome");
  updateCounter();
  renderListings();
})();
