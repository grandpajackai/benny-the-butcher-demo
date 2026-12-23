/* Montana Ave cinematic world. Photoreal plates and clips load from the manifest. */
(function () {
  const DATA = window.BSF_DATA;
  const stage = document.getElementById("stage");
  const picture = document.getElementById("picture");
  const plateEl = document.getElementById("plate");
  const loopEl = document.getElementById("loop");
  const shotEl = document.getElementById("shot");
  const layer = document.getElementById("world-layer");
  const titles = document.getElementById("titles");
  const titleKicker = document.getElementById("title-kicker");
  const titleMain = document.getElementById("title-main");
  const presenceEl = document.getElementById("presence");
  const inspectEl = document.getElementById("inspect");
  const quietMark = document.getElementById("quiet-mark");
  const quietPanel = document.getElementById("quiet-panel");
  const snowCanvas = document.getElementById("snow");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BENNY = {
    id: "benny",
    name: "Benny the Butcher",
    hometown: "Buffalo, NY",
    role: "Head of Black Soprano Family",
    instagramHandle: "@getbenny",
    instagramUrl: "https://www.instagram.com/getbenny/",
    spotifyUrl: "https://open.spotify.com/artist/5Matrg5du62bXwer29cU5T",
    bio: "East Side Buffalo. Head of the family."
  };

  let manifest = null;
  let formatKey = "desktop";
  let formatDir = "desktop/";
  let scene = "boot";
  let look = { x: 0, y: 0, tx: 0, ty: 0 };
  let drag = null;
  let openingIndex = 0;
  let garments = [];
  let sleeves = [];
  let held = null;
  let inspectAlbum = null;
  let recordTurn = 0;
  let raf = 0;
  const preloadCache = new Map();

  function isMobile() {
    return window.innerWidth < 820 || window.innerHeight > window.innerWidth;
  }

  function asset(name) {
    if (!name) return "";
    return "assets/cinematic/" + formatDir + name;
  }

  function setScene(name) {
    scene = name;
    stage.dataset.scene = name;
  }

  function showTitles(kicker, main) {
    if (!kicker && !main) {
      titles.hidden = true;
      return;
    }
    titleKicker.textContent = kicker || "";
    titleMain.textContent = main || "";
    titles.hidden = false;
  }

  function hideOverlays() {
    presenceEl.hidden = true;
    inspectEl.hidden = true;
    presenceEl.innerHTML = "";
    inspectEl.innerHTML = "";
    if (inspectAlbum) {
      inspectAlbum.el.style.setProperty("--sw", inspectAlbum.sw + "px");
      inspectAlbum.x = inspectAlbum.homeX;
      inspectAlbum.y = inspectAlbum.homeY;
      inspectAlbum.rot = -12 + (inspectAlbum.i % 3) * 5;
    }
    inspectAlbum = null;
  }

  function preload(url) {
    if (!url || preloadCache.has(url)) return preloadCache.get(url);
    const v = document.createElement("video");
    v.preload = "auto";
    v.muted = true;
    v.playsInline = true;
    v.src = url;
    preloadCache.set(url, v);
    return v;
  }

  function playShot(src, poster, onEnded) {
    loopEl.classList.remove("is-on");
    loopEl.pause();
    plateEl.src = asset(poster);
    plateEl.classList.remove("is-off");

    if (reducedMotion || !src) {
      shotEl.classList.remove("is-on");
      window.setTimeout(onEnded, reducedMotion ? 700 : 1400);
      return;
    }

    shotEl.src = asset(src);
    shotEl.classList.add("is-on");
    plateEl.classList.add("is-off");
    const finish = () => {
      shotEl.removeEventListener("ended", finish);
      onEnded();
    };
    shotEl.addEventListener("ended", finish);
    const play = shotEl.play();
    if (play && play.catch) {
      play.catch(() => {
        shotEl.classList.remove("is-on");
        plateEl.classList.remove("is-off");
        window.setTimeout(onEnded, 1400);
      });
    }
  }

  function showPlate(plateName, loopName) {
    shotEl.classList.remove("is-on");
    shotEl.pause();
    plateEl.src = asset(plateName);
    plateEl.classList.remove("is-off");
    const wideStill = stage.classList.contains("is-wide");
    if (!reducedMotion && loopName && !wideStill) {
      loopEl.src = asset(loopName);
      loopEl.classList.add("is-on");
      plateEl.classList.add("is-off");
      loopEl.play().catch(() => {
        loopEl.classList.remove("is-on");
        plateEl.classList.remove("is-off");
      });
    } else {
      loopEl.classList.remove("is-on");
      loopEl.pause();
      plateEl.classList.remove("is-off");
    }
  }

  function applyLook() {
    look.x += (look.tx - look.x) * 0.12;
    look.y += (look.ty - look.y) * 0.12;
    stage.style.setProperty("--look-x", look.x.toFixed(2) + "px");
    stage.style.setProperty("--look-y", look.y.toFixed(2) + "px");
  }

  function clampLook() {
    const maxX = stage.classList.contains("is-wide")
      ? Math.max(0, picture.offsetWidth - stage.clientWidth)
      : stage.clientWidth * 0.08;
    const maxY = stage.clientHeight * 0.06;
    look.tx = Math.max(-maxX, Math.min(stage.classList.contains("is-wide") ? 0 : maxX, look.tx));
    if (stage.classList.contains("is-wide")) {
      look.tx = Math.max(-(picture.offsetWidth - stage.clientWidth), Math.min(0, look.tx));
    }
    look.ty = Math.max(-maxY, Math.min(maxY, look.ty));
  }

  function clearLayer() {
    layer.innerHTML = "";
    garments = [];
    sleeves = [];
    held = null;
  }

  function doorwayMap() {
    const maps = manifest.street.doorways;
    if (stage.classList.contains("is-wide")) return maps.desktop;
    return maps[formatKey] || maps.desktop;
  }

  function enterStreet() {
    setScene("street");
    hideOverlays();
    showTitles("", "");
    clearLayer();
    look.tx = look.ty = look.x = look.y = 0;
    const street = manifest.street;
    const wide = isMobile() && street.wideOnMobile;
    stage.classList.toggle("is-wide", wide);
    if (wide) stage.style.setProperty("--plate-w", "178vh");
    showPlate(street.plate, street.loop);
    if (wide) {
      look.tx = look.x = -Math.max(0, (picture.offsetWidth - stage.clientWidth) / 2);
    }
    const doors = doorwayMap();
    Object.keys(doors).forEach((id) => {
      const d = doors[id];
      const btn = document.createElement("button");
      btn.className = "doorway";
      btn.type = "button";
      btn.dataset.door = id;
      btn.setAttribute("aria-label", d.label);
      btn.style.left = d.x * 100 + "%";
      btn.style.top = d.y * 100 + "%";
      btn.style.width = d.w * 100 + "%";
      btn.style.height = d.h * 100 + "%";
      layer.appendChild(btn);
    });
    const next = manifest.transitions.boutique;
    preload(asset(next.clip));
    preload(asset(manifest.transitions.records.clip));
    preload(asset(manifest.transitions.club.clip));
  }

  function walkInto(place) {
    if (scene !== "street") return;
    setScene("transition");
    clearLayer();
    hideOverlays();
    showTitles("", "");
    stage.classList.remove("is-wide");
    const tr = manifest.transitions[place];
    const interior = manifest.interiors[place];
    preload(asset(interior.loop));
    playShot(tr.clip, tr.poster, () => enterInterior(place));
  }

  function enterInterior(place) {
    hideOverlays();
    showTitles("", "");
    clearLayer();
    look.tx = look.ty = look.x = look.y = 0;
    const interior = manifest.interiors[place];
    const wide = isMobile() && interior.wideOnMobile;
    stage.classList.toggle("is-wide", !!wide);
    if (wide) stage.style.setProperty("--plate-w", "178vh");
    showPlate(interior.plate, interior.loop);
    if (wide) {
      look.tx = look.x = -Math.max(0, (picture.offsetWidth - stage.clientWidth) / 2);
    }
    if (place === "boutique") {
      setScene("boutique");
      buildRack(interior);
    } else if (place === "records") {
      setScene("records");
      buildCrate(interior);
    } else {
      setScene("club");
      buildClub(interior);
    }
  }

  function knockOutBackdrop(img) {
    if (img.dataset.cut === "1") return;
    const canvas = document.createElement("canvas");
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const image = ctx.getImageData(0, 0, w, h);
    const px = image.data;
    const seen = new Uint8Array(w * h);
    const stack = [];
    const isBackdrop = (idx) => {
      const r = px[idx], g = px[idx + 1], b = px[idx + 2], a = px[idx + 3];
      if (a < 12) return true;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      return (r > 228 && g > 228 && b > 228) || (max < 26 && max - min < 16);
    };
    const push = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const p = y * w + x;
      if (seen[p]) return;
      seen[p] = 1;
      if (isBackdrop(p * 4)) stack.push(p);
    };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
    for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (stack.length) {
      const p = stack.pop();
      px[p * 4 + 3] = 0;
      const x = p % w;
      const y = (p - x) / w;
      push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
    }
    ctx.putImageData(image, 0, 0);
    img.dataset.cut = "1";
    img.src = canvas.toDataURL("image/png");
  }

  function buildRack(interior) {
    const rack = (interior.rack && (interior.rack[formatKey] || interior.rack.desktop)) || {
      x: 0.3, y: 0.22, w: 0.4, h: 0.5
    };
    const items = DATA.merch.slice(0, 10);
    const gw = Math.max(110, Math.min(190, layer.clientWidth * (isMobile() ? 0.28 : 0.12)));
    items.forEach((item, i) => {
      const el = document.createElement("div");
      el.className = "garment";
      el.dataset.index = String(i);
      const img = document.createElement("img");
      img.alt = item.title;
      img.src = "../" + item.image;
      img.addEventListener("load", () => knockOutBackdrop(img), { once: true });
      el.appendChild(img);
      el.style.setProperty("--gw", gw + "px");
      layer.appendChild(el);
      garments.push({
        el,
        item,
        i,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        homeX: 0,
        homeY: 0,
        rot: 0
      });
    });
    layoutRack(rack, gw, true);
  }

  function layoutRack(rack, gw, snap) {
    const left = rack.x * layer.clientWidth;
    const top = rack.y * layer.clientHeight;
    const span = rack.w * layer.clientWidth;
    garments.forEach((g, i) => {
      g.homeX = left + (span / Math.max(1, garments.length - 1)) * i - gw / 2;
      g.homeY = top;
      if (snap) {
        g.x = g.homeX;
        g.y = g.homeY;
      }
    });
  }

  function buildCrate(interior) {
    const crate = (interior.crate && (interior.crate[formatKey] || interior.crate.desktop)) || {
      x: 0.06, y: 0.48, w: 0.7, h: 0.26
    };
    const albums = DATA.discography.filter((a) => a.cover.indexOf("assets/albums/") === 0);
    const sw = Math.max(78, Math.min(128, layer.clientWidth * (isMobile() ? 0.2 : 0.075)));
    albums.forEach((album, i) => {
      const el = document.createElement("div");
      el.className = "sleeve";
      el.dataset.index = String(i);
      el.innerHTML = `<img src="../${album.cover}" alt="${album.title}" />`;
      el.style.setProperty("--sw", sw + "px");
      layer.appendChild(el);
      const col = i % 5;
      const row = Math.floor(i / 5);
      sleeves.push({
        el,
        album,
        i,
        x: crate.x * layer.clientWidth + col * (sw * 0.78),
        y: crate.y * layer.clientHeight + row * 22,
        homeX: 0,
        homeY: 0,
        rot: -12 + (i % 3) * 5,
        pulled: 0,
        sw
      });
      sleeves[i].homeX = sleeves[i].x;
      sleeves[i].homeY = sleeves[i].y;
    });
  }

  function clubPeople() {
    return [BENNY].concat(DATA.roster);
  }

  function buildClub(interior) {
    const seats = (interior.seats && ((stage.classList.contains("is-wide") ? interior.seats.desktop : interior.seats[formatKey]) || interior.seats.desktop)) || {};
    clubPeople().forEach((person) => {
      const seat = seats[person.id];
      if (!seat) return;
      const btn = document.createElement("button");
      btn.className = "seat";
      btn.type = "button";
      btn.dataset.person = person.id;
      btn.style.left = seat.x * 100 + "%";
      btn.style.top = seat.y * 100 + "%";
      btn.innerHTML = `<span class="seat-glow"></span><span class="seat-name">${person.name}</span>`;
      btn.setAttribute("aria-label", person.name);
      layer.appendChild(btn);
    });
  }

  function personById(id) {
    if (id === "benny") return BENNY;
    return DATA.roster.find((p) => p.id === id);
  }

  function openPresence(person) {
    if (!person) return;
    inspectEl.hidden = true;
    presenceEl.hidden = false;
    const links = [];
    if (person.instagramUrl) {
      links.push(`<a href="${person.instagramUrl}" target="_blank" rel="noopener">Instagram</a>`);
    }
    if (person.spotifyUrl) {
      links.push(`<a href="${person.spotifyUrl}" target="_blank" rel="noopener">Spotify</a>`);
    }
    presenceEl.innerHTML = `
      <p class="meta">${person.hometown || ""}</p>
      <h2>${person.name}</h2>
      <p>${person.role || ""}</p>
      <div>${links.join("")}</div>
    `;
    layer.querySelectorAll(".seat").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.person === person.id);
    });
    if (stage.classList.contains("is-wide")) {
      const seat = layer.querySelector(`[data-person="${person.id}"]`);
      if (seat) {
        const seatX = parseFloat(seat.style.left) / 100 * picture.offsetWidth;
        look.tx = -(seatX - stage.clientWidth / 2);
        clampLook();
      }
    }
  }

  function inspectGarment(g) {
    presenceEl.hidden = true;
    inspectEl.hidden = false;
    const item = g.item;
    inspectEl.innerHTML = `
      <div class="inspect-art"><img src="../${item.image}" alt="${item.title}" /></div>
      <p class="meta">${item.collection}</p>
      <h2>${item.title}</h2>
      <p>$${item.price.toFixed(2)}${item.inStock ? "" : " · Vault"}</p>
      <a href="${item.shopifyUrl}" target="_blank" rel="noopener">Official listing</a>
    `;
  }

  function inspectRecord(sleeve) {
    presenceEl.hidden = true;
    inspectEl.hidden = false;
    inspectAlbum = sleeve;
    recordTurn = 0;
    const album = sleeve.album;
    sleeve.el.style.setProperty("--sw", Math.min(280, stage.clientWidth * 0.42) + "px");
    sleeve.x = stage.clientWidth * 0.5 - Math.min(140, stage.clientWidth * 0.21);
    sleeve.y = stage.clientHeight * 0.22;
    inspectEl.innerHTML = `
      <div class="record-spin" id="record-spin" hidden></div>
      <p class="meta">${album.year} · ${album.label}</p>
      <h2>${album.title}</h2>
      <p>${album.subtitle}</p>
      <a href="${album.spotifyUrl}" target="_blank" rel="noopener">Spotify</a>
    `;
  }

  function playOpening() {
    setScene("opening");
    stage.classList.remove("is-wide");
    openingIndex = 0;
    const shots = manifest.opening;
    if (shots[1]) preload(asset(shots[1].clip));

    const run = () => {
      if (scene !== "opening") return;
      if (openingIndex >= shots.length) {
        enterStreet();
        return;
      }
      const shot = shots[openingIndex];
      showTitles(shot.line, shot.title);
      if (shots[openingIndex + 1]) preload(asset(shots[openingIndex + 1].clip));
      playShot(shot.clip, shot.poster, () => {
        openingIndex += 1;
        run();
      });
    };

    if (reducedMotion) {
      showPlate(manifest.street.plate, null);
      showTitles("East Side Buffalo", "Montana Ave");
      window.setTimeout(() => enterStreet(), 900);
      return;
    }
    run();
  }

  function skipOpening() {
    if (scene !== "opening") return;
    shotEl.pause();
    enterStreet();
  }

  function nearestDoor(clientX) {
    const doors = [...layer.querySelectorAll(".doorway")];
    let best = null;
    let bestDist = Infinity;
    doors.forEach((el) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const dist = Math.abs(clientX - cx);
      if (dist < bestDist) {
        bestDist = dist;
        best = el;
      }
    });
    return best;
  }

  function onPointerDown(e) {
    if (scene === "opening") {
      skipOpening();
      return;
    }
    if (scene === "transition" || scene === "boot") return;

    const garmentEl = e.target.closest(".garment");
    const sleeveEl = e.target.closest(".sleeve");
    const seatEl = e.target.closest(".seat");
    const doorEl = e.target.closest(".doorway");

    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      startLookX: look.tx,
      startLookY: look.ty,
      kind: "look",
      moved: false
    };

    if (garmentEl && scene === "boutique") {
      const g = garments[Number(garmentEl.dataset.index)];
      held = { type: "garment", g, ox: e.clientX - g.x, oy: e.clientY - g.y };
      g.el.classList.add("is-held");
      drag.kind = "garment";
    } else if (sleeveEl && scene === "records") {
      const s = sleeves[Number(sleeveEl.dataset.index)];
      held = { type: "sleeve", s, ox: e.clientX - s.x, oy: e.clientY - s.y };
      s.el.classList.add("is-held");
      drag.kind = "sleeve";
    } else if (seatEl && scene === "club") {
      drag.kind = "seat";
      drag.person = seatEl.dataset.person;
    } else if (doorEl && scene === "street") {
      drag.kind = "door";
      drag.door = doorEl.dataset.door;
    } else if (inspectAlbum && (e.target.closest("#record-spin") || e.target.closest(".sleeve"))) {
      drag.kind = "turn";
      held = { type: "sleeve", s: inspectAlbum };
    }

    stage.classList.add("is-dragging");
    stage.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (scene === "club") {
      layer.querySelectorAll(".seat").forEach((el) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.classList.toggle("is-near", Math.hypot(dx, dy) < 120);
      });
    }
    if (scene === "street") {
      layer.querySelectorAll(".doorway").forEach((el) => {
        const r = el.getBoundingClientRect();
        const near = e.clientX >= r.left - 20 && e.clientX <= r.right + 20 && e.clientY >= r.top - 20 && e.clientY <= r.bottom + 20;
        el.classList.toggle("is-near", near);
      });
    }

    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.lx;
    const dy = e.clientY - drag.ly;
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;

    if (drag.kind === "garment" && held && held.type === "garment") {
      const g = held.g;
      g.x = e.clientX - held.ox;
      g.y = e.clientY - held.oy;
      g.vx = dx;
      g.vy = dy;
      g.rot = Math.max(-12, Math.min(12, dx * 0.35));
      return;
    }

    if (drag.kind === "sleeve" && held && held.type === "sleeve") {
      const s = held.s;
      s.x = e.clientX - held.ox;
      s.y = e.clientY - held.oy;
      s.pulled = Math.max(0, s.homeY - s.y);
      s.rot = (e.clientX - drag.x) * 0.25;
      return;
    }

    if (drag.kind === "turn" && inspectAlbum) {
      recordTurn += dx * 0.6;
      inspectAlbum.rot = recordTurn;
      return;
    }

    if (scene === "street" || scene === "club" || scene === "boutique" || scene === "records") {
      look.tx = drag.startLookX + (e.clientX - drag.x);
      look.ty = drag.startLookY + (e.clientY - drag.y) * 0.35;
      clampLook();
    }
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const totalX = e.clientX - drag.x;
    const totalY = e.clientY - drag.y;
    stage.classList.remove("is-dragging");

    if (drag.kind === "garment" && held && held.type === "garment") {
      const g = held.g;
      g.el.classList.remove("is-held");
      const pulled = g.y - g.homeY;
      if (pulled > 56 || !drag.moved) {
        inspectGarment(g);
      }
      g.rot = 0;
      held = null;
    } else if (drag.kind === "sleeve" && held && held.type === "sleeve") {
      const s = held.s;
      s.el.classList.remove("is-held");
      if (s.pulled > 64 || !drag.moved) {
        inspectRecord(s);
      } else {
        s.x = s.homeX;
        s.y = s.homeY;
        s.rot = -10 + (s.i % 3) * 4;
      }
      held = null;
    } else if (drag.kind === "seat" && !drag.moved) {
      openPresence(personById(drag.person));
    } else if (scene === "street") {
      const door = drag.door ? layer.querySelector(`[data-door="${drag.door}"]`) : nearestDoor(e.clientX);
      const towardDoor = totalY < -48 || (drag.kind === "door" && Math.hypot(totalX, totalY) > 36);
      if (door && towardDoor) {
        walkInto(door.dataset.door);
      } else if (door && drag.kind === "door" && !drag.moved) {
        walkInto(door.dataset.door);
      }
    } else if ((scene === "boutique" || scene === "records" || scene === "club") && totalY > 90 && Math.abs(totalX) < 80) {
      enterStreet();
    } else if (scene === "club" && drag.kind === "look") {
      const near = [...layer.querySelectorAll(".seat.is-near")][0];
      if (near && Math.hypot(totalX, totalY) < 10) openPresence(personById(near.dataset.person));
    }

    drag = null;
  }

  function tick() {
    applyLook();

    if (scene === "boutique") {
      garments.forEach((g) => {
        if (!(held && held.g === g)) {
          g.vx += (g.homeX - g.x) * 0.08;
          g.vy += (g.homeY - g.y) * 0.08;
          g.vx *= 0.78;
          g.vy *= 0.78;
          g.x += g.vx;
          g.y += g.vy;
          g.rot *= 0.86;
        }
        g.el.style.setProperty("--gx", g.x.toFixed(1) + "px");
        g.el.style.setProperty("--gy", g.y.toFixed(1) + "px");
        g.el.style.setProperty("--gr", g.rot.toFixed(2) + "deg");
      });
    }

    if (scene === "records") {
      sleeves.forEach((s) => {
        if (!(held && held.s === s) && inspectAlbum !== s) {
          s.x += (s.homeX - s.x) * 0.16;
          s.y += (s.homeY - s.y) * 0.16;
          s.el.style.setProperty("--sw", s.sw + "px");
        }
        s.el.style.setProperty("--sx", s.x.toFixed(1) + "px");
        s.el.style.setProperty("--sy", s.y.toFixed(1) + "px");
        s.el.style.setProperty("--sr", s.rot.toFixed(2) + "deg");
      });
    }

    raf = requestAnimationFrame(tick);
  }

  function startSnow() {
    if (!snowCanvas || reducedMotion) return;
    const ctx = snowCanvas.getContext("2d");
    let w = (snowCanvas.width = window.innerWidth);
    let h = (snowCanvas.height = window.innerHeight);
    const flakes = Array.from({ length: 70 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.5 + 0.4,
      vy: Math.random() * 0.7 + 0.25,
      vx: Math.random() * 0.3 - 0.1,
      a: Math.random() * 0.4 + 0.12
    }));
    window.addEventListener("resize", () => {
      w = snowCanvas.width = window.innerWidth;
      h = snowCanvas.height = window.innerHeight;
    });
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      if (scene === "street" || scene === "opening" || scene === "transition") {
        flakes.forEach((f) => {
          f.x += f.vx;
          f.y += f.vy;
          if (f.y > h) { f.y = -3; f.x = Math.random() * w; }
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(243,236,225," + f.a + ")";
          ctx.fill();
        });
      }
      requestAnimationFrame(draw);
    };
    draw();
  }

  quietMark.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = quietPanel.hidden;
    quietPanel.hidden = !open;
    quietMark.setAttribute("aria-expanded", String(open));
  });

  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (scene === "opening") skipOpening();
      else if (scene === "boutique" || scene === "records" || scene === "club") enterStreet();
      hideOverlays();
    }
  });

  window.addEventListener("resize", () => {
    formatKey = isMobile() ? "mobile" : "desktop";
    formatDir = manifest ? manifest.formats[formatKey].dir : formatDir;
  });

  async function boot() {
    formatKey = isMobile() ? "mobile" : "desktop";
    const res = await fetch("assets/cinematic/manifest.json");
    manifest = await res.json();
    formatDir = manifest.formats[formatKey].dir;
    startSnow();
    tick();
    playOpening();
  }

  boot().catch((err) => {
    console.error(err);
    showTitles("Montana Ave", "The block is quiet");
  });
})();
