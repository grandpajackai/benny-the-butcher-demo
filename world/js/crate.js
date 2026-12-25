/* Perspective vinyl crate: matrix3d sleeves, bin liners, crate-lip occlusion. */
(function (global) {
  const BASE = 320;

  function smootherstep(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * t * (t * (t * 6 - 15) + 10);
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

  function quadMatrix(quad, w, h) {
    const dst = quad.map(([x, y]) => [x * w, y * h]);
    const src = [[0, 0], [BASE, 0], [BASE, BASE], [0, BASE]];
    const m = solveHomography(src, dst);
    return `matrix3d(${m[0]},${m[3]},0,${m[6]},${m[1]},${m[4]},0,${m[7]},0,0,1,0,${m[2]},${m[5]},0,${m[8]})`;
  }

  function lerpQuad(a, b, t) {
    return a.map((p, i) => [p[0] + (b[i][0] - p[0]) * t, p[1] + (b[i][1] - p[1]) * t]);
  }

  function quadValid(quad) {
    return Array.isArray(quad) && quad.length === 4 && quad.every((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  }

  function frontQuad(layerW, layerH, mobile) {
    const size = Math.min(layerW * (mobile ? 0.62 : 0.34), 340);
    const x = (layerW - size) / 2;
    const y = layerH * 0.16;
    return [
      [x / layerW, y / layerH],
      [(x + size) / layerW, y / layerH],
      [(x + size) / layerW, (y + size) / layerH],
      [x / layerW, (y + size) / layerH]
    ];
  }

  function BSFCrate() {
    this.layer = null;
    this.root = null;
    this.albums = [];
    this.slots = [];
    this.lip = [];
    this.wellPoly = [];
    this.offset = 0;
    this.visible = 5;
    this.mobile = false;
    this.lifted = null;
    this.returning = null;
    this.anims = [];
    this.plateSrc = "";
  }

  BSFCrate.prototype.mount = function (layer, opts) {
    this.layer = layer;
    this.mobile = !!(opts && opts.mobile);
    this.visible = this.mobile ? 3 : 5;
    this.slots = (opts && opts.slots) || [];
    this.lip = (opts && opts.lip) || [];
    this.wellPoly = (opts && opts.well) || [];
    this.albums = (opts && opts.albums) || [];
    this.plateSrc = (opts && opts.plateSrc) || "";
    this.offset = 0;
    this.lifted = null;
    this.returning = null;
    this.root = document.createElement("div");
    this.root.className = "shop-crate";
    layer.appendChild(this.root);
    this.well = document.createElement("div");
    this.well.className = "shop-well";
    this.root.appendChild(this.well);
    this._clipWell();
    this.edge = document.createElement("img");
    this.edge.className = "shop-edge";
    this.edge.alt = "";
    this.edge.src = this.plateSrc;
    this.root.appendChild(this.edge);
    this._clipEdge();
    this.renderSlots();
  };

  BSFCrate.prototype._clipPoly = function (el, pts) {
    if (!el || !pts || !pts.length) return;
    const poly = pts.map(([x, y]) => (x * 100).toFixed(2) + "% " + (y * 100).toFixed(2) + "%").join(", ");
    el.style.clipPath = "polygon(" + poly + ")";
  };

  BSFCrate.prototype._clipWell = function () {
    this._clipPoly(this.well, this.wellPoly);
  };

  BSFCrate.prototype._clipEdge = function () {
    this._clipPoly(this.edge, this.lip);
  };

  BSFCrate.prototype.albumAt = function (slotIndex) {
    const n = this.albums.length;
    if (!n) return null;
    return this.albums[(this.offset + slotIndex) % n];
  };

  BSFCrate.prototype.renderSlots = function () {
    [...this.root.querySelectorAll(".shop-bin, .sleeve")].forEach((el) => el.remove());
    const w = this.layer.clientWidth;
    const h = this.layer.clientHeight;
    const count = Math.min(this.visible, this.slots.length);
    this.views = [];
    for (let i = 0; i < count; i++) {
      const album = this.albumAt(i);
      const slot = this.slots[i];
      if (!album || !slot) continue;
      const bin = document.createElement("div");
      bin.className = "shop-bin";
      bin.style.width = BASE + "px";
      bin.style.height = BASE + "px";
      bin.style.transform = quadMatrix(slot.quad, w, h);
      bin.style.zIndex = String(4 + i);
      bin.style.opacity = "0";
      this.root.appendChild(bin);

      const sleeve = document.createElement("div");
      sleeve.className = "sleeve";
      sleeve.dataset.slot = String(i);
      sleeve.dataset.slug = album.slug;
      sleeve.style.width = BASE + "px";
      sleeve.style.height = BASE + "px";
      sleeve.style.zIndex = String(6 + i);
      sleeve.innerHTML = `<img src="${album.cover}" alt="${album.title}" />`;
      sleeve.style.transform = quadMatrix(slot.quad, w, h);
      this.root.appendChild(sleeve);
      this.views.push({ i, album, slot, bin, sleeve, lift: 0, target: 0 });
    }
    this.root.appendChild(this.edge);
  };

  BSFCrate.prototype.resize = function () {
    if (!this.root) return;
    const w = this.layer.clientWidth;
    const h = this.layer.clientHeight;
    (this.views || []).forEach((view) => {
      const quad = this.currentQuad(view);
      if (quadValid(view.slot.quad)) view.bin.style.transform = quadMatrix(view.slot.quad, w, h);
      if (quadValid(quad)) view.sleeve.style.transform = quadMatrix(quad, w, h);
    });
  };

  BSFCrate.prototype.currentQuad = function (view) {
    const w = this.layer.clientWidth;
    const h = this.layer.clientHeight;
    const t = smootherstep(view.lift);
    const u = smootherstep(Math.max(0, (view.lift - 0.12) / 0.88));
    const rise = lerpQuad(view.slot.quad, frontQuad(w, h, this.mobile), t);
    return lerpQuad(rise, frontQuad(w, h, this.mobile), u * 0.35);
  };

  BSFCrate.prototype.tick = function () {
    if (!this.views) return;
    const w = this.layer.clientWidth;
    const h = this.layer.clientHeight;
    this.views.forEach((view) => {
      view.lift += (view.target - view.lift) * 0.09;
      if (Math.abs(view.target - view.lift) < 0.002) view.lift = view.target;
      const quad = this.currentQuad(view);
      if (quadValid(quad)) view.sleeve.style.transform = quadMatrix(quad, w, h);
      view.sleeve.classList.toggle("is-lifted", view.lift > 0.08 && view.lift < 0.98);
      view.sleeve.classList.toggle("is-open", view.lift >= 0.98);
      view.sleeve.style.zIndex = view.lift > 0.05 ? "40" : String(6 + view.i);
      view.bin.style.opacity = "1";
      view.bin.style.zIndex = view.lift > 0.08 ? "18" : String(4 + view.i);
    });
    if (this.returning && this.returning.lift <= 0.02) this.returning = null;
  };

  BSFCrate.prototype.viewBySlot = function (slot) {
    return (this.views || []).find((v) => v.i === slot);
  };

  BSFCrate.prototype.lift = function (slot) {
    const view = this.viewBySlot(slot);
    if (!view) return null;
    if (this.lifted && this.lifted !== view) {
      this.lifted.target = 0;
      this.returning = this.lifted;
    }
    view.target = 1;
    this.lifted = view;
    return view.album;
  };

  BSFCrate.prototype.setLiftProgress = function (slot, progress) {
    const view = this.viewBySlot(slot);
    if (!view) return;
    if (this.lifted && this.lifted !== view) {
      this.lifted.target = 0;
      this.returning = this.lifted;
    }
    view.lift = Math.max(0, Math.min(1, progress));
    view.target = view.lift;
    this.lifted = view;
  };

  BSFCrate.prototype.settleLift = function (slot) {
    const view = this.viewBySlot(slot);
    if (!view) return null;
    if (view.lift > 0.28) {
      view.target = 1;
      this.lifted = view;
      return view.album;
    }
    view.target = 0;
    if (this.lifted === view) this.lifted = null;
    return null;
  };

  BSFCrate.prototype.returnLifted = function () {
    if (this.lifted) {
      this.lifted.target = 0;
      this.returning = this.lifted;
      this.lifted = null;
    }
  };

  BSFCrate.prototype.browse = function (dir) {
    if (!this.albums.length) return;
    if (this.lifted) this.returnLifted();
    const n = this.albums.length;
    this.offset = (this.offset + dir + n * 4) % n;
    this.renderSlots();
  };

  BSFCrate.prototype._insideQuad = function (quad, nx, ny) {
    if (!quadValid(quad)) return false;
    let inside = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const xi = quad[i][0];
      const yi = quad[i][1];
      const xj = quad[j][0];
      const yj = quad[j][1];
      const denom = (yj - yi) || 1e-8;
      const intersect = ((yi > ny) !== (yj > ny)) && (nx < ((xj - xi) * (ny - yi)) / denom + xi);
      if (intersect) inside = !inside;
    }
    if (inside) return true;
    const xs = quad.map((p) => p[0]);
    const ys = quad.map((p) => p[1]);
    return nx >= Math.min(...xs) - 0.01 && nx <= Math.max(...xs) + 0.01 && ny >= Math.min(...ys) - 0.01 && ny <= Math.max(...ys) + 0.016;
  };

  BSFCrate.prototype.hitSlot = function (x, y) {
    const w = this.layer.clientWidth;
    const h = this.layer.clientHeight;
    const nx = x / w;
    const ny = y / h;
    if (this.lifted && this.lifted.lift > 0.28) {
      let resting = -1;
      (this.views || []).forEach((view) => {
        if (view === this.lifted) return;
        if (this._insideQuad(view.slot.quad, nx, ny)) resting = view.i;
      });
      if (resting >= 0) return resting;
      if (this._insideQuad(this.currentQuad(this.lifted), nx, ny)) return this.lifted.i;
      return -1;
    }
    let best = -1;
    (this.views || []).forEach((view) => {
      const q = view.lift > 0.2 ? this.currentQuad(view) : view.slot.quad;
      if (this._insideQuad(q, nx, ny)) best = view.i;
    });
    return best;
  };

  BSFCrate.prototype.unmount = function () {
    if (this.root && this.root.parentNode) this.root.parentNode.removeChild(this.root);
    this.root = null;
    this.views = [];
    this.lifted = null;
  };

  BSFCrate.smootherstep = smootherstep;
  global.BSFCrate = BSFCrate;
})(window);
