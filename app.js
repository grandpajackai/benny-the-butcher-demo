/* ==========================================================================
   52 MONTANA AVE — INTERACTIVE SPATIAL EXPERIENCE ENGINE
   Pure Consumer Storefront · Zero Agency Language
   ========================================================================== */
(function () {
  const DATA = window.BSF_DATA;
  if (!DATA) return;

  // --- STATE ---
  let activeView = "street";
  let merchFilter = "all";
  let filteredMerch = DATA.merch.slice();
  let rackIndex = 0;
  let selectedSize = "L";
  let vinylIndex = 0;
  let showSpotifyEmbed = false;
  let rosterIndex = 0;
  let bag = [];

  try {
    const saved = localStorage.getItem("bsf_montana_bag_v1");
    if (saved) bag = JSON.parse(saved);
  } catch {}

  // --- BUFFALO WINTER SNOW CANVAS (Subtle Atmospheric Physics) ---
  const canvas = document.getElementById("snow-canvas");
  if (canvas) {
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    const flakes = Array.from({ length: 78 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.6 + 0.5,
      vx: Math.random() * 0.45 - 0.12,
      vy: Math.random() * 0.75 + 0.35,
      a: Math.random() * 0.45 + 0.15
    }));

    window.addEventListener("resize", () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });

    function tickSnow() {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.x += f.vx;
        f.y += f.vy;
        if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
        if (f.x > w) f.x = 0;
        if (f.x < 0) f.x = w;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(242, 236, 225," + f.a + ")";
        ctx.fill();
      }
      requestAnimationFrame(tickSnow);
    }
    tickSnow();
  }

  // --- DESKTOP MOUSE PARALLAX ON 52 MONTANA AVE ---
  const streetParallax = document.getElementById("street-parallax");
  const streetStage = document.getElementById("street-stage");
  if (streetParallax && streetStage) {
    streetStage.addEventListener("mousemove", (e) => {
      if (window.innerWidth < 1024) return;
      const rx = (e.clientX / window.innerWidth - 0.5) * -18;
      const ry = (e.clientY / window.innerHeight - 0.5) * -12;
      streetParallax.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) scale(1.05)`;
    });
  }

  // --- VIEW SWITCHER (ONE SEAMLESS SPATIAL WORLD) ---
  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll(".world-view").forEach((el) => {
      el.classList.toggle("active", el.id === "view-" + viewName);
    });
    document.querySelectorAll(".masthead-center .nav-link").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
    });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-view");
      if (target) switchView(target);
    });
  });

  // --- STOREFRONT 1: BSF BOUTIQUE 3D GARMENT RACK ---
  const rackTrack = document.getElementById("rack-track");
  const rackCounter = document.getElementById("rack-counter");
  const garmentInspector = document.getElementById("garment-inspector");

  function applyMerchFilter(mode) {
    merchFilter = mode;
    if (mode === "instock") filteredMerch = DATA.merch.filter((m) => m.inStock);
    else if (mode === "vault") filteredMerch = DATA.merch.filter((m) => !m.inStock);
    else filteredMerch = DATA.merch.slice();
    rackIndex = 0;
    document.querySelectorAll("[data-merch-filter]").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-merch-filter") === mode);
    });
    renderRack();
  }

  function renderRack() {
    if (!rackTrack || !garmentInspector) return;
    rackTrack.innerHTML = "";

    filteredMerch.forEach((item, idx) => {
      const offset = idx - rackIndex;
      const abs = Math.abs(offset);
      const tx = offset * 175;
      const tz = -abs * 115;
      const ry = offset === 0 ? 0 : offset > 0 ? -36 : 36;
      const opacity = abs > 3 ? 0 : Math.max(0.22, 1 - abs * 0.28);
      const zIndex = 30 - abs;

      const el = document.createElement("div");
      el.className = "hanger-item";
      el.style.transform = `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg)`;
      el.style.opacity = String(opacity);
      el.style.zIndex = String(zIndex);
      el.style.filter = offset === 0 ? "none" : "brightness(0.55)";
      el.setAttribute("data-idx", String(idx));
      el.innerHTML = `
        <div class="hanger-hook"></div>
        <div class="hanger-bar"></div>
        <div class="garment-frame">
          <img src="${item.image}" alt="${item.title}" loading="eager" />
        </div>
      `;
      el.addEventListener("click", () => {
        rackIndex = idx;
        renderRack();
      });
      rackTrack.appendChild(el);
    });

    const current = filteredMerch[rackIndex];
    if (rackCounter) {
      rackCounter.textContent =
        String(rackIndex + 1).padStart(2, "0") + " / " + String(filteredMerch.length).padStart(2, "0");
    }

    const sizes = ["S", "M", "L", "XL", "2XL"];
    garmentInspector.innerHTML = `
      <div class="stock-line">
        <span class="stock-dot ${current.inStock ? "in" : "out"}"></span>
        <span>${current.inStock ? "IN STOCK · READY TO SHIP" : "SOLD OUT · ARCHIVE VAULT"}</span>
      </div>
      <div class="mono muted" style="font-size:11px; letter-spacing:0.16em; margin-bottom:6px;">${current.collection}</div>
      <h3 class="garment-title">${current.title}</h3>
      <div class="garment-price">$${current.price.toFixed(2)}</div>
      <p class="garment-meta">${current.note}</p>

      <div>
        <span class="mono muted" style="font-size:10px; letter-spacing:0.16em;">SELECT SIZE</span>
        <div class="size-row">
          ${sizes.map((s) => `<button class="size-btn ${s === selectedSize ? "active" : ""}" data-size="${s}">${s}</button>`).join("")}
        </div>
      </div>

      <div class="inspector-actions">
        ${
          current.inStock
            ? `<button class="btn btn-primary" id="add-to-bag-btn">Add to Bag — $${current.price.toFixed(2)}</button>`
            : `<button class="btn btn-brass" id="open-restock-btn">Join Restock List</button>`
        }
        <a href="${current.shopifyUrl}" target="_blank" rel="noopener" class="btn">Official Listing ↗</a>
      </div>
    `;

    garmentInspector.querySelectorAll("[data-size]").forEach((b) => {
      b.addEventListener("click", () => {
        selectedSize = b.getAttribute("data-size") || "L";
        renderRack();
      });
    });

    const addBtn = document.getElementById("add-to-bag-btn");
    if (addBtn) {
      addBtn.addEventListener("click", () => addToBag(current, selectedSize));
    }
    const restockBtn = document.getElementById("open-restock-btn");
    if (restockBtn) {
      restockBtn.addEventListener("click", () => openRestockModal(current, selectedSize));
    }
  }

  document.querySelectorAll("[data-merch-filter]").forEach((btn) => {
    btn.addEventListener("click", () => applyMerchFilter(btn.getAttribute("data-merch-filter")));
  });

  document.getElementById("rack-prev")?.addEventListener("click", () => {
    rackIndex = (rackIndex - 1 + filteredMerch.length) % filteredMerch.length;
    renderRack();
  });
  document.getElementById("rack-next")?.addEventListener("click", () => {
    rackIndex = (rackIndex + 1) % filteredMerch.length;
    renderRack();
  });

  // Pointer drag on rack
  let dragStartX = null;
  const rackStage = document.getElementById("rack-stage");
  rackStage?.addEventListener("pointerdown", (e) => { dragStartX = e.clientX; });
  rackStage?.addEventListener("pointerup", (e) => {
    if (dragStartX === null) return;
    const dx = e.clientX - dragStartX;
    if (dx < -40) { rackIndex = (rackIndex + 1) % filteredMerch.length; renderRack(); }
    else if (dx > 40) { rackIndex = (rackIndex - 1 + filteredMerch.length) % filteredMerch.length; renderRack(); }
    dragStartX = null;
  });

  // --- SHOPPING BAG DRAWER ---
  const bagDrawer = document.getElementById("bag-drawer");
  const drawerBackdrop = document.getElementById("drawer-backdrop");
  const bagCountEl = document.getElementById("bag-count");
  const bagItemsEl = document.getElementById("bag-items");
  const bagSubtotalEl = document.getElementById("bag-subtotal");

  function saveBag() {
    try { localStorage.setItem("bsf_montana_bag_v1", JSON.stringify(bag)); } catch {}
  }

  function renderBag() {
    const totalQty = bag.reduce((acc, i) => acc + i.qty, 0);
    const subtotal = bag.reduce((acc, i) => acc + i.price * i.qty, 0);
    if (bagCountEl) bagCountEl.textContent = String(totalQty);
    if (bagSubtotalEl) bagSubtotalEl.textContent = "$" + subtotal.toFixed(2);
    if (!bagItemsEl) return;

    if (!bag.length) {
      bagItemsEl.innerHTML = '<p class="parchment" style="margin-top:24px;">Your BSF Boutique bag is currently empty. Flip the rack to add heavyweight pieces.</p>';
      return;
    }

    bagItemsEl.innerHTML = bag.map((item, i) => `
      <div class="bag-item">
        <img src="${item.image}" alt="${item.title}" />
        <div>
          <div style="font-family:var(--serif); font-size:20px; line-height:1.15;">${item.title}</div>
          <div class="mono muted" style="font-size:11px; margin-top:3px;">SIZE ${item.size} · $${item.price.toFixed(2)}</div>
          <div class="qty-controls">
            <button data-bag-dec="${i}" aria-label="Decrease quantity">−</button>
            <span>${item.qty}</span>
            <button data-bag-inc="${i}" aria-label="Increase quantity">+</button>
          </div>
        </div>
        <button class="mono muted" style="font-size:11px;" data-bag-rm="${i}">Remove</button>
      </div>
    `).join("");

    bagItemsEl.querySelectorAll("[data-bag-dec]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.getAttribute("data-bag-dec"));
        bag[i].qty -= 1;
        if (bag[i].qty <= 0) bag.splice(i, 1);
        saveBag(); renderBag();
      });
    });
    bagItemsEl.querySelectorAll("[data-bag-inc]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.getAttribute("data-bag-inc"));
        bag[i].qty += 1;
        saveBag(); renderBag();
      });
    });
    bagItemsEl.querySelectorAll("[data-bag-rm]").forEach((b) => {
      b.addEventListener("click", () => {
        const i = Number(b.getAttribute("data-bag-rm"));
        bag.splice(i, 1);
        saveBag(); renderBag();
      });
    });
  }

  function addToBag(item, size) {
    const existing = bag.find((x) => x.id === item.id && x.size === size);
    if (existing) existing.qty += 1;
    else bag.push({ id: item.id, title: item.title, price: item.price, image: item.image, size, qty: 1 });
    saveBag();
    renderBag();
    openBag();
  }

  function openBag() {
    bagDrawer?.classList.add("open");
    drawerBackdrop?.classList.add("open");
  }
  function closeBag() {
    bagDrawer?.classList.remove("open");
    drawerBackdrop?.classList.remove("open");
  }

  document.getElementById("open-bag-btn")?.addEventListener("click", openBag);
  document.getElementById("close-bag-btn")?.addEventListener("click", closeBag);
  drawerBackdrop?.addEventListener("click", closeBag);

  // --- RESTOCK MODAL ---
  const restockModal = document.getElementById("restock-modal");
  const restockItemLabel = document.getElementById("restock-item-label");
  const restockSizeInput = document.getElementById("restock-size");
  const restockForm = document.getElementById("restock-form");
  const restockConfirm = document.getElementById("restock-confirm");

  function openRestockModal(item, size) {
    if (restockItemLabel) restockItemLabel.textContent = item.title + " (" + item.collection + ") — Currently vaulted.";
    if (restockSizeInput) restockSizeInput.value = size;
    if (restockConfirm) restockConfirm.style.display = "none";
    restockModal?.classList.add("open");
  }

  document.getElementById("close-restock-btn")?.addEventListener("click", () => {
    restockModal?.classList.remove("open");
  });

  restockForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (restockConfirm) restockConfirm.style.display = "block";
    restockForm.reset();
  });

  // --- STOREFRONT 2: MONTANA VINYL & TAPE SHOP ---
  const vinylSleeve = document.getElementById("vinyl-sleeve");
  const vinylCounter = document.getElementById("vinyl-counter");
  const crateStrip = document.getElementById("crate-strip");
  const vinylDetails = document.getElementById("vinyl-details");

  function renderVinyl() {
    const album = DATA.discography[vinylIndex];
    if (!album) return;

    if (vinylSleeve) {
      vinylSleeve.innerHTML = `
        <img src="${album.cover}" alt="${album.title}" />
        ${album.isCollectorSleeve ? `
          <div class="sleeve-collector-overlay">
            <span class="mono" style="font-size:10px; letter-spacing:0.18em; color:var(--brass);">BSF-026 · COLLECTOR EDITION</span>
            <span class="display-serif" style="font-size:28px; margin-top:4px;">${album.title}</span>
            <span class="mono parchment" style="font-size:10px; margin-top:4px;">NOV 2026 · BLACK SOPRANO FAMILY</span>
          </div>
        ` : ""}
      `;
    }

    if (vinylCounter) {
      vinylCounter.textContent =
        String(vinylIndex + 1).padStart(2, "0") + " / " + String(DATA.discography.length).padStart(2, "0");
    }

    if (crateStrip) {
      crateStrip.innerHTML = DATA.discography.map((a, i) => `
        <button class="crate-thumb ${i === vinylIndex ? "active" : ""}" data-vinyl-idx="${i}" aria-label="Select ${a.title}">
          <img src="${a.cover}" alt="${a.title}" />
        </button>
      `).join("");
      crateStrip.querySelectorAll("[data-vinyl-idx]").forEach((b) => {
        b.addEventListener("click", () => {
          vinylIndex = Number(b.getAttribute("data-vinyl-idx"));
          showSpotifyEmbed = false;
          renderVinyl();
        });
      });
    }

    if (vinylDetails) {
      vinylDetails.innerHTML = `
        <span class="index-label">${album.year} · ${album.label}</span>
        <h3 class="display-serif" style="font-size:40px; margin:10px 0 6px;">${album.title}</h3>
        <div class="parchment" style="font-size:14px; margin-bottom:14px;">${album.subtitle}</div>
        <p class="parchment" style="font-size:14px; margin:0;">${album.note}</p>

        <div class="vinyl-stats">
          <div class="vinyl-stat">
            <div class="k">Milestone</div>
            <div class="v">${album.streams}</div>
          </div>
          <div class="vinyl-stat">
            <div class="k">Pace / Format</div>
            <div class="v">${album.daily}</div>
          </div>
        </div>

        <div class="mono muted" style="font-size:10px; letter-spacing:0.16em; margin-bottom:8px;">KEY CUTS</div>
        <ul class="track-list">
          ${album.tracks.map((t, n) => `<li><span>0${n + 1}. ${t}</span></li>`).join("")}
        </ul>

        <div style="display:flex; gap:12px; flex-wrap:wrap;">
          <a href="${album.spotifyUrl}" target="_blank" rel="noopener" class="btn btn-primary">Listen on Spotify ↗</a>
          ${album.spotifyEmbedId ? `<button class="btn" id="toggle-embed-btn">${showSpotifyEmbed ? "Hide Turntable Player" : "Spin on Turntable Player"}</button>` : ""}
        </div>

        ${
          showSpotifyEmbed && album.spotifyEmbedId
            ? `<div class="spotify-embed-wrap">
                 <iframe style="border:0; display:block;" src="https://open.spotify.com/embed/album/${album.spotifyEmbedId}?utm_source=generator&theme=0" width="100%" height="152" allowfullscreen allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>
               </div>`
            : ""
        }
      `;

      document.getElementById("toggle-embed-btn")?.addEventListener("click", () => {
        showSpotifyEmbed = !showSpotifyEmbed;
        renderVinyl();
      });
    }
  }

  document.getElementById("vinyl-prev")?.addEventListener("click", () => {
    vinylIndex = (vinylIndex - 1 + DATA.discography.length) % DATA.discography.length;
    showSpotifyEmbed = false;
    renderVinyl();
  });
  document.getElementById("vinyl-next")?.addEventListener("click", () => {
    vinylIndex = (vinylIndex + 1) % DATA.discography.length;
    showSpotifyEmbed = false;
    renderVinyl();
  });

  // --- STOREFRONT 3: THE VIOLIN ROOM — BSF ROSTER ---
  const rosterLedger = document.getElementById("roster-ledger");
  const artistDossier = document.getElementById("artist-dossier");

  function renderRoster() {
    if (!rosterLedger || !artistDossier) return;
    rosterLedger.innerHTML = DATA.roster.map((a, i) => `
      <button class="roster-row ${i === rosterIndex ? "active" : ""}" data-roster-idx="${i}">
        <span class="r-name">${a.name}</span>
        <span class="r-city">${a.hometown}</span>
      </button>
    `).join("");

    rosterLedger.querySelectorAll("[data-roster-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rosterIndex = Number(btn.getAttribute("data-roster-idx"));
        renderRoster();
      });
    });

    const artist = DATA.roster[rosterIndex];
    artistDossier.innerHTML = `
      <div class="artist-monogram">${artist.monogram}</div>
      <span class="index-label">${artist.hometown}</span>
      <h3 class="display-serif" style="font-size:40px; margin:10px 0 6px;">${artist.name}</h3>
      <div class="mono parchment" style="font-size:11px; letter-spacing:0.12em; text-transform:uppercase; margin-bottom:16px;">${artist.role}</div>
      <p class="parchment" style="margin:0 0 20px;">${artist.bio}</p>

      ${artist.listenersVerified ? `<div class="mono" style="font-size:12px; color:var(--brass); margin-bottom:18px;">SPOTIFY · ${artist.listenersVerified}</div>` : ""}

      <div class="mono muted" style="font-size:10px; letter-spacing:0.16em;">NOTABLE RELEASES &amp; CHAPTERS</div>
      <ul class="release-list">
        ${artist.releases.map((r) => `<li>${r}</li>`).join("")}
      </ul>

      <div style="display:flex; gap:12px; flex-wrap:wrap;">
        ${artist.instagramUrl ? `<a href="${artist.instagramUrl}" target="_blank" rel="noopener" class="btn btn-primary">Instagram (${artist.instagramHandle}) ↗</a>` : ""}
        ${artist.spotifyUrl ? `<a href="${artist.spotifyUrl}" target="_blank" rel="noopener" class="btn">Spotify Catalog ↗</a>` : ""}
      </div>
    `;
  }

  // --- STOREFRONT 4: VIP VAULT FORM ---
  const vaultForm = document.getElementById("vault-form");
  const vaultConfirm = document.getElementById("vault-confirm");
  vaultForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (vaultConfirm) vaultConfirm.style.display = "block";
    vaultForm.reset();
  });

  // --- KEYBOARD NAVIGATION ---
  window.addEventListener("keydown", (e) => {
    if (activeView === "boutique") {
      if (e.key === "ArrowRight") { rackIndex = (rackIndex + 1) % filteredMerch.length; renderRack(); }
      if (e.key === "ArrowLeft") { rackIndex = (rackIndex - 1 + filteredMerch.length) % filteredMerch.length; renderRack(); }
    } else if (activeView === "vinyl") {
      if (e.key === "ArrowRight") { vinylIndex = (vinylIndex + 1) % DATA.discography.length; showSpotifyEmbed = false; renderVinyl(); }
      if (e.key === "ArrowLeft") { vinylIndex = (vinylIndex - 1 + DATA.discography.length) % DATA.discography.length; showSpotifyEmbed = false; renderVinyl(); }
    }
  });

  // Initial render
  renderRack();
  renderVinyl();
  renderRoster();
  renderBag();
})();
