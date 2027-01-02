/* Montana Ave cinematic world. Photoreal plates and clips load from the manifest. */
(function () {
  const DATA = window.BSF_DATA;
  const stage = document.getElementById("stage");
  const picture = document.getElementById("picture");
  const plateEl = document.getElementById("plate");
  const loopA = document.getElementById("loopA");
  const loopB = document.getElementById("loopB");
  const shotA = document.getElementById("shotA");
  const shotB = document.getElementById("shotB");
  const videos = [loopA, loopB, shotA, shotB];
  let loopFront = loopA;
  let loopBack = loopB;
  let shotFront = shotA;
  let shotBack = shotB;
  let handoffGen = 0;
  const FADE_MS = 480;
  const layer = document.getElementById("world-layer");
  const titles = document.getElementById("titles");
  const titleKicker = document.getElementById("title-kicker");
  const titleMain = document.getElementById("title-main");
  const captionEl = document.getElementById("caption");
  const quietMark = document.getElementById("quiet-mark");
  const roomMenu = document.getElementById("room-menu");
  const roomExit = document.getElementById("room-exit");
  const viewAll = document.getElementById("view-all");
  const collection = document.getElementById("collection");
  const collectionGrid = document.getElementById("collection-grid");
  const collectionClose = document.getElementById("collection-close");
  const hintEl = document.getElementById("gesture-hint");
  const hookMarker = document.getElementById("hook-marker");
  const wardrobeCanvas = document.getElementById("wardrobe");
  const wardrobeInspect = document.getElementById("wardrobe-inspect");
  const wardrobePrerender = document.getElementById("wardrobe-prerender");

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const skipBoot = params.get("skip") === "1";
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
  let clubCorner = "head";
  let plateAspect = 16 / 9;
  let wideDir = "desktop/";
  const preloadCache = new Map();
  const holdCanvas = document.createElement("canvas");
  const imageCache = new Map();
  const hinted = {};
  const wardrobe = new window.BSFWardrobe();
  const crate = new window.BSFCrate();
  let wardrobeMounted = false;
  let pendingPlace = "";

  let audioCtx = null;
  let ambience = null;

  function isMobile() {
    return window.innerWidth < 820 || window.innerHeight > window.innerWidth;
  }

  const ASSET_VERSION = "20270102-flagship-v6";
  function asset(name, dir) {
    if (!name) return "";
    const folder = dir || formatDir;
    return "assets/cinematic/" + folder + name + "?v=" + ASSET_VERSION;
  }

  function sceneDir(wide) {
    return wide ? wideDir : formatDir;
  }

  function setScene(name) {
    scene = name;
    stage.dataset.scene = name;
    syncNav();
  }

  function currentPlace() {
    if (scene === "street") return "street";
    if (scene === "boutique" || scene === "records" || scene === "club") return scene;
    return "";
  }

  function syncNav() {
    const place = currentPlace();
    const inRoom = place === "boutique" || place === "records" || place === "club";
    roomExit.hidden = !inRoom;
    viewAll.hidden = place !== "boutique";
    roomMenu.querySelectorAll("[data-place]").forEach((el) => {
      el.classList.toggle("is-here", el.dataset.place === place);
    });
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

  function hideCaption() {
    captionEl.hidden = true;
    captionEl.innerHTML = "";
    stage.classList.remove("is-inspecting");
  }

  function showCaption(opts) {
    const links = (opts.links || []).map((link) => {
      if (link.action) {
        return `<button type="button" class="linkish" data-action="${link.action}">${link.label}</button>`;
      }
      return `<a href="${link.href}" target="_blank" rel="noopener">${link.label}</a>`;
    }).join("");
    captionEl.innerHTML = `
      ${opts.eyebrow ? `<p class="eyebrow">${opts.eyebrow}</p>` : ""}
      <h2>${opts.title}</h2>
      ${opts.role ? `<p class="role">${opts.role}</p>` : ""}
      <div>${links}</div>
    `;
    captionEl.hidden = false;
    captionEl.querySelectorAll("[data-action]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn.dataset.action === "return-rack") {
          wardrobe.returnToRack();
          hideCaption();
        } else if (btn.dataset.action === "return-crate") {
          crate.returnLifted();
          hideCaption();
        }
      });
    });
  }

  function showHint(place, text) {
    if (hinted[place]) return;
    hinted[place] = true;
    hintEl.hidden = false;
    hintEl.textContent = text;
    hintEl.classList.remove("is-on");
    requestAnimationFrame(() => hintEl.classList.add("is-on"));
    window.setTimeout(() => {
      hintEl.classList.remove("is-on");
      window.setTimeout(() => { hintEl.hidden = true; }, 700);
    }, 2800);
  }

  function closeMenu() {
    if (roomMenu.open) roomMenu.close();
    quietMark.setAttribute("aria-expanded", "false");
  }

  function closeCollection() {
    collection.hidden = true;
    if (scene === "boutique") viewAll.hidden = false;
  }

  function hideOverlays() {
    hideCaption();
    closeCollection();
    closeMenu();
    if (wardrobe.inspecting != null) wardrobe.returnToRack();
    if (crate.lifted) crate.returnLifted();
    stage.style.setProperty("--look-z", "1");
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

  function giveClubPanRoom() {
    if (isMobile()) return;
    const minW = stage.clientWidth * 1.34;
    if (picture.offsetWidth >= minW) return;
    picture.style.width = minW + "px";
    picture.style.height = (minW * 9 / 16) + "px";
  }

  function fitPicture(aspect, wide) {
    plateAspect = aspect;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    let w;
    let h;
    if (wide) {
      h = sh;
      w = h * aspect;
      if (w < sw) {
        w = sw;
        h = w / aspect;
      }
    } else if (!isMobile()) {
      // Fill every desktop viewport while keeping the registered hotspot layer in sync.
      const cover = Math.max(sw / aspect, sh) * 1.04;
      h = cover;
      w = h * aspect;
    } else if (sw / sh > aspect) {
      w = sw * 1.04;
      h = w / aspect;
    } else {
      h = sh * 1.04;
      w = h * aspect;
    }
    picture.style.width = w + "px";
    picture.style.height = h + "px";
    stage.classList.toggle("is-wide", !!wide);
  }

  function holdFrame(video) {
    if (!video || !video.videoWidth) return;
    holdCanvas.width = video.videoWidth;
    holdCanvas.height = video.videoHeight;
    holdCanvas.getContext("2d").drawImage(video, 0, 0);
    plateEl.src = holdCanvas.toDataURL("image/jpeg", 0.9);
    plateEl.classList.remove("is-off");
  }

  function pictureVideo() {
    const front = videos.find((video) => video.classList.contains("is-front") && video.classList.contains("is-on") && video.videoWidth);
    if (front) return front;
    return videos.find((video) => video.classList.contains("is-on") && video.videoWidth) || null;
  }

  function prepareVideo(video, url, loop) {
    clearExitVideoStyle(video);
    video.loop = !!loop;
    video.muted = true;
    video.playsInline = true;
    if (!video.src || !video.src.endsWith(url)) {
      video.src = url;
      video.load();
    } else {
      try { video.currentTime = 0; } catch (err) {}
    }
  }

  function waitForPaintedFrame(video) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        video.classList.remove("is-warming");
        resolve();
      };
      const ready = () => video.readyState >= 2 && video.currentTime > 0;
      const arm = () => {
        if (settled) return;
        if (!ready()) {
          window.requestAnimationFrame(arm);
          return;
        }
        if (video.requestVideoFrameCallback) {
          video.requestVideoFrameCallback(() => finish());
          window.setTimeout(() => {
            if (!settled && ready()) finish();
          }, 180);
        } else finish();
      };
      video.classList.add("is-warming");
      arm();
    });
  }

  function crossfadeTo(incoming, done) {
    const outgoing = videos.filter((video) => video !== incoming && video.classList.contains("is-on"));
    outgoing.forEach((video) => {
      video.pause();
      video.classList.remove("is-front");
    });
    incoming.classList.remove("is-warming");
    incoming.classList.add("is-front");
    incoming.classList.add("is-on");
    window.setTimeout(() => {
      outgoing.forEach((video) => video.classList.remove("is-on"));
      plateEl.classList.add("is-off");
      if (done) done();
    }, FADE_MS);
  }

  function removeBootPoster() {
    const bootPoster = document.getElementById("boot-poster");
    if (bootPoster) bootPoster.remove();
    document.documentElement.style.background = "";
  }

  function playShot(src, poster, dir, onEnded, onProgress, onPainted) {
    const gen = ++handoffGen;
    const outgoing = pictureVideo();
    if (outgoing) holdFrame(outgoing);
    else if (poster) {
      const bootPoster = document.getElementById("boot-poster");
      plateEl.src = onPainted && bootPoster ? bootPoster.src : asset(poster, dir);
      plateEl.classList.remove("is-off");
    }

    if (reducedMotion || !src) {
      window.setTimeout(() => {
        if (gen === handoffGen && onEnded) onEnded();
      }, reducedMotion ? 700 : 1400);
      return;
    }

    const incoming = shotBack;
    const url = asset(src, dir);
    prepareVideo(incoming, url, false);
    let faded = false;
    let ended = false;
    const onTime = () => {
      if (gen !== handoffGen || !onProgress) return;
      onProgress(incoming);
    };
    incoming.addEventListener("timeupdate", onTime);
    const finish = () => {
      if (gen !== handoffGen || !faded || !ended) return;
      incoming.removeEventListener("timeupdate", onTime);
      incoming.pause();
      holdFrame(incoming);
      if (onEnded) onEnded();
    };
    const onEndedEvent = () => {
      incoming.removeEventListener("ended", onEndedEvent);
      ended = true;
      finish();
    };
    incoming.addEventListener("ended", onEndedEvent);
    const play = incoming.play();
    const started = play && play.then ? play : Promise.resolve();
    started.then(() => waitForPaintedFrame(incoming)).then(() => {
      if (gen !== handoffGen) return;
      crossfadeTo(incoming, () => {
        if (gen !== handoffGen) return;
        shotFront = incoming;
        shotBack = incoming === shotA ? shotB : shotA;
        faded = true;
        if (onPainted) removeBootPoster();
        if (incoming.ended) ended = true;
        finish();
      });
      if (onPainted) {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (gen === handoffGen) onPainted();
          });
        });
      }
    }).catch(() => {
      if (gen !== handoffGen) return;
      plateEl.classList.remove("is-off");
      if (onPainted) onPainted();
      window.setTimeout(() => {
        if (gen === handoffGen && onEnded) onEnded();
      }, 1400);
    });
  }

  function showPlate(plateName, loopName, dir) {
    const gen = ++handoffGen;
    const outgoing = pictureVideo();
    if (outgoing) holdFrame(outgoing);
    plateEl.src = asset(plateName, dir);
    if (!outgoing) plateEl.classList.remove("is-off");

    if (!reducedMotion && loopName) {
      const incoming = loopBack;
      const url = asset(loopName, dir);
      prepareVideo(incoming, url, true);
      const play = incoming.play();
      const started = play && play.then ? play : Promise.resolve();
      started.then(() => waitForPaintedFrame(incoming)).then(() => {
        if (gen !== handoffGen) return;
        crossfadeTo(incoming, () => {
          if (gen !== handoffGen) return;
          loopFront = incoming;
          loopBack = incoming === loopA ? loopB : loopA;
        });
      }).catch(() => {
        if (gen !== handoffGen) return;
        plateEl.classList.remove("is-off");
      });
    } else {
      videos.forEach((video) => {
        video.pause();
        video.classList.remove("is-on", "is-front");
      });
      plateEl.classList.remove("is-off");
    }
  }

  function boutiquePanLimits() {
    const r = wardrobe.rackGeometry();
    const w = picture.offsetWidth, h = picture.offsetHeight;
    const u = h * r.scale / 900;
    const left = Math.min(r.a.x, r.af.x) * w - (w - stage.clientWidth) / 2 - 27 * u;
    const right = Math.max(r.b.x, r.bf.x) * w - (w - stage.clientWidth) / 2 + 25 * u;
    const top = Math.min(r.a.y, r.b.y) * h - (h - stage.clientHeight) / 2 - 12 * u;
    const bottom = Math.max(r.af.y, r.bf.y) * h - (h - stage.clientHeight) / 2 + 35 * u;
    const margin = 4;
    return {
      minX: Math.min(0, Math.max(-(w - stage.clientWidth) / 2, margin - left)),
      maxX: Math.max(0, Math.min((w - stage.clientWidth) / 2, stage.clientWidth - margin - right)),
      minY: Math.min(0, Math.max(-(h - stage.clientHeight) / 2, margin - top)),
      maxY: Math.max(0, Math.min((h - stage.clientHeight) / 2, stage.clientHeight - margin - bottom))
    };
  }

  function applyLook() {
    if (scene === "boutique" && wardrobeMounted) clampLook();
    look.x += (look.tx - look.x) * 0.14;
    look.y += (look.ty - look.y) * 0.14;
    if (scene === "boutique" && wardrobeMounted) {
      const b = boutiquePanLimits();
      look.x = Math.max(b.minX, Math.min(b.maxX, look.x));
      look.y = Math.max(b.minY, Math.min(b.maxY, look.y));
    }
    stage.style.setProperty("--look-x", look.x.toFixed(2) + "px");
    stage.style.setProperty("--look-y", look.y.toFixed(2) + "px");
  }

  function clampLook() {
    const maxX = Math.max(0, (picture.offsetWidth - stage.clientWidth) / 2);
    const maxY = Math.max(0, (picture.offsetHeight - stage.clientHeight) / 2);
    look.tx = Math.max(-maxX, Math.min(maxX, look.tx));
    look.ty = Math.max(-maxY, Math.min(maxY, look.ty));
    if (scene === "boutique" && wardrobeMounted && wardrobe.canvas) {
      const b = boutiquePanLimits();
      look.tx = Math.max(b.minX, Math.min(b.maxX, look.tx));
      look.ty = Math.max(b.minY, Math.min(b.maxY, look.ty));
    }
  }

  function clearLayer() {
    layer.innerHTML = "";
    crate.unmount();
    wardrobe.unmount();
    wardrobeMounted = false;
    wardrobePrerender.hidden = true;
    wardrobePrerender.style.opacity = "0";
  }

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache.has(src)) return imageCache.get(src);
    const pending = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imageCache.set(src, pending);
    return pending;
  }

  function hangingFile(item) {
    const names = {
      "excelsior-tee": "premium-limited-edition-excelsior-t-shirt",
      "pyrex-hoodie": "premium-limited-edition-pyrex-hoodie",
      "tilted-pyrex-hoodie": "tilted-pyrex-hoodie-forest-green-yellow",
      "excelsior-hat": "premium-limited-edition-excelsior-hat"
    };
    return "assets/cinematic/merch-premium/" + (names[item.id] || item.id) + ".webp?v=" + ASSET_VERSION;
  }

  function merchItems() {
    return DATA.merch.filter((item) => item.category !== "Headwear").slice(0, 12);
  }

  function albumItems() {
    return DATA.discography.filter((a) => a.cover.indexOf("assets/albums/") === 0);
  }

  function rackSpec(interior) {
    const rack = interior.rack || {};
    return rack[formatKey] || rack.desktop;
  }

  function addSignage() {
    const signs = [
      {
        id: "boutique",
        x: 0.226, y: 0.318, w: 0.128, rot: -1.4,
        fascia: "BSF Boutique",
        blade: "BSF",
        window: "Apparel"
      },
      {
        id: "records",
        x: 0.456, y: 0.312, w: 0.140, rot: 0.2,
        fascia: "Record Store",
        blade: "VINYL",
        window: "Montana"
      },
      {
        id: "club",
        x: 0.654, y: 0.352, w: 0.116, rot: 1.0,
        fascia: "Social Club",
        blade: "BSF",
        window: "Lounge"
      }
    ];
    signs.forEach((sign) => {
      const el = document.createElement("div");
      el.className = "storefront-sign";
      el.dataset.shop = sign.id;
      el.style.left = sign.x * 100 + "%";
      el.style.top = sign.y * 100 + "%";
      el.style.width = sign.w * 100 + "%";
      el.style.transform = "perspective(700px) rotateY(" + sign.rot + "deg)";
      el.innerHTML = `
        <span class="fascia">${sign.fascia}</span>
        <span class="blade">${sign.blade}</span>
        <span class="window-letter">${sign.window}</span>
      `;
      layer.appendChild(el);
    });
  }

  function enterStreet(fromSettle) {
    const bootPoster = document.getElementById("boot-poster");
    if (bootPoster) {
      const streetImage = new Image();
      streetImage.onload = streetImage.onerror = () => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(removeBootPoster);
        });
      };
      streetImage.src = asset(manifest.street.plate, isMobile() && manifest.street.wideOnMobile ? wideDir : formatDir);
    }
    setScene("street");
    hideOverlays();
    showTitles("", "");
    clearLayer();
    const street = manifest.street;
    const wide = isMobile() && street.wideOnMobile;
    const dir = sceneDir(wide);
    fitPicture(wide ? 16 / 9 : (isMobile() ? 9 / 16 : 16 / 9), wide);
    look.tx = look.ty = look.x = look.y = 0;
    if (wide) {
      const crop = street.mobileCrop;
      look.tx = look.x = -(((crop.x + crop.w / 2) - 0.5) * picture.offsetWidth);
      clampLook();
      look.x = look.tx;
    }
    showPlate(street.plate, street.loop, dir);
    const doors = street.doorways;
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
    addSignage();
    preload(asset(manifest.transitions.boutique.clip));
    preload(asset(manifest.transitions.records.clip));
    preload(asset(manifest.transitions.club.clip));
    preload(asset(manifest.transitions.boutique.exitClip));
    preload(asset(manifest.transitions.records.exitClip));
    preload(asset(manifest.transitions.club.exitClip));
    ["boutique", "records", "club"].forEach((place) => {
      const interior = manifest.interiors[place];
      if (!interior) return;
      const interiorWide = isMobile() && interior.wideOnMobile;
      const interiorDir = sceneDir(interiorWide);
      if (interior.plate) {
        const img = new Image();
        img.src = asset(interior.plate, interiorDir);
      }
      if (interior.loop) preload(asset(interior.loop, interiorDir));
    });
    if (manifest.interiors.boutique && !wardrobeMounted) {
      prepareBoutiqueRack(manifest.interiors.boutique).catch(() => {});
    }
    setAmbience("street");
    showHint("street", "Drag to look. Step toward a door.");
    if (fromSettle) stage.classList.add("is-settled");
  }

  let activeExit = null;

  function clearExitVideoStyle(video) {
    if (!video.dataset.exitStyle) return;
    ["left", "top", "right", "bottom", "width", "height", "transition", "opacity"].forEach((name) => {
      video.style.removeProperty(name);
    });
    delete video.dataset.exitStyle;
  }

  function captureExitInterior(place) {
    const sr = stage.getBoundingClientRect();
    const pr = picture.getBoundingClientRect();
    const overlay = document.createElement("div");
    overlay.id = "exit-interior";
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:8;background:#050403;";
    const inner = document.createElement("div");
    inner.style.cssText = "position:absolute;left:" + (pr.left - sr.left) + "px;top:" + (pr.top - sr.top) +
      "px;width:" + pr.width + "px;height:" + pr.height + "px;";
    overlay.appendChild(inner);

    const current = pictureVideo();
    const source = current || plateEl;
    const canvas = document.createElement("canvas");
    canvas.width = current ? current.videoWidth : (plateEl.naturalWidth || 1280);
    canvas.height = current ? current.videoHeight : (plateEl.naturalHeight || 720);
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
    const ctx = canvas.getContext("2d");
    try { ctx.drawImage(source, 0, 0, canvas.width, canvas.height); } catch (err) {}
    inner.appendChild(canvas);

    const interior = manifest.interiors[place];
    const wide = isMobile() && interior.wideOnMobile;
    const plateUrl = asset(interior.plate, sceneDir(wide));
    const exact = document.createElement("img");
    exact.alt = "";
    exact.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:fill;display:block;visibility:hidden;";
    exact.src = plateUrl;
    inner.appendChild(exact);

    if (place === "boutique" && wardrobeMounted && !wardrobeCanvas.hidden) {
      const cs = getComputedStyle(wardrobeCanvas);
      const copy = document.createElement("canvas");
      copy.width = wardrobeCanvas.width;
      copy.height = wardrobeCanvas.height;
      copy.getContext("2d").drawImage(wardrobeCanvas, 0, 0);
      copy.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
      copy.style.opacity = cs.opacity;
      copy.style.filter = cs.filter;
      inner.appendChild(copy);
    }
    if (place === "records" && crate.root) {
      const copy = crate.root.cloneNode(true);
      const originals = crate.root.querySelectorAll("*");
      const copies = copy.querySelectorAll("*");
      copies.forEach((el, i) => {
        const cs = getComputedStyle(originals[i]);
        el.style.opacity = cs.opacity;
        el.style.transition = "none";
        el.style.animation = "none";
        el.removeAttribute("id");
      });
      inner.appendChild(copy);
    }
    picture.after(overlay);
    return {
      overlay,
      exact,
      revealPlate() {
        if (exact.complete && exact.naturalWidth) exact.style.visibility = "visible";
      }
    };
  }

  function playExit(place, tr, captured) {
    const gen = ++handoffGen;
    const incoming = shotBack;
    const overlay = captured.overlay;
    videos.forEach((video) => video.pause());

    // Use the returned street's framing throughout the outdoor part of the exit.
    const street = manifest.street;
    const wide = isMobile() && street.wideOnMobile;
    fitPicture(wide ? 16 / 9 : (isMobile() ? 9 / 16 : 16 / 9), wide);
    look.tx = look.ty = look.x = look.y = 0;
    if (wide) {
      const crop = street.mobileCrop;
      look.tx = look.x = -(((crop.x + crop.w / 2) - 0.5) * picture.offsetWidth);
      clampLook();
      look.x = look.tx;
    }
    stage.style.setProperty("--look-x", look.x.toFixed(2) + "px");
    stage.style.setProperty("--look-y", look.y.toFixed(2) + "px");
    stage.style.setProperty("--look-z", "1");

    // Portrait exits cover phones. Wider screens use the wide street exit,
    // while the overlay still starts with this screen's own interior.
    let portraitExit = false;
    if (wide) {
      const sr = stage.getBoundingClientRect();
      const pr = picture.getBoundingClientRect();
      const crop = street.mobileCrop;
      const left = pr.left + crop.x * pr.width;
      const right = left + crop.w * pr.width;
      portraitExit = left <= sr.left + 0.5 && right >= sr.right - 0.5 &&
        pr.top <= sr.top + 0.5 && pr.bottom >= sr.bottom - 0.5;
    }
    const url = asset(tr.exitClip, wide && !portraitExit ? wideDir : formatDir);
    const exitFormat = formatKey;

    incoming.pause();
    incoming.loop = false;
    incoming.muted = true;
    incoming.playsInline = true;
    clearExitVideoStyle(incoming);
    incoming.dataset.exitStyle = "1";
    incoming.style.transition = "none";
    if (portraitExit) {
      const crop = street.mobileCrop;
      incoming.style.left = (crop.x * 100) + "%";
      incoming.style.top = "0";
      incoming.style.right = "auto";
      incoming.style.bottom = "auto";
      incoming.style.width = (crop.w * 100) + "%";
      incoming.style.height = "100%";
    }

    let finished = false;
    let timer = 0;
    const active = () => gen === handoffGen && !finished;
    const exitState = {
      resize() {
        if (!active() || formatKey !== exitFormat) {
          fail();
          return;
        }
        fitPicture(wide ? 16 / 9 : (isMobile() ? 9 / 16 : 16 / 9), wide);
        look.tx = look.ty = look.x = look.y = 0;
        if (wide) {
          const crop = street.mobileCrop;
          look.tx = look.x = -(((crop.x + crop.w / 2) - 0.5) * picture.offsetWidth);
          clampLook();
          look.x = look.tx;
        }
        stage.style.setProperty("--look-x", look.x.toFixed(2) + "px");
        stage.style.setProperty("--look-y", look.y.toFixed(2) + "px");
      }
    };
    activeExit = exitState;
    const cleanup = () => {
      if (activeExit === exitState) activeExit = null;
      clearTimeout(timer);
      incoming.removeEventListener("ended", onEnded);
      incoming.removeEventListener("error", onError);
      overlay.remove();
    };
    const fail = () => {
      if (finished) return;
      const stillActive = gen === handoffGen;
      finished = true;
      cleanup();
      incoming.pause();
      if (stillActive) enterStreet(false);
    };
    const onError = () => fail();
    const onEnded = () => {
      if (!active()) return;
      finished = true;
      cleanup();
      incoming.pause();
      enterStreet(false);
    };
    incoming.addEventListener("ended", onEnded);
    incoming.addEventListener("error", onError);

    // The encoded clip contains the complete interior-to-door crossfade.
    // The preserved interior overlay performs that same 0.4 s crossfade here,
    // so rooms with a different framing do not jump or leave double images.
    const doorTime = 10.5 / 24;
    if (!incoming.src || !incoming.src.endsWith(url)) {
      incoming.src = url;
      incoming.load();
    }
    const startedAt = performance.now();
    let seekStarted = false;
    let lastSeek = 0;
    const waitForDoor = () => {
      if (!active()) {
        if (!finished && gen !== handoffGen) {
          finished = true;
          cleanup();
        }
        return;
      }
      if (incoming.currentSrc.endsWith(url) && incoming.readyState >= 1 && !incoming.seeking &&
          Math.abs(incoming.currentTime - doorTime) >= 0.02 &&
          (!seekStarted || performance.now() - lastSeek > 250)) {
        seekStarted = true;
        lastSeek = performance.now();
        incoming.currentTime = doorTime;
      }
      const plateReady = captured.exact.complete;
      if (seekStarted && incoming.currentSrc.endsWith(url) && !incoming.seeking && incoming.readyState >= 2 &&
          Math.abs(incoming.currentTime - doorTime) < 0.02 && plateReady) {
        captured.revealPlate();
        videos.forEach((video) => {
          if (video !== incoming) {
            video.classList.remove("is-on", "is-front", "is-warming");
          }
        });
        incoming.classList.remove("is-warming");
        incoming.classList.add("is-front", "is-on");
        plateEl.classList.add("is-off");
        shotFront = incoming;
        shotBack = incoming === shotA ? shotB : shotA;
        clearTimeout(timer);

        const fadeStart = performance.now();
        const fade = (now) => {
          if (!active()) {
            if (!finished && gen !== handoffGen) {
              finished = true;
              cleanup();
            }
            return;
          }
          const t = Math.min(1, Math.max(0, (now - fadeStart) / 400));
          const eased = t * t * (3 - 2 * t);
          overlay.style.opacity = String(1 - eased);
          if (t < 1) {
            requestAnimationFrame(fade);
          } else {
            overlay.remove();
            const playing = incoming.play();
            if (playing && playing.catch) playing.catch(() => {
              if (active()) fail();
            });
          }
        };
        requestAnimationFrame(fade);
        return;
      }
      if (performance.now() - startedAt > 10000) {
        fail();
        return;
      }
      requestAnimationFrame(waitForDoor);
    };
    requestAnimationFrame(waitForDoor);
  }

  function leaveRoom() {
    if (scene !== "boutique" && scene !== "records" && scene !== "club") return;
    const place = scene;
    const useExit = !reducedMotion && !(place === "club" && clubCorner === "side") &&
      manifest.transitions[place] && manifest.transitions[place].exitClip;
    const captured = useExit ? captureExitInterior(place) : null;
    hideOverlays();
    const wide = isMobile() && manifest.street.wideOnMobile;
    preload(asset(manifest.street.loop, sceneDir(wide)));
    if (place === "club" && clubCorner === "side") {
      setScene("transition");
      clearLayer();
      showTitles("", "");
      enterStreet(false);
      return;
    }
    const tr = manifest.transitions[place];
    setScene("transition");
    clearLayer();
    showTitles("", "");
    if (captured) {
      playExit(place, tr, captured);
      return;
    }
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    look.tx = look.ty = look.x = look.y = 0;
    playShot(tr.exitClip || tr.clip, tr.exitPoster || tr.poster, formatDir, () => enterStreet(false));
  }

  function goPlace(place) {
    closeMenu();
    if (!place || scene === "opening" || scene === "transition" || scene === "boot") return;
    if (place === "street") {
      if (scene === "street") return;
      leaveRoom();
      return;
    }
    if (place === scene) return;
    if (scene === "street") {
      walkInto(place);
      return;
    }
    if (scene === "boutique" || scene === "records" || scene === "club") {
      enterInterior(place);
    }
  }

  function prepareBoutiqueRack(interior) {
    const rack = rackSpec(interior);
    if (!wardrobeMounted) {
      wardrobe.mount(wardrobeCanvas, wardrobeInspect, { marker: hookMarker, mobile: isMobile() });
      wardrobeMounted = true;
    }
    wardrobe.setRail(rack.rail);
    wardrobe.resize();
    const items = merchItems();
    return Promise.all(items.map((item) => loadImage(hangingFile(item)).then((image) => ({ item, image })))).then((loaded) => {
      wardrobe.load(loaded.filter((g) => g.image));
      wardrobe.opacity = 0;
      wardrobe.opacityTarget = 0;
      wardrobe.prerender(wardrobePrerender);
    });
  }

  function fadeRackIn() {
    wardrobe.fadeTo(1);
    wardrobeCanvas.classList.add("is-ready");
    wardrobePrerender.style.transition = "opacity 0.55s ease";
    wardrobePrerender.style.opacity = "1";
    window.setTimeout(() => {
      wardrobePrerender.style.opacity = "0";
      window.setTimeout(() => { wardrobePrerender.hidden = true; }, 560);
    }, 280);
  }

  function walkInto(place) {
    if (scene !== "street") return;
    setScene("transition");
    clearLayer();
    hideOverlays();
    showTitles("", "");
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    look.tx = look.ty = look.x = look.y = 0;
    const tr = manifest.transitions[place];
    const interior = manifest.interiors[place];
    const wide = isMobile() && interior.wideOnMobile;
    preload(asset(interior.loop, sceneDir(wide)));
    pendingPlace = place;
    let rackPrepared = false;
    if (place === "boutique") {
      prepareBoutiqueRack(interior).then(() => { rackPrepared = true; });
    }
    playShot(tr.clip, tr.poster, formatDir, () => enterInterior(place), (video) => {
      if (place !== "boutique" || !video.duration) return;
      const remain = video.duration - video.currentTime;
      if (remain < 0.7 && rackPrepared) fadeRackIn();
    });
  }

  function enterInterior(place) {
    hideOverlays();
    showTitles("", "");
    const keepRack = place === "boutique" && wardrobeMounted && wardrobe.items.length;
    if (!keepRack) clearLayer();
    else {
      [...layer.querySelectorAll(".doorway, .storefront-sign, .seat")].forEach((el) => el.remove());
    }
    look.tx = look.ty = look.x = look.y = 0;
    const interior = manifest.interiors[place];
    const wide = isMobile() && interior.wideOnMobile;
    const dir = sceneDir(wide);
    fitPicture(wide ? 16 / 9 : (isMobile() ? 9 / 16 : 16 / 9), wide);
    if (place === "club") giveClubPanRoom();
    if (wide) {
      look.tx = look.x = -((0.503 - 0.5) * picture.offsetWidth);
      clampLook();
      look.x = look.tx;
    }
    showPlate(interior.plate, interior.loop, dir);
    if (place === "boutique") {
      setScene("boutique");
      const start = keepRack ? Promise.resolve() : prepareBoutiqueRack(interior);
      start.then(() => {
        wardrobe.syncFormat(isMobile());
        wardrobe.resize();
        fadeRackIn();
        fillCollection();
      });
      showHint("boutique", "Slide to rearrange. Pull to inspect.");
      setAmbience("room");
    } else if (place === "records") {
      setScene("records");
      buildCrate(interior, dir);
      showHint("records", "Lift a sleeve. Drag to browse.");
      setAmbience("room");
    } else {
      setScene("club");
      clubCorner = "head";
      buildClub(interior);
      showHint("club", "Approach a seat.");
      setAmbience("club");
      const side = interior.side;
      if (side) {
        preload(asset(side.turnToSide.clip));
        preload(asset(side.loop, formatDir));
      }
    }
    const exit = manifest.transitions[place];
    if (exit && exit.exitClip) preload(asset(exit.exitClip));
  }

  function fillCollection() {
    collectionGrid.innerHTML = "";
    viewAll.textContent = "View all " + wardrobe.items.length;
    wardrobe.items.forEach((g, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.innerHTML = `<img src="${hangingFile(g.item)}" alt="" /><span>${g.item.title}</span>`;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeCollection();
        inspectGarment(i);
      });
      collectionGrid.appendChild(btn);
    });
  }

  function inspectGarment(index) {
    const g = wardrobe.items[index];
    if (!g) return;
    wardrobe.inspect(index);
    stage.classList.add("is-inspecting");
    hintEl.classList.remove("is-on");
    hintEl.hidden = true;
    showCaption({
      eyebrow: g.item.collection,
      title: g.item.title,
      role: g.item.inStock ? "On the rack" : "Vaulted",
      links: [
        { label: "Shop", href: g.item.shopifyUrl },
        { label: "Return to rack", action: "return-rack" }
      ]
    });
  }

  function buildCrate(interior, dir) {
    const slots = (interior.slots && (interior.slots[formatKey] || interior.slots.desktop)) || [];
    const lip = interior.crateLip && (interior.crateLip[formatKey] || interior.crateLip.desktop);
    const well = interior.crateWell && (interior.crateWell[formatKey] || interior.crateWell.desktop);
    crate.mount(layer, {
      mobile: isMobile(),
      slots,
      lip,
      well,
      albums: albumItems(),
      plateSrc: asset(interior.plate, dir)
    });
  }

  function inspectRecord(album) {
    if (!album) return;
    hintEl.classList.remove("is-on");
    hintEl.hidden = true;
    showCaption({
      eyebrow: album.year + " · " + album.label,
      title: album.title,
      role: album.subtitle || "",
      links: [
        { label: "Spotify", href: album.spotifyUrl },
        { label: "Return to crate", action: "return-crate" }
      ]
    });
  }

  function clubPeople() {
    return [BENNY].concat(DATA.roster);
  }

  function clubSeats(interior) {
    if (clubCorner === "side" && interior.side) {
      const seats = interior.side.seats || {};
      return seats[formatKey] || seats.desktop || {};
    }
    return interior.seats || {};
  }

  function buildClub(interior) {
    const seats = clubSeats(interior);
    clubPeople().forEach((person) => {
      const seat = seats[person.id];
      if (!seat) return;
      const btn = document.createElement("button");
      btn.className = "seat";
      btn.type = "button";
      btn.dataset.person = person.id;
      btn.style.left = seat.x * 100 + "%";
      btn.style.top = seat.y * 100 + "%";
      btn.style.width = seat.w * 100 + "%";
      btn.style.height = seat.h * 100 + "%";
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
    hintEl.classList.remove("is-on");
    hintEl.hidden = true;
    const links = [];
    if (person.spotifyUrl) links.push({ label: "Spotify", href: person.spotifyUrl });
    if (person.instagramUrl) links.push({ label: "Instagram", href: person.instagramUrl });
    showCaption({
      eyebrow: person.hometown || "Black Soprano Family",
      title: person.name,
      role: person.role || "",
      links
    });
    layer.querySelectorAll(".seat").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.person === person.id);
    });
    const seat = clubSeats(manifest.interiors.club)[person.id];
    if (seat && clubCorner !== "side") {
      look.tx = -((seat.head[0] - 0.5) * picture.offsetWidth);
      look.ty = -((seat.head[1] - 0.46) * picture.offsetHeight);
      clampLook();
      stage.style.setProperty("--look-z", "1.06");
    } else {
      stage.style.setProperty("--look-z", "1.04");
    }
  }

  function showClubCorner(corner) {
    const interior = manifest.interiors.club;
    clubCorner = corner;
    hideOverlays();
    clearLayer();
    look.tx = look.ty = look.x = look.y = 0;
    stage.style.setProperty("--look-z", "1");
    if (corner === "side") {
      fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
      showPlate(interior.side.plate, interior.side.loop, formatDir);
    } else {
      const wide = isMobile() && interior.wideOnMobile;
      fitPicture(wide ? 16 / 9 : (isMobile() ? 9 / 16 : 16 / 9), wide);
      giveClubPanRoom();
      if (wide) {
        look.tx = look.x = -((0.503 - 0.5) * picture.offsetWidth);
        clampLook();
        look.x = look.tx;
      }
      showPlate(interior.plate, interior.loop, sceneDir(wide));
    }
    setScene("club");
    buildClub(interior);
    setAmbience("club");
  }

  function turnClub(corner) {
    const interior = manifest.interiors.club;
    const side = interior.side;
    if (!side || scene !== "club" || clubCorner === corner) return;
    const shot = corner === "side" ? side.turnToSide : side.turnToHead;
    setScene("transition");
    clearLayer();
    hideOverlays();
    showTitles("", "");
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    look.tx = look.ty = look.x = look.y = 0;
    playShot(shot.clip, shot.poster, formatDir, () => showClubCorner(corner));
  }

  function playOpening() {
    setScene("opening");
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    openingIndex = 0;
    const shots = manifest.opening;
    if (shots[1]) preload(asset(shots[1].clip));
    preload(asset(manifest.street.loop, isMobile() ? wideDir : formatDir));

    const run = () => {
      if (scene !== "opening") return;
      if (openingIndex >= shots.length) {
        enterStreet(true);
        return;
      }
      const shot = shots[openingIndex];
      const firstShot = openingIndex === 0;
      if (!firstShot) showTitles(shot.line, shot.title);
      if (shots[openingIndex + 1]) preload(asset(shots[openingIndex + 1].clip));
      playShot(shot.clip, shot.poster, formatDir, () => {
        openingIndex += 1;
        run();
      }, null, firstShot ? () => {
        if (scene === "opening" && openingIndex === 0) showTitles(shot.line, shot.title);
      } : null);
    };

    if (reducedMotion || skipBoot) {
      showPlate(manifest.street.plate, skipBoot ? manifest.street.loop : null, isMobile() ? wideDir : formatDir);
      if (!skipBoot) {
        showTitles("East Side Buffalo", "Montana Ave");
        window.setTimeout(() => enterStreet(false), 900);
        return;
      }
      enterStreet(false);
      return;
    }
    run();
  }

  function skipOpening() {
    if (scene !== "opening") return;
    const live = pictureVideo();
    if (live) {
      live.pause();
      holdFrame(live);
    }
    enterStreet(false);
  }

  function layerPoint(e) {
    const r = layer.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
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

  function tapSlop(e) {
    return e.pointerType === "touch" ? 12 : 7;
  }

  function onPointerDown(e) {
    unlockAudio();
    if (e.target.closest("a, button, dialog, .collection-drawer, #caption")) {
      if (!(scene === "street" && e.target.closest(".doorway")) &&
          !(scene === "club" && e.target.closest(".seat"))) return;
    }
    if (scene === "opening") {
      skipOpening();
      return;
    }
    if (scene === "transition" || scene === "boot") return;

    const p = layerPoint(e);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      startLookX: look.tx,
      startLookY: look.ty,
      kind: "look",
      moved: false,
      pointerType: e.pointerType || "mouse"
    };

    if (scene === "boutique") {
      const index = wardrobe.pick(p.x, p.y);
      if (index >= 0) {
        drag.kind = "garment";
        drag.garment = index;
        drag.mode = wardrobe.inspecting === index ? "twist" : "pending";
        drag.slot0 = wardrobe.items[index].slot;
      } else if (wardrobe.inspecting != null) {
        drag.kind = "garment-empty";
      }
    } else if (scene === "records") {
      const slot = crate.hitSlot(p.x, p.y);
      if (slot >= 0) {
        drag.kind = "sleeve";
        drag.slot = slot;
      } else if (crate.lifted) {
        drag.kind = "sleeve-empty";
      }
    } else if (scene === "club") {
      const seatEl = e.target.closest(".seat");
      if (seatEl) {
        drag.kind = "seat";
        drag.person = seatEl.dataset.person;
      }
    } else if (scene === "street") {
      const doorEl = e.target.closest(".doorway");
      if (doorEl) {
        drag.kind = "door";
        drag.door = doorEl.dataset.door;
      }
    }

    stage.classList.add("is-dragging");
    stage.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (scene === "club") {
      layer.querySelectorAll(".seat").forEach((el) => {
        const r = el.getBoundingClientRect();
        const near = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        el.classList.toggle("is-near", near);
      });
    }

    if (scene === "boutique" && !e.target.closest("a, button, dialog, .collection-drawer, #caption")) {
      const hp = layerPoint(e);
      const hi = wardrobe.pick(hp.x, hp.y);
      if (e.pointerType !== "touch") wardrobe.setHover(hi);
      stage.style.cursor = hi >= 0 ? "pointer" : "";
    } else if (!drag) {
      stage.style.cursor = "";
    }

    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    if (Math.hypot(dx, dy) > 8) drag.moved = true;

    if (drag.kind === "garment") {
      if (drag.mode === "twist") {
        wardrobe.twistBy(e.clientX - drag.lx);
        drag.lx = e.clientX;
        if (dy < -28) drag.mode = "return";
        return;
      }
      if (drag.mode === "pending") {
        if (adx >= 15 && adx > ady * 1.2) {
          drag.mode = "slide";
          wardrobe.beginSlide(drag.garment);
        } else if (Math.abs(dy) >= 16 && ady > adx) {
          drag.mode = "inspect";
          inspectGarment(drag.garment);
        }
      }
      if (drag.mode === "slide") {
        const p = layerPoint(e);
        const rail = wardrobe.rail;
        const x0 = rail[0] ? rail[0][0] : 0.12;
        const x1 = rail[rail.length - 1] ? rail[rail.length - 1][0] : 0.63;
        const rr = wardrobe.rackGeometry();
        const t = drag.slot0 + dx / (layer.clientWidth * (rr.b.x - rr.a.x));
        wardrobe.slideTo(drag.garment, t);
        return;
      }
      if (drag.mode === "inspect" || drag.mode === "return") {
        if (wardrobe.inspecting != null) wardrobe.twistBy(e.clientX - drag.lx);
        drag.lx = e.clientX;
        return;
      }
      return;
    }

    if (drag.kind === "sleeve") {
      if (adx > 36 && adx > ady) {
        drag.mode = "browse";
      } else if (dy < -8) {
        drag.mode = "lift";
        crate.setLiftProgress(drag.slot, Math.min(1, (-dy) / 120));
      }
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
    const dist = Math.hypot(totalX, totalY);
    stage.classList.remove("is-dragging");

    if (drag.kind === "garment") {
      if (drag.mode === "slide") {
        wardrobe.endSlide(drag.garment);
      } else if (drag.mode === "pending" && dist < tapSlop(e)) {
        inspectGarment(drag.garment);
      } else if (drag.mode === "inspect" || drag.mode === "twist" || drag.mode === "return") {
        const p = layerPoint(e);
        const railY = wardrobe.railPoint(wardrobe.items[drag.garment] ? wardrobe.items[drag.garment].slot : 0.5).y * layer.clientHeight;
        if (p.y < railY + 36 && totalY < -20) {
          const rail = wardrobe.rail;
          const x0 = rail[0] ? rail[0][0] : 0.12;
          const x1 = rail[rail.length - 1] ? rail[rail.length - 1][0] : 0.63;
          const t = wardrobe.slotAtX(p.x / layer.clientWidth);
          wardrobe.placeOnHook(t);
          hideCaption();
        }
      } else if (drag.mode === "pending" && totalY >= 16) {
        inspectGarment(drag.garment);
      }
    } else if (drag.kind === "garment-empty" && dist < tapSlop(e)) {
      wardrobe.returnToRack();
      hideCaption();
    } else if (drag.kind === "sleeve") {
      if (drag.mode === "browse") {
        crate.browse(totalX < 0 ? 1 : -1);
        hideCaption();
      } else if (drag.mode === "lift" || dist < tapSlop(e) || totalY < -34) {
        const album = dist < tapSlop(e) || totalY < -34
          ? crate.lift(drag.slot)
          : crate.settleLift(drag.slot);
        if (album) inspectRecord(album);
        else if (crate.lifted) inspectRecord(crate.lifted.album);
        else hideCaption();
      }
    } else if (drag.kind === "sleeve-empty" && dist < tapSlop(e)) {
      crate.returnLifted();
      hideCaption();
    } else if (drag.kind === "seat" && !drag.moved) {
      openPresence(personById(drag.person));
    } else if (scene === "club" && (drag.kind === "look" || drag.kind === "seat") && Math.abs(totalX) > 72 && Math.abs(totalX) > Math.abs(totalY) * 1.15) {
      const maxX = Math.max(0, (picture.offsetWidth - stage.clientWidth) / 2);
      if (clubCorner === "side") {
        if (Math.abs(totalX) > 72) turnClub("head");
      } else if (maxX < 8) {
        if (Math.abs(totalX) > 110) turnClub("side");
      } else if ((drag.startLookX <= -maxX + 14 && totalX < -80) || (drag.startLookX >= maxX - 14 && totalX > 80)) {
        turnClub("side");
      }
    } else if (scene === "street") {
      const door = drag.door ? layer.querySelector(`[data-door="${drag.door}"]`) : nearestDoor(e.clientX);
      const towardDoor = totalY < -48 && Math.abs(totalY) > Math.abs(totalX);
      if (door && towardDoor) walkInto(door.dataset.door);
      else if (door && drag.kind === "door" && !drag.moved) walkInto(door.dataset.door);
    } else if ((scene === "boutique" || scene === "records" || scene === "club") && totalY > 100 && Math.abs(totalX) < 90) {
      leaveRoom();
    } else if (scene === "club" && drag.kind === "look") {
      const near = [...layer.querySelectorAll(".seat.is-near")][0];
      if (near && Math.hypot(totalX, totalY) < 10) openPresence(personById(near.dataset.person));
      else if (!drag.moved && !captionEl.hidden) {
        hideCaption();
        stage.style.setProperty("--look-z", "1");
        layer.querySelectorAll(".seat").forEach((el) => el.classList.remove("is-active"));
      }
    }

    drag = null;
  }

  function tick() {
    applyLook();
    if (scene === "records") {
      crate.resize();
      crate.tick();
    }
    if (scene === "boutique" && wardrobeMounted) {
      const canvas = wardrobe.canvas;
      if (canvas && (wardrobe._cssW !== canvas.clientWidth || wardrobe._cssH !== canvas.clientHeight)) {
        wardrobe._cssW = canvas.clientWidth;
        wardrobe._cssH = canvas.clientHeight;
        wardrobe.resize();
      }
    }
    requestAnimationFrame(tick);
  }

  function unlockAudio() {
    if (reducedMotion) return;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
      const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = audioCtx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 680;
      const gain = audioCtx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start();
      ambience = { filter, gain };
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function setAmbience(kind) {
    if (!ambience || !audioCtx) return;
    const now = audioCtx.currentTime;
    const level = kind === "street" ? 0.045 : kind === "club" ? 0.018 : 0.022;
    const cutoff = kind === "street" ? 900 : 420;
    ambience.gain.gain.cancelScheduledValues(now);
    ambience.gain.gain.linearRampToValueAtTime(level, now + 0.8);
    ambience.filter.frequency.setTargetAtTime(cutoff, now, 0.4);
  }

  quietMark.addEventListener("click", (e) => {
    e.stopPropagation();
    if (roomMenu.open) closeMenu();
    else {
      roomMenu.show();
      quietMark.setAttribute("aria-expanded", "true");
    }
  });

  roomExit.addEventListener("click", (e) => {
    e.stopPropagation();
    leaveRoom();
  });

  viewAll.addEventListener("click", (e) => {
    e.stopPropagation();
    if (wardrobe.inspecting != null) {
      wardrobe.returnToRack();
      hideCaption();
    }
    viewAll.hidden = true;
    collection.hidden = false;
  });

  collectionClose.addEventListener("click", (e) => {
    e.stopPropagation();
    closeCollection();
  });

  roomMenu.querySelectorAll("[data-place]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      goPlace(el.dataset.place);
    });
  });

  stage.addEventListener("wheel", (e) => {
    if (scene !== "boutique" || !collection.hidden || roomMenu.open) return;
    e.preventDefault();
    const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    wardrobe.scrollRack(raw * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? stage.clientHeight : 1));
  }, { passive: false });

  stage.addEventListener("pointerleave", () => {
    if (!drag) {
      wardrobe.setHover(-1);
      stage.style.cursor = "";
    }
  });

  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (scene === "opening") skipOpening();
      else if (roomMenu.open) closeMenu();
      else if (!collection.hidden) closeCollection();
      else if (wardrobe.inspecting != null) {
        wardrobe.returnToRack();
        hideCaption();
      } else if (crate.lifted) {
        crate.returnLifted();
        hideCaption();
      } else if (scene === "boutique" || scene === "records" || scene === "club") leaveRoom();
    }
  });

  window.addEventListener("resize", () => {
    formatKey = isMobile() ? "mobile" : "desktop";
    formatDir = manifest ? manifest.formats[formatKey].dir : formatDir;
    if (scene === "street") enterStreet(false);
    else if (scene === "boutique" || scene === "records" || scene === "club") enterInterior(scene === "club" ? "club" : scene);
    else if (activeExit) activeExit.resize();
    else fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
  });

  window.__WORLD = {
    getScene: () => scene,
    skipOpening,
    goPlace,
    enterInterior,
    walkInto,
    inspectGarment,
    wardrobe,
    crate,
    layerPoint,
    pictureVideo
  };

  async function boot() {
    formatKey = isMobile() ? "mobile" : "desktop";
    const res = await fetch("assets/cinematic/manifest.json?v=" + ASSET_VERSION, { cache: "no-cache" });
    manifest = await res.json();
    formatDir = manifest.formats[formatKey].dir;
    tick();
    playOpening();
  }

  boot().catch((err) => {
    console.error(err);
    showTitles("Montana Ave", "The block is quiet");
  });
})();
