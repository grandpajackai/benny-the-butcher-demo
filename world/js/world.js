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
  const foreEl = document.getElementById("fore");
  const shadeEl = document.getElementById("shade");
  const hangersEl = document.getElementById("hangers");
  const compositeEl = document.getElementById("composite");
  const compositeCtx = compositeEl.getContext("2d");
  const imageCache = new Map();
  let plateImage = null;
  const layer = document.getElementById("world-layer");
  const titles = document.getElementById("titles");
  const titleKicker = document.getElementById("title-kicker");
  const titleMain = document.getElementById("title-main");
  const presenceEl = document.getElementById("presence");
  const inspectEl = document.getElementById("inspect");
  const quietMark = document.getElementById("quiet-mark");
  const quietPanel = document.getElementById("quiet-panel");
  const roomExit = document.getElementById("room-exit");
  const edgeCue = document.getElementById("edge-cue");
  const roomSwitch = document.getElementById("room-switch");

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
  let clubCorner = "head";
  let slideGarment = null;
  let plateAspect = 16 / 9;
  let wideDir = "desktop/";
  const preloadCache = new Map();
  const holdCanvas = document.createElement("canvas");

  let audioCtx = null;
  let ambience = null;

  function isMobile() {
    return window.innerWidth < 820 || window.innerHeight > window.innerWidth;
  }

  function asset(name, dir) {
    if (!name) return "";
    const folder = dir || formatDir;
    return "assets/cinematic/" + folder + name;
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
    const canNav = place === "street" || inRoom;
    if (roomExit) roomExit.hidden = !inRoom;
    if (edgeCue) edgeCue.hidden = !inRoom;
    if (roomSwitch) roomSwitch.hidden = !canNav;
    document.querySelectorAll("[data-place]").forEach((el) => {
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

  function hideOverlays() {
    presenceEl.hidden = true;
    inspectEl.hidden = true;
    presenceEl.innerHTML = "";
    inspectEl.innerHTML = "";
    if (inspectAlbum) {
      inspectAlbum.pulled = 0;
      inspectAlbum.x = inspectAlbum.homeX;
      inspectAlbum.y = inspectAlbum.homeY;
      inspectAlbum.rot = inspectAlbum.homeRot;
      inspectAlbum.el.classList.remove("is-pulled");
    }
    inspectAlbum = null;
    garments.forEach((g) => {
      g.el.classList.remove("is-forward", "is-held");
      g.seated = true;
      g.x = g.homeX;
      g.y = g.homeY;
    });
    if (hangersEl) hangersEl.style.zIndex = "5";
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

  function playShot(src, poster, dir, onEnded) {
    const gen = ++handoffGen;
    const outgoing = pictureVideo();
    if (outgoing) holdFrame(outgoing);
    else if (poster) {
      plateEl.src = asset(poster, dir);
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
    const finish = () => {
      if (gen !== handoffGen || !faded || !ended) return;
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
        if (incoming.ended) ended = true;
        finish();
      });
    }).catch(() => {
      if (gen !== handoffGen) return;
      plateEl.classList.remove("is-off");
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

  function applyLook() {
    look.x += (look.tx - look.x) * 0.14;
    look.y += (look.ty - look.y) * 0.14;
    stage.style.setProperty("--look-x", look.x.toFixed(2) + "px");
    stage.style.setProperty("--look-y", look.y.toFixed(2) + "px");
  }

  function clampLook() {
    const maxX = Math.max(0, (picture.offsetWidth - stage.clientWidth) / 2);
    const maxY = Math.max(0, (picture.offsetHeight - stage.clientHeight) / 2);
    look.tx = Math.max(-maxX, Math.min(maxX, look.tx));
    look.ty = Math.max(-maxY, Math.min(maxY, look.ty));
  }

  function clearLayer() {
    layer.innerHTML = "";
    garments = [];
    sleeves = [];
    held = null;
    foreEl.hidden = true;
    foreEl.style.zIndex = "5";
    foreEl.removeAttribute("src");
    shadeEl.hidden = true;
    hangersEl.hidden = true;
    shadeEl.removeAttribute("src");
    hangersEl.removeAttribute("src");
    compositeEl.hidden = true;
    plateImage = null;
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

  function sizeComposite() {
    const w = Math.max(1, picture.clientWidth);
    const h = Math.max(1, picture.clientHeight);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (compositeEl.width !== Math.round(w * dpr) || compositeEl.height !== Math.round(h * dpr)) {
      compositeEl.width = Math.round(w * dpr);
      compositeEl.height = Math.round(h * dpr);
    }
    compositeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function polyPath(points, w, h) {
    compositeCtx.beginPath();
    points.forEach((p, i) => {
      const x = p[0] * w;
      const y = p[1] * h;
      if (i === 0) compositeCtx.moveTo(x, y);
      else compositeCtx.lineTo(x, y);
    });
    compositeCtx.closePath();
  }

  function pictureSource() {
    const live = pictureVideo();
    if (live) return live;
    if (plateImage) return plateImage;
    if (plateEl.naturalWidth) return plateEl;
    return null;
  }

  function drawPlateClip(points, w, h) {
    const src = pictureSource();
    if (!src || !points) return;
    compositeCtx.save();
    polyPath(points, w, h);
    compositeCtx.clip();
    compositeCtx.drawImage(src, 0, 0, w, h);
    compositeCtx.restore();
  }

  function drawTriangle(img, s0, s1, s2, d0, d1, d2) {
    compositeCtx.save();
    compositeCtx.beginPath();
    compositeCtx.moveTo(d0[0], d0[1]);
    compositeCtx.lineTo(d1[0], d1[1]);
    compositeCtx.lineTo(d2[0], d2[1]);
    compositeCtx.closePath();
    compositeCtx.clip();
    const denom = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
    if (Math.abs(denom) < 1e-6) {
      compositeCtx.restore();
      return;
    }
    const m11 = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / denom;
    const m12 = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / denom;
    const m21 = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / denom;
    const m22 = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / denom;
    const dx = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;
    const dy = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;
    compositeCtx.transform(m11, m12, m21, m22, dx, dy);
    compositeCtx.drawImage(img, 0, 0);
    compositeCtx.restore();
  }

  function drawImageQuad(img, quad, w, h) {
    if (!img) return;
    const dst = quad.map(([x, y]) => [x * w, y * h]);
    const steps = 10;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const bilerp = (u, v) => {
      const top = [dst[0][0] + (dst[1][0] - dst[0][0]) * u, dst[0][1] + (dst[1][1] - dst[0][1]) * u];
      const bot = [dst[3][0] + (dst[2][0] - dst[3][0]) * u, dst[3][1] + (dst[2][1] - dst[3][1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    };
    for (let y = 0; y < steps; y++) {
      for (let x = 0; x < steps; x++) {
        const u0 = x / steps;
        const v0 = y / steps;
        const u1 = (x + 1) / steps;
        const v1 = (y + 1) / steps;
        const s00 = [u0 * iw, v0 * ih];
        const s10 = [u1 * iw, v0 * ih];
        const s01 = [u0 * iw, v1 * ih];
        const s11 = [u1 * iw, v1 * ih];
        drawTriangle(img, s00, s10, s01, bilerp(u0, v0), bilerp(u1, v0), bilerp(u0, v1));
        drawTriangle(img, s10, s11, s01, bilerp(u1, v0), bilerp(u1, v1), bilerp(u0, v1));
      }
    }
  }

  function merchFile(item) {
    return "../" + item.image;
  }

  function hangingFile(item) {
    const names = {
      "excelsior-tee": "premium-limited-edition-excelsior-t-shirt",
      "pyrex-hoodie": "premium-limited-edition-pyrex-hoodie",
      "tilted-pyrex-hoodie": "tilted-pyrex-hoodie-forest-green-yellow",
      "excelsior-hat": "premium-limited-edition-excelsior-hat"
    };
    return "assets/cinematic/merch-hanging/" + (names[item.id] || item.id) + ".webp";
  }

  function measureHook(img) {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        if (data[(y * c.width + x) * 4 + 3] > 28) return y / c.height;
      }
    }
    return 0.06;
  }

  function railYAt(rack, x) {
    const pts = rack.rail || [[rack.x0, rack.y0], [rack.x1, rack.y1]];
    if (x <= pts[0][0]) return pts[0][1];
    if (x >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];
    for (let i = 0; i < pts.length - 1; i++) {
      if (x >= pts[i][0] && x <= pts[i + 1][0]) {
        const t = (x - pts[i][0]) / Math.max(1e-6, pts[i + 1][0] - pts[i][0]);
        return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t;
      }
    }
    return pts[pts.length - 1][1];
  }

  function railBand(rack) {
    const pts = rack.rail || [];
    if (pts.length < 2) return rack.hangers;
    const top = pts.map(([x, y]) => [x, y - 0.008]);
    const bot = pts.map(([x, y]) => [x, y + 0.007]).reverse();
    return top.concat(bot);
  }

  function drawLitGarment(img, dw, dh, forward) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(dw));
    canvas.height = Math.max(1, Math.round(dh));
    const ctx = canvas.getContext("2d");
    ctx.filter = forward
      ? "brightness(0.52) saturate(0.74) contrast(1.05) sepia(0.16) blur(0.25px)"
      : "brightness(0.48) saturate(0.72) contrast(1.06) sepia(0.18) blur(0.3px)";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    ctx.filter = "none";
    ctx.globalCompositeOperation = "source-atop";
    const light = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    light.addColorStop(0, "rgba(18, 12, 8, 0.28)");
    light.addColorStop(0.45, "rgba(42, 28, 16, 0.08)");
    light.addColorStop(1, "rgba(78, 52, 28, 0.16)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function rackOverlay(item) {
    return "assets/cinematic/rack/" + formatKey + "/" + item.id + ".png";
  }

  function cacheQuad(img, quad, w, h) {
    if (!img || !quad) return null;
    const canvas = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawImageQuadOn(ctx, img, quad, w, h);
    return canvas;
  }

  function drawImageQuadOn(ctx, img, quad, w, h) {
    const dst = quad.map(([x, y]) => [x * w, y * h]);
    const steps = 8;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const bilerp = (u, v) => {
      const top = [dst[0][0] + (dst[1][0] - dst[0][0]) * u, dst[0][1] + (dst[1][1] - dst[0][1]) * u];
      const bot = [dst[3][0] + (dst[2][0] - dst[3][0]) * u, dst[3][1] + (dst[2][1] - dst[3][1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    };
    const tri = (s0, s1, s2, d0, d1, d2) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(d0[0], d0[1]);
      ctx.lineTo(d1[0], d1[1]);
      ctx.lineTo(d2[0], d2[1]);
      ctx.closePath();
      ctx.clip();
      const denom = s0[0] * (s1[1] - s2[1]) + s1[0] * (s2[1] - s0[1]) + s2[0] * (s0[1] - s1[1]);
      if (Math.abs(denom) < 1e-6) {
        ctx.restore();
        return;
      }
      const m11 = (d0[0] * (s1[1] - s2[1]) + d1[0] * (s2[1] - s0[1]) + d2[0] * (s0[1] - s1[1])) / denom;
      const m12 = (d0[1] * (s1[1] - s2[1]) + d1[1] * (s2[1] - s0[1]) + d2[1] * (s0[1] - s1[1])) / denom;
      const m21 = (d0[0] * (s2[0] - s1[0]) + d1[0] * (s0[0] - s2[0]) + d2[0] * (s1[0] - s0[0])) / denom;
      const m22 = (d0[1] * (s2[0] - s1[0]) + d1[1] * (s0[0] - s2[0]) + d2[1] * (s1[0] - s0[0])) / denom;
      const dx = (d0[0] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[0] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[0] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;
      const dy = (d0[1] * (s1[0] * s2[1] - s2[0] * s1[1]) + d1[1] * (s2[0] * s0[1] - s0[0] * s2[1]) + d2[1] * (s0[0] * s1[1] - s1[0] * s0[1])) / denom;
      ctx.transform(m11, m12, m21, m22, dx, dy);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    };
    for (let y = 0; y < steps; y++) {
      for (let x = 0; x < steps; x++) {
        const u0 = x / steps;
        const v0 = y / steps;
        const u1 = (x + 1) / steps;
        const v1 = (y + 1) / steps;
        tri([u0 * iw, v0 * ih], [u1 * iw, v0 * ih], [u0 * iw, v1 * ih], bilerp(u0, v0), bilerp(u1, v0), bilerp(u0, v1));
        tri([u1 * iw, v0 * ih], [u1 * iw, v1 * ih], [u0 * iw, v1 * ih], bilerp(u1, v0), bilerp(u1, v1), bilerp(u0, v1));
      }
    }
  }

  function renderComposite() {
    if (scene !== "boutique" && scene !== "records") return;
    const { w, h } = sizeComposite();
    compositeCtx.clearRect(0, 0, w, h);

    if (scene === "boutique") {
      const rack = rackSpec(manifest.interiors.boutique);
      const isFree = (g) => (held && held.g === g) || g.el.classList.contains("is-forward") || !g.seated;
      const drawOne = (g) => {
        const img = g.image;
        if (!img) return;
        const forward = g.el.classList.contains("is-forward") || (held && held.g === g);
        const pull = Math.max(0, Math.min(1, (g.y - g.homeY) / Math.max(40, h * 0.12)));
        const hang = rack.hang || { drop: 0.56 };
        const seatedH = h * hang.drop;
        const forwardH = Math.min(h * (isMobile() ? 0.58 : 0.70), seatedH * 1.32);
        const dh = seatedH + (forwardH - seatedH) * (forward ? 1 : pull);
        const dw = dh * ((img.naturalWidth || img.width) / Math.max(1, img.naturalHeight || img.height));
        const cx = (forward || !g.seated ? g.x + g.drawW / 2 : g.homeX + g.hangW / 2);
        const rail = railYAt(rack, cx / w) * h;
        const hook = (g.hook || 0.06) * dh;
        const dy = rail - hook + (forward ? h * 0.012 : 0);
        compositeCtx.save();
        compositeCtx.translate(cx, rail);
        compositeCtx.rotate((g.rot || 0) * Math.PI / 180);
        compositeCtx.shadowColor = forward ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.30)";
        compositeCtx.shadowBlur = forward ? 32 : 14;
        compositeCtx.shadowOffsetY = forward ? 18 : 8;
        compositeCtx.filter = forward
          ? "brightness(0.72) sepia(0.12) saturate(0.88) contrast(1.04)"
          : "brightness(0.70) sepia(0.14) saturate(0.84) contrast(1.02)";
        compositeCtx.drawImage(img, -dw / 2, dy - rail, dw, dh);
        compositeCtx.restore();
        g.drawW = dw;
        g.drawH = dh;
        g.hangW = dw;
      };
      garments.forEach((g) => {
        if (!isFree(g)) drawOne(g);
      });
      if (rack.base) drawPlateClip(rack.base, w, h);
      drawPlateClip(railBand(rack), w, h);
      garments.forEach((g) => {
        if (isFree(g)) drawOne(g);
      });
      drawPlateClip(railBand(rack), w, h);
    }

    if (scene === "records") {
      const interior = manifest.interiors.records;
      sleeves.forEach((s) => {
        if (!s.image) return;
        const free = (held && held.s === s) || inspectAlbum === s || !s.seated;
        if (!free) {
          if (!s.cache || s.cacheW !== w || s.cacheH !== h) {
            s.cache = cacheQuad(s.image, s.quad, w, h);
            s.cacheW = w;
            s.cacheH = h;
          }
          if (s.cache) {
            compositeCtx.save();
            compositeCtx.filter = "brightness(0.36) saturate(0.70) sepia(0.18)";
            compositeCtx.drawImage(s.cache, 0, 0, w, h);
            compositeCtx.restore();
          }
        } else {
          compositeCtx.save();
          compositeCtx.beginPath();
          s.quad.forEach((p, i) => {
            const x = p[0] * w;
            const y = p[1] * h;
            if (i === 0) compositeCtx.moveTo(x, y);
            else compositeCtx.lineTo(x, y);
          });
          compositeCtx.closePath();
          compositeCtx.fillStyle = "rgba(10, 7, 5, 0.9)";
          compositeCtx.fill();
          compositeCtx.restore();
        }
      });
      const lip = interior.crateLip && (interior.crateLip[formatKey] || interior.crateLip.desktop);
      if (lip && !inspectAlbum) drawPlateClip(lip, w, h);
      sleeves.forEach((s) => {
        if (!s.image) return;
        const free = (held && held.s === s) || inspectAlbum === s || !s.seated;
        if (!free) return;
        const inspecting = inspectAlbum === s;
        const pullT = Math.min(1, (s.pulled || 0) / 160);
        const tilt = inspecting ? 0.02 : 0.045 + pullT * 0.03;
        compositeCtx.save();
        compositeCtx.filter = inspecting
          ? "brightness(0.44) saturate(0.74) contrast(1.04) sepia(0.18)"
          : "brightness(0.34) saturate(0.70) contrast(1.05) sepia(0.2)";
        compositeCtx.shadowColor = "rgba(0,0,0,0.72)";
        compositeCtx.shadowBlur = inspecting ? 22 : 16;
        compositeCtx.shadowOffsetY = inspecting ? 14 : 10;
        const quad = [
          [(s.x + s.sw * tilt) / w, s.y / h],
          [(s.x + s.sw) / w, (s.y + s.sh * 0.03) / h],
          [(s.x + s.sw * (1 - tilt * 0.7)) / w, (s.y + s.sh) / h],
          [s.x / w, (s.y + s.sh * 0.97) / h]
        ];
        drawImageQuad(s.image, quad, w, h);
        compositeCtx.restore();
      });
    }
  }

  function enterStreet(fromSettle) {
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
    preload(asset(manifest.transitions.boutique.clip));
    preload(asset(manifest.transitions.records.clip));
    preload(asset(manifest.transitions.club.clip));
    preload(asset(manifest.transitions.boutique.exitClip));
    preload(asset(manifest.transitions.records.exitClip));
    preload(asset(manifest.transitions.club.exitClip));
    setAmbience("street");
    if (fromSettle) stage.classList.add("is-settled");
  }

  function leaveRoom() {
    if (scene !== "boutique" && scene !== "records" && scene !== "club") return;
    const place = scene;
    hideOverlays();
    quietPanel.hidden = true;
    quietMark.setAttribute("aria-expanded", "false");
    stage.classList.remove("menu-open");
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
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    look.tx = look.ty = look.x = look.y = 0;
    playShot(tr.exitClip || tr.clip, tr.exitPoster || tr.poster, formatDir, () => enterStreet(false));
  }

  function goPlace(place) {
    quietPanel.hidden = true;
    quietMark.setAttribute("aria-expanded", "false");
    stage.classList.remove("menu-open");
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
    playShot(tr.clip, tr.poster, formatDir, () => enterInterior(place));
  }

  function enterInterior(place) {
    hideOverlays();
    showTitles("", "");
    clearLayer();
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
      buildRack(interior, dir);
      setAmbience("room");
    } else if (place === "records") {
      setScene("records");
      buildCrate(interior, dir);
      setAmbience("room");
    } else {
      setScene("club");
      clubCorner = "head";
      buildClub(interior);
      setAmbience("club");
      const side = interior.side;
      if (side) {
        preload(asset(side.turnToSide.clip));
        preload(asset(side.loop, isMobile() ? formatDir : formatDir));
      }
    }
    const exit = manifest.transitions[place];
    if (exit && exit.exitClip) preload(asset(exit.exitClip));
  }

  function rackSpec(interior) {
    const rack = interior.rack || {};
    return rack[formatKey] || rack.desktop;
  }

  function lightGarment(item) {
    return /champ|pyrex|racing|thank-god|excelsior-t/.test(item.image);
  }

  function darkGarment(item) {
    return /carnicero-hoodie\.png|carnicero-tee-black|tilted-pyrex|halloween/.test(item.image);
  }

  function buildRack(interior, dir) {
    const rack = rackSpec(interior);
    compositeEl.hidden = false;
    slideGarment = null;
    loadImage(asset(interior.plate, dir)).then((img) => {
      plateImage = img;
    });
    const slide = interior.slide;
    if (slide) {
      preload(asset(slide.clip));
      preload(asset(slide.poster));
    }
    const items = DATA.merch.filter((item) => item.category !== "Headwear").slice(0, 12);
    items.forEach((item, i) => {
      const el = document.createElement("div");
      el.className = "garment";
      el.dataset.index = String(i);
      el.setAttribute("aria-label", item.title);
      layer.appendChild(el);
      const g = {
        el,
        item,
        i,
        image: null,
        hook: 0.06,
        slot: null,
        x: 0,
        y: 0,
        homeX: 0,
        homeY: 0,
        drawW: 120,
        drawH: 220,
        hangW: 120,
        rot: 0,
        spin: 0,
        seated: true,
        slid: false
      };
      loadImage(hangingFile(item)).then((loaded) => {
        if (!loaded) return;
        g.image = loaded;
        g.hook = measureHook(loaded);
        layoutRack(rackSpec(interior), false);
      });
      garments.push(g);
    });
    layoutRack(rack, true);
  }

  function layoutRack(rack, snap) {
    const W = layer.clientWidth;
    const H = layer.clientHeight;
    const hang = rack.hang || { x0: rack.x0, x1: rack.x1, drop: 0.56 };
    const n = Math.max(1, garments.length);
    garments.forEach((g, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const cx = (hang.x0 + (hang.x1 - hang.x0) * t) * W;
      const dh = H * hang.drop;
      const aspect = g.image
        ? (g.image.naturalWidth || g.image.width) / Math.max(1, g.image.naturalHeight || g.image.height)
        : 0.78;
      const dw = dh * aspect;
      const rail = railYAt(rack, cx / W) * H;
      const homeY = rail - (g.hook || 0.06) * dh;
      g.hangW = dw;
      g.drawW = dw;
      g.drawH = dh;
      g.homeX = cx - dw / 2;
      g.homeY = homeY;
      g.el.style.width = Math.max(36, dw * 0.42) + "px";
      g.el.style.height = dh + "px";
      g.el.style.zIndex = String(10 + i);
      const hitX = cx - Math.max(36, dw * 0.42) / 2;
      g.el.style.transform = `translate3d(${hitX.toFixed(1)}px, ${homeY.toFixed(1)}px, 0)`;
      if (snap || g.seated) {
        g.x = g.homeX;
        g.y = g.homeY;
        g.seated = true;
      }
    });
  }

  function solveHomography(src, dst) {
    const a = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i];
      const [u, v] = dst[i];
      a.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
      a.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let col = 0; col < 8; col++) {
      let pivot = col;
      for (let row = col + 1; row < 8; row++) {
        if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
      }
      const tmp = a[col];
      a[col] = a[pivot];
      a[pivot] = tmp;
      const div = a[col][col] || 1e-8;
      for (let k = col; k < 9; k++) a[col][k] /= div;
      for (let row = 0; row < 8; row++) {
        if (row === col) continue;
        const f = a[row][col];
        for (let k = col; k < 9; k++) a[row][k] -= f * a[col][k];
      }
    }
    return [a[0][8], a[1][8], a[2][8], a[3][8], a[4][8], a[5][8], a[6][8], a[7][8], 1];
  }

  function quadTransform(quad, baseW, baseH) {
    const dst = quad.map(([x, y]) => [x * layer.clientWidth, y * layer.clientHeight]);
    const src = [[0, 0], [baseW, 0], [baseW, baseH], [0, baseH]];
    const h = solveHomography(src, dst);
    return `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,${h[8]})`;
  }

  function buildCrate(interior, dir) {
    compositeEl.hidden = false;
    loadImage(asset(interior.plate, dir)).then((img) => {
      plateImage = img;
    });
    const slots = (interior.slots && (interior.slots[formatKey] || interior.slots.desktop)) || [];
    const albums = DATA.discography.filter((a) => a.cover.indexOf("assets/albums/") === 0);
    albums.slice(0, slots.length).forEach((album, i) => {
      const slot = slots[i];
      const el = document.createElement("div");
      el.className = "sleeve";
      el.dataset.index = String(i);
      el.innerHTML = `<img src="${album.cover}" alt="${album.title}" />`;
      layer.appendChild(el);
      const xs = slot.quad.map((p) => p[0]);
      const ys = slot.quad.map((p) => p[1]);
      const homeX = Math.min(...xs) * layer.clientWidth;
      const homeY = Math.min(...ys) * layer.clientHeight;
      const sw = (Math.max(...xs) - Math.min(...xs)) * layer.clientWidth;
      const sh = (Math.max(...ys) - Math.min(...ys)) * layer.clientHeight;
      const sleeve = {
        el,
        album,
        i,
        image: null,
        quad: slot.quad,
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        rot: 0,
        homeRot: 0,
        yaw: 0,
        pulled: 0,
        sw: Math.max(120, sw),
        sh: Math.max(120, sh),
        seated: true
      };
      loadImage(album.cover).then((img) => {
        sleeve.image = img;
      });
      sleeves.push(sleeve);
      el.style.left = homeX + "px";
      el.style.top = homeY + "px";
      el.style.width = Math.max(80, sw) + "px";
      el.style.height = Math.max(80, sh) + "px";
      el.style.zIndex = String(4 + i);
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
      const wide = false;
      fitPicture(isMobile() ? 9 / 16 : 16 / 9, wide);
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
    const dir = corner === "side" || clubCorner === "side" ? formatDir : sceneDir(isMobile() && interior.wideOnMobile);
    setScene("transition");
    clearLayer();
    hideOverlays();
    showTitles("", "");
    fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
    look.tx = look.ty = look.x = look.y = 0;
    playShot(shot.clip, shot.poster, formatDir, () => showClubCorner(corner));
  }

  function settleGarment(g) {
    presenceEl.hidden = true;
    inspectEl.hidden = false;
    const item = g.item;
    g.seated = false;
    g.el.classList.add("is-forward");
    g.spin = (g.spin || 0) + 1.6;
    inspectEl.innerHTML = `
      <h2>${item.title}</h2>
      <a href="${item.shopifyUrl}" target="_blank" rel="noopener">Shop</a>
    `;
  }

  function inspectGarment(g) {
    settleGarment(g);
  }

  function inspectRecord(sleeve) {
    presenceEl.hidden = true;
    inspectEl.hidden = false;
    inspectAlbum = sleeve;
    recordTurn = sleeve.rot;
    sleeve.el.classList.add("is-pulled");
    sleeve.el.style.zIndex = "20";
    const album = sleeve.album;
    inspectEl.innerHTML = `
      <h2>${album.title}</h2>
      <a href="${album.spotifyUrl}" target="_blank" rel="noopener">Spotify</a>
    `;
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
      showTitles(shot.line, shot.title);
      if (shots[openingIndex + 1]) preload(asset(shots[openingIndex + 1].clip));
      playShot(shot.clip, shot.poster, formatDir, () => {
        openingIndex += 1;
        run();
      });
    };

    if (reducedMotion) {
      showPlate(manifest.street.plate, null, isMobile() ? wideDir : formatDir);
      showTitles("East Side Buffalo", "Montana Ave");
      window.setTimeout(() => enterStreet(false), 900);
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

  function onPointerDown(e) {
    unlockAudio();
    if (e.target.closest("a, button.room-exit, .room-switch, .quiet-mark, .quiet-panel, .presence, .inspect")) return;
    if (scene === "opening") {
      skipOpening();
      return;
    }
    if (scene === "transition" || scene === "boot") return;

    let garmentEl = e.target.closest(".garment");
    if (scene === "boutique") {
      const p0 = layerPoint(e);
      let best = null;
      let bestDist = Infinity;
      garments.forEach((g) => {
        const cx = g.homeX + g.hangW / 2;
        const cy = g.homeY + g.drawH * 0.42;
        const dist = Math.hypot(p0.x - cx, (p0.y - cy) * 0.35);
        const hitW = Math.max(28, g.hangW * 0.38);
        if (Math.abs(p0.x - cx) <= hitW && p0.y >= g.homeY - 8 && p0.y <= g.homeY + g.drawH && dist < bestDist) {
          bestDist = dist;
          best = g.el;
        }
      });
      if (best) garmentEl = best;
    }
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
      const p = layerPoint(e);
      garments.forEach((other) => other.el.classList.remove("is-forward"));
      g.seated = false;
      g.x = g.homeX;
      g.y = g.homeY;
      held = { type: "garment", g, ox: p.x - g.x, oy: p.y - g.y };
      g.el.classList.add("is-held");
      g.el.style.zIndex = "30";
      hangersEl.style.zIndex = "3";
      drag.kind = "garment";
    } else if (sleeveEl && scene === "records") {
      const s = sleeves[Number(sleeveEl.dataset.index)];
      const p = layerPoint(e);
      const box = sleeveEl.getBoundingClientRect();
      const layerBox = layer.getBoundingClientRect();
      s.seated = false;
      s.x = box.left - layerBox.left;
      s.y = box.top - layerBox.top;
      s.sw = Math.max(110, box.width);
      s.sh = Math.max(110, box.height);
      held = { type: "sleeve", s, ox: p.x - s.x, oy: p.y - s.y };
      s.el.classList.add("is-held");
      s.el.style.zIndex = "30";
      foreEl.style.zIndex = "3";
      drag.kind = "sleeve";
    } else if (seatEl && scene === "club") {
      drag.kind = "seat";
      drag.person = seatEl.dataset.person;
    } else if (doorEl && scene === "street") {
      drag.kind = "door";
      drag.door = doorEl.dataset.door;
    } else if (inspectAlbum && e.target.closest(".sleeve")) {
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
        const near = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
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
      const p = layerPoint(e);
      g.x = p.x - held.ox;
      g.y = p.y - held.oy;
      g.vx = dx;
      g.vy = dy;
      g.rot = Math.max(-10, Math.min(10, dx * 0.28));
      return;
    }

    if (drag.kind === "sleeve" && held && held.type === "sleeve") {
      const s = held.s;
      const p = layerPoint(e);
      s.seated = false;
      s.x = p.x - held.ox;
      s.y = p.y - held.oy;
      s.pulled = Math.max(0, s.homeY - s.y);
      s.rot = (e.clientX - drag.x) * 0.08;
      return;
    }

    if (drag.kind === "turn" && inspectAlbum) {
      recordTurn += dx * 0.45;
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
      if (pulled > 48 || !drag.moved) inspectGarment(g);
      else {
        hideOverlays();
        g.seated = true;
        hangersEl.style.zIndex = "5";
      }
      g.rot = 0;
      held = null;
    } else if (drag.kind === "sleeve" && held && held.type === "sleeve") {
      const s = held.s;
      s.el.classList.remove("is-held");
      if (s.pulled > 56 || !drag.moved) inspectRecord(s);
      else {
        s.x = s.homeX;
        s.y = s.homeY;
        s.rot = s.homeRot;
        s.seated = true;
        s.el.style.zIndex = String(4 + s.i);
        foreEl.style.zIndex = "5";
      }
      held = null;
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
    } else if ((scene === "boutique" || scene === "records" || scene === "club") && drag.y < 72 && totalY > 56 && Math.abs(totalX) < 120) {
      leaveRoom();
    } else if (scene === "club" && drag.kind === "look") {
      const near = [...layer.querySelectorAll(".seat.is-near")][0];
      if (near && Math.hypot(totalX, totalY) < 10) openPresence(personById(near.dataset.person));
    }

    drag = null;
  }

  function tick() {
    applyLook();

    if (scene === "boutique") {
      const rack = rackSpec(manifest.interiors.boutique);
      garments.forEach((g) => {
        if (g.el.classList.contains("is-forward")) {
          const tx = layer.clientWidth * (isMobile() ? 0.5 : 0.42) - g.drawW / 2;
          g.x += (tx - g.x) * 0.12;
          g.y += (g.homeY - g.y) * 0.12;
        } else if (!(held && held.g === g)) {
          g.x += (g.homeX - g.x) * 0.16;
          g.y += (g.homeY - g.y) * 0.16;
          if (Math.hypot(g.homeX - g.x, g.homeY - g.y) < 2) g.seated = true;
        }
        if (!(held && held.g === g)) {
          g.spin = (g.spin || 0) + (-(g.rot || 0) * 0.08);
          g.spin *= 0.9;
          g.rot = (g.rot || 0) + g.spin;
          if (Math.abs(g.rot) < 0.04 && Math.abs(g.spin) < 0.04) {
            g.rot = 0;
            g.spin = 0;
          }
        }
        const free = (held && held.g === g) || g.el.classList.contains("is-forward") || !g.seated;
        const hitW = Math.max(40, (free ? g.drawW : g.hangW) * (free ? 0.72 : 0.46));
        const cx = (free ? g.x + g.drawW / 2 : g.homeX + g.hangW / 2);
        g.el.style.width = hitW + "px";
        g.el.style.height = g.drawH + "px";
        g.el.style.transform = `translate3d(${(cx - hitW / 2).toFixed(1)}px, ${(free ? g.y : g.homeY).toFixed(1)}px, 0)`;
      });
      if (rack && garments.length) {
        const hang = rack.hang || { drop: 0.56 };
        const expectH = layer.clientHeight * hang.drop;
        if (Math.abs(garments[0].drawH - expectH) > 8 && garments[0].seated) layoutRack(rack, false);
      }
      renderComposite();
    }

    if (scene === "records") {
      sleeves.forEach((s) => {
        if (inspectAlbum === s) {
          const targetW = Math.min(layer.clientWidth * 0.34, 320);
          s.sw += (targetW - s.sw) * 0.12;
          s.sh = s.sw;
          const tx = layer.clientWidth * 0.5 - s.sw / 2;
          const ty = layer.clientHeight * 0.14;
          s.x += (tx - s.x) * 0.12;
          s.y += (ty - s.y) * 0.12;
        } else if (!(held && held.s === s)) {
          s.x += (s.homeX - s.x) * 0.16;
          s.y += (s.homeY - s.y) * 0.16;
          if (Math.hypot(s.homeX - s.x, s.homeY - s.y) < 2) s.seated = true;
        }
        const free = (held && held.s === s) || inspectAlbum === s || !s.seated;
        if (free) {
          s.el.style.left = s.x + "px";
          s.el.style.top = s.y + "px";
          s.el.style.width = s.sw + "px";
          s.el.style.height = s.sh + "px";
        }
      });
      renderComposite();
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
    const open = quietPanel.hidden;
    quietPanel.hidden = !open;
    quietMark.setAttribute("aria-expanded", String(open));
    stage.classList.toggle("menu-open", open);
  });

  roomExit.addEventListener("click", (e) => {
    e.stopPropagation();
    leaveRoom();
  });

  document.querySelectorAll("[data-place]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      goPlace(el.dataset.place);
    });
  });

  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (scene === "opening") skipOpening();
      else if (!quietPanel.hidden) {
        quietPanel.hidden = true;
        quietMark.setAttribute("aria-expanded", "false");
        stage.classList.remove("menu-open");
      } else if (scene === "boutique" || scene === "records" || scene === "club") leaveRoom();
      hideOverlays();
    }
  });

  window.addEventListener("resize", () => {
    formatKey = isMobile() ? "mobile" : "desktop";
    formatDir = manifest ? manifest.formats[formatKey].dir : formatDir;
    if (scene === "street") enterStreet(false);
    else if (scene === "boutique" || scene === "records" || scene === "club") enterInterior(scene === "club" ? "club" : scene);
    else fitPicture(isMobile() ? 9 / 16 : 16 / 9, false);
  });

  async function boot() {
    formatKey = isMobile() ? "mobile" : "desktop";
    const res = await fetch("assets/cinematic/manifest.json");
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
