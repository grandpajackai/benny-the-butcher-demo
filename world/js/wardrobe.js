/* WebGL2 boutique rack: photographed garments on wooden hangers, packed side-on. */
(function (global) {
  const REST_YAW = -0.69;
  const DT = 1 / 120;
  const COLS = 8;
  const ROWS = 12;
  const INSPECT_TWIST = 0.64;

  const VERT = `#version 300 es
    in vec2 a_uv;
    in vec3 a_pos;
    uniform vec2 u_res;
    uniform float u_blur;
    out vec2 v_uv;
    out float v_shade;
    void main() {
      vec2 clip = vec2((a_pos.x / u_res.x) * 2.0 - 1.0, 1.0 - (a_pos.y / u_res.y) * 2.0);
      gl_Position = vec4(clip, a_pos.z * 0.001, 1.0);
      v_uv = a_uv;
      v_shade = 0.78 + 0.22 * a_uv.x;
    }
  `;

  const FRAG = `#version 300 es
    precision mediump float;
    in vec2 v_uv;
    in float v_shade;
    uniform sampler2D u_tex;
    uniform float u_opacity;
    uniform float u_dark;
    uniform vec2 u_texel;
    uniform float u_soft;
    out vec4 outColor;
    void main() {
      vec4 c = texture(u_tex, v_uv);
      if (u_soft > 0.01) {
        vec4 b = texture(u_tex, v_uv + vec2(u_texel.x, 0.0) * u_soft);
        b += texture(u_tex, v_uv - vec2(u_texel.x, 0.0) * u_soft);
        b += texture(u_tex, v_uv + vec2(0.0, u_texel.y) * u_soft);
        b += texture(u_tex, v_uv - vec2(0.0, u_texel.y) * u_soft);
        c = mix(c, b * 0.25, clamp(u_soft * 0.35, 0.0, 0.85));
      }
      if (c.a < 0.08) discard;
      c.rgb *= v_shade * u_dark;
      c.rgb = mix(c.rgb, c.rgb * vec3(1.06, 0.97, 0.86), 0.35);
      outColor = vec4(c.rgb, c.a * u_opacity);
    }
  `;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || "shader");
    }
    return sh;
  }

  function makeProgram(gl) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || "program");
    }
    return p;
  }

  function gauss(row, sigma) {
    const t = row / Math.max(1, ROWS - 1);
    return Math.exp(-(t * t) / (2 * sigma * sigma));
  }

  function createMesh() {
    const pts = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const u = c / (COLS - 1);
        const v = r / (ROWS - 1);
        pts.push({
          u, v,
          x: (u - 0.5),
          y: v,
          z: 0,
          px: (u - 0.5),
          py: v,
          pz: 0
        });
      }
    }
    return pts;
  }

  function idx(r, c) { return r * COLS + c; }

  function BSFWardrobe() {
    this.canvas = null;
    this.inspectCanvas = null;
    this.gl = null;
    this.igl = null;
    this.program = null;
    this.iprogram = null;
    this.items = [];
    this.rail = [];
    this.running = false;
    this.acc = 0;
    this.last = 0;
    this.opacity = 0;
    this.inspecting = null;
    this.sliding = null;
    this.marker = null;
    this.raf = 0;
    this.ready = false;
    this.mobile = false;
  }

  BSFWardrobe.prototype.mount = function (canvas, inspectCanvas, opts) {
    this.canvas = canvas;
    this.inspectCanvas = inspectCanvas;
    this.marker = opts && opts.marker;
    this.mobile = !!(opts && opts.mobile);
    canvas.hidden = false;
    inspectCanvas.hidden = false;
    const glOpts = { alpha: true, premultipliedAlpha: false, antialias: true, preserveDrawingBuffer: true };
    this.gl = canvas.getContext("webgl2", glOpts);
    this.igl = inspectCanvas.getContext("webgl2", glOpts);
    if (!this.gl || !this.igl) {
      this.fallback2d = true;
      this.ctx = canvas.getContext("2d");
      this.ictx = inspectCanvas.getContext("2d");
    } else {
      this.program = makeProgram(this.gl);
      this.iprogram = makeProgram(this.igl);
      this._setupGL(this.gl, this.program);
      this._setupGL(this.igl, this.iprogram);
    }
    this.resize();
  };

  BSFWardrobe.prototype._setupGL = function (gl, program) {
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    const uv = [];
    const indices = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) uv.push(c / (COLS - 1), r / (ROWS - 1));
    }
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = idx(r, c);
        const b = idx(r, c + 1);
        const d = idx(r + 1, c);
        const e = idx(r + 1, c + 1);
        indices.push(a, d, b, b, d, e);
      }
    }
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uv), gl.STATIC_DRAW);
    const locUv = gl.getAttribLocation(program, "a_uv");
    gl.enableVertexAttribArray(locUv);
    gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, 0, 0);
    const posBuf = gl.createBuffer();
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    program._uvBuf = uvBuf;
    program._posBuf = posBuf;
    program._ibo = ibo;
    program._count = indices.length;
    program._locUv = locUv;
    program._locPos = gl.getAttribLocation(program, "a_pos");
  };

  BSFWardrobe.prototype.resize = function () {
    if (!this.canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let changed = false;
    [this.canvas, this.inspectCanvas].forEach((c) => {
      const w = Math.max(1, c.clientWidth || c.parentElement.clientWidth);
      const h = Math.max(1, c.clientHeight || c.parentElement.clientHeight);
      const nextW = Math.round(w * dpr);
      const nextH = Math.round(h * dpr);
      if (c.width !== nextW || c.height !== nextH) {
        c.width = nextW;
        c.height = nextH;
        changed = true;
      }
    });
    if (this.gl) this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    if (this.igl) this.igl.viewport(0, 0, this.inspectCanvas.width, this.inspectCanvas.height);
    if (changed && this.gl && this.program) {
      this._setupGL(this.gl, this.program);
      this._setupGL(this.igl, this.iprogram);
      this.items.forEach((g) => {
        if (!g.image) return;
        g.texture = this._upload(this.gl, g.image);
        g.inspectTexture = this._upload(this.igl, g.image);
      });
    }
  };

  BSFWardrobe.prototype.setRail = function (rail) {
    this.rail = rail || [];
  };

  BSFWardrobe.prototype.railPoint = function (t) {
    const pts = this.rail;
    if (!pts.length) return { x: 0.2 + t * 0.5, y: 0.16 };
    const x = pts[0][0] + (pts[pts.length - 1][0] - pts[0][0]) * t;
    if (x <= pts[0][0]) return { x: pts[0][0], y: pts[0][1] };
    if (x >= pts[pts.length - 1][0]) return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
    for (let i = 0; i < pts.length - 1; i++) {
      if (x >= pts[i][0] && x <= pts[i + 1][0]) {
        const u = (x - pts[i][0]) / Math.max(1e-6, pts[i + 1][0] - pts[i][0]);
        return { x, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u };
      }
    }
    return { x: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
  };

  BSFWardrobe.prototype.restSlot = function (index, count) {
    const n = count == null ? this.items.length : count;
    if (n <= 1) return 0.5;
    return 0.055 + (index / (n - 1)) * 0.89;
  };

  BSFWardrobe.prototype.load = function (garments) {
    this.items = garments.map((g, i) => {
      const t = this.restSlot(i, garments.length);
      return {
        item: g.item,
        image: g.image,
        texture: null,
        mesh: createMesh(),
        slot: t,
        slotTarget: t,
        slotVel: 0,
        yaw: REST_YAW,
        yawTarget: REST_YAW,
        inspect: 0,
        inspectTarget: 0,
        lift: 0,
        carry: 0,
        twist: 0,
        hookLag: 0
      };
    });
    if (this.gl) {
      this.items.forEach((g) => {
        g.texture = this._upload(this.gl, g.image);
        g.inspectTexture = this._upload(this.igl, g.image);
      });
    }
    this.ready = this.items.every((g) => g.image);
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    if (!this.raf) this._loop();
  };

  BSFWardrobe.prototype._cleanTextureSource = function (img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    const n = w * h;
    const exterior = new Uint8Array(n);
    const stack = [];
    const visit = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const i = y * w + x;
      if (exterior[i] || px[i * 4 + 3] >= 14) return;
      exterior[i] = 1;
      stack.push(i);
    };
    for (let x = 0; x < w; x++) {
      visit(x, 0);
      visit(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      visit(0, y);
      visit(w - 1, y);
    }
    while (stack.length) {
      const i = stack.pop();
      const x = i % w;
      const y = (i / w) | 0;
      visit(x + 1, y);
      visit(x - 1, y);
      visit(x, y + 1);
      visit(x, y - 1);
    }
    for (let i = 0; i < n; i++) {
      const a = i * 4;
      if (exterior[i]) {
        px[a] = 0;
        px[a + 1] = 0;
        px[a + 2] = 0;
        px[a + 3] = 0;
      } else if (px[a + 3] < 18) {
        px[a + 3] = 255;
      } else {
        px[a + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  };

  BSFWardrobe.prototype._upload = function (gl, img) {
    if (!gl || !img) return null;
    const source = this._cleanTextureSource(img);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    return tex;
  };

  BSFWardrobe.prototype.fadeTo = function (value) {
    this.opacityTarget = value;
  };

  BSFWardrobe.prototype._loop = function () {
    this.raf = requestAnimationFrame(() => this._loop());
    if (!this.running) return;
    const now = performance.now();
    let frame = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.acc += frame;
    while (this.acc >= DT) {
      this._step(DT);
      this.acc -= DT;
    }
    this.opacity += ((this.opacityTarget == null ? 1 : this.opacityTarget) - this.opacity) * 0.22;
    if (Math.abs((this.opacityTarget == null ? 1 : this.opacityTarget) - this.opacity) < 0.01) {
      this.opacity = this.opacityTarget == null ? 1 : this.opacityTarget;
    }
    this.canvas.style.opacity = String(this.opacity);
    this.inspectCanvas.style.opacity = String(this.opacity);
    this.draw();
  };

  BSFWardrobe.prototype._step = function (dt) {
    const n = this.items.length;
    const restGap = n > 1 ? 0.89 / (n - 1) : 0.08;
    const minGap = restGap * (this.mobile ? 0.78 : 0.74);
    this.items.forEach((g, i) => {
      const sliding = this.sliding === i;
      if (!sliding) {
        const spring = (g.slotTarget - g.slot) * 38;
        g.slotVel += spring * dt;
        g.slotVel *= Math.pow(0.08, dt);
        g.slot += g.slotVel * dt;
      }
      g.inspect += (g.inspectTarget - g.inspect) * Math.min(1, dt * 8);
      g.yaw += (g.yawTarget - g.yaw) * Math.min(1, dt * 7);
      g.lift += ((sliding || g.carry > 0 ? 1 : 0) - g.lift) * Math.min(1, dt * 10);
      if (g.carry > 0) g.carry = Math.max(0, g.carry - dt * 1.8);
    });

    const order = this.items
      .map((g, i) => ({ g, i }))
      .sort((a, b) => a.g.slot - b.g.slot);
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const left = order[i];
        const right = order[j];
        if (left.g.inspect > 0.4 || right.g.inspect > 0.4) continue;
        const gap = right.g.slot - left.g.slot;
        const need = minGap * (this.insertOpen ? 1.35 : 1);
        if (gap < need) {
          const push = (need - gap) * 0.5;
          if (this.sliding !== left.i) {
            left.g.slot -= push;
            left.g.slotVel -= push * 8;
          }
          if (this.sliding !== right.i) {
            right.g.slot += push;
            right.g.slotVel += push * 8;
          }
        }
      }
    }

    this.items.forEach((g) => {
      g.slot = Math.max(0.04, Math.min(0.96, g.slot));
      const hook = this.railPoint(g.slot);
      const dx = hook.x - (g._hx || hook.x);
      g._hx = hook.x;
      g.hookLag += (dx - g.hookLag) * 0.18;
      g.mesh.forEach((p) => {
        const pin = p.v < 0.02;
        const lag = gauss(p.v * (ROWS - 1), 0.42);
        const sleeve = p.u < 0.18 || p.u > 0.82 ? 1.25 : 1;
        const restX = (p.u - 0.5);
        const restY = p.v;
        if (pin) {
          p.x = restX;
          p.y = restY;
          p.z = 0;
          p.px = p.x;
          p.py = p.y;
          return;
        }
        const vx = (p.x - p.px) * 0.92;
        const vy = (p.y - p.py) * 0.92;
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy;
        p.y += 1.8 * dt * dt * 60;
        const follow = 0.18 + lag * 0.55;
        p.x += (restX - g.hookLag * sleeve * (1 - lag) * 8 - p.x) * follow;
        p.y += (restY - p.y) * (0.22 + lag * 0.2);
        const sway = Math.sin(p.v * 6 + performance.now() * 0.0012) * 0.004 * (1 - lag);
        p.x += sway;
        p.z = Math.sin(p.u * Math.PI) * 0.04 * (1 - g.inspect);
      });
      this._constrain(g.mesh);
    });
  };

  BSFWardrobe.prototype._constrain = function (mesh) {
    for (let k = 0; k < 3; k++) {
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = mesh[idx(r, c)];
          if (c < COLS - 1) this._spring(p, mesh[idx(r, c + 1)], 1 / (COLS - 1));
          if (r < ROWS - 1) this._spring(p, mesh[idx(r + 1, c)], 1 / (ROWS - 1));
        }
      }
    }
  };

  BSFWardrobe.prototype._spring = function (a, b, rest) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1e-6;
    const diff = (dist - rest) / dist * 0.5;
    const ox = dx * diff;
    const oy = dy * diff;
    if (a.v >= 0.02) { a.x += ox; a.y += oy; }
    if (b.v >= 0.02) { b.x -= ox; b.y -= oy; }
  };

  BSFWardrobe.prototype.layoutOf = function (g, inspecting) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const hook = this.railPoint(g.slot);
    const depth = 0.78 + g.slot * 0.28;
    const drop = (this.mobile ? 0.46 : 0.50) * depth;
    const img = g.image;
    const aspect = img ? (img.naturalWidth || img.width) / Math.max(1, img.naturalHeight || img.height) : 0.72;
    let gh = h * drop;
    let gw = gh * aspect * 0.78;
    let cx = hook.x * w;
    let cy = hook.y * h - gh * 0.028;
    let yaw = g.yaw + g.twist;
    if (inspecting || g.inspect > 0.01) {
      const t = inspecting ? Math.max(g.inspect, 0.001) : g.inspect;
      const ih = h * (this.mobile ? 0.62 : 0.72);
      const iw = ih * aspect;
      const ix = w * (this.mobile ? 0.50 : 0.42);
      const iy = h * 0.16;
      cx = cx + (ix - cx) * t;
      cy = cy + (iy - cy) * t;
      gw = gw + (iw - gw) * t;
      gh = gh + (ih - gh) * t;
      yaw = yaw * (1 - t);
    }
    const lift = g.lift * h * 0.018 + g.carry * h * 0.03;
    return { w, h, cx, cy: cy - lift, gw, gh, yaw, hook };
  };

  BSFWardrobe.prototype.project = function (g, p, lay) {
    const lx = p.x * lay.gw;
    const ly = p.y * lay.gh;
    const cos = Math.cos(lay.yaw);
    const sin = Math.sin(lay.yaw);
    const packed = Math.abs(lay.yaw) > 0.2 ? 0.70 : 1;
    const x = lx * cos * packed;
    const z = lx * sin;
    const persp = 1 / (1 + z * 0.00135);
    const railDrop = lx * sin * 0.22;
    return {
      x: lay.cx + x * persp,
      y: lay.cy + ly * persp + railDrop,
      z
    };
  };

  BSFWardrobe.prototype.draw = function () {
    if (!this.canvas) return;
    if (this.fallback2d) {
      this._draw2d();
      return;
    }
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const inspecting = this.inspecting;
    this.items
      .map((g, i) => ({ g, i }))
      .sort((a, b) => a.g.slot - b.g.slot)
      .forEach(({ g, i }) => {
        if (inspecting === i) return;
        this._drawGarment(gl, this.program, g, false, inspecting != null);
      });
    const igl = this.igl;
    igl.viewport(0, 0, this.inspectCanvas.width, this.inspectCanvas.height);
    igl.clearColor(0, 0, 0, 0);
    igl.clear(igl.COLOR_BUFFER_BIT);
    if (inspecting != null && this.items[inspecting]) {
      this._drawGarment(igl, this.iprogram, this.items[inspecting], true, false);
    }
    this.canvas.classList.toggle("is-defocused", inspecting != null);
    this.canvas.classList.toggle("is-ready", this.opacity > 0.02);
    this.inspectCanvas.classList.toggle("is-ready", inspecting != null && this.opacity > 0.02);
  };

  BSFWardrobe.prototype._drawGarment = function (gl, program, g, inspecting, dimRack) {
    if (!g.image) return;
    const lay = this.layoutOf(g, inspecting);
    const pos = [];
    g.mesh.forEach((p) => {
      const q = this.project(g, p, lay);
      pos.push(q.x, q.y, q.z);
    });
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, program._uvBuf);
    gl.enableVertexAttribArray(program._locUv);
    gl.vertexAttribPointer(program._locUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, program._posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pos), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(program._locPos);
    gl.vertexAttribPointer(program._locPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, program._ibo);
    gl.uniform2f(gl.getUniformLocation(program, "u_res"), this.canvas.clientWidth, this.canvas.clientHeight);
    gl.uniform1f(gl.getUniformLocation(program, "u_opacity"), 1);
    gl.uniform1f(gl.getUniformLocation(program, "u_dark"), dimRack ? 0.50 : 0.84);
    gl.uniform1f(gl.getUniformLocation(program, "u_soft"), dimRack ? 2.4 : 0);
    const img = g.image;
    gl.uniform2f(gl.getUniformLocation(program, "u_texel"), 1 / (img.naturalWidth || img.width), 1 / (img.naturalHeight || img.height));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inspecting ? g.inspectTexture : g.texture);
    gl.uniform1i(gl.getUniformLocation(program, "u_tex"), 0);
    gl.drawElements(gl.TRIANGLES, program._count, gl.UNSIGNED_SHORT, 0);
  };

  BSFWardrobe.prototype._draw2d = function () {
    const ctx = this.ctx;
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    ctx.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.items
      .map((g, i) => ({ g, i }))
      .sort((a, b) => a.g.slot - b.g.slot)
      .forEach(({ g, i }) => {
      if (this.inspecting === i || !g.image) return;
      const lay = this.layoutOf(g, false);
      ctx.save();
      ctx.translate(lay.cx, lay.cy);
      ctx.transform(Math.cos(lay.yaw), 0, 0, 1, 0, 0);
      ctx.globalAlpha = this.inspecting != null ? 0.55 : 1;
      ctx.drawImage(g.image, -lay.gw / 2, 0, lay.gw, lay.gh);
      ctx.restore();
    });
    const ictx = this.ictx;
    ictx.setTransform(this.inspectCanvas.width / w, 0, 0, this.inspectCanvas.height / h, 0, 0);
    ictx.clearRect(0, 0, w, h);
    if (this.inspecting != null && this.items[this.inspecting] && this.items[this.inspecting].image) {
      const g = this.items[this.inspecting];
      const lay = this.layoutOf(g, true);
      ictx.save();
      ictx.translate(lay.cx, lay.cy);
      ictx.rotate(g.twist * 0.15);
      ictx.drawImage(g.image, -lay.gw / 2, 0, lay.gw, lay.gh);
      ictx.restore();
    }
  };

  BSFWardrobe.prototype.pick = function (x, y) {
    let best = -1;
    let bestDist = Infinity;
    this.items.forEach((g, i) => {
      const inspecting = this.inspecting === i;
      const lay = this.layoutOf(g, inspecting);
      const half = Math.max(18, lay.gw * Math.abs(Math.cos(lay.yaw)) * 0.55 + 16);
      if (x < lay.cx - half || x > lay.cx + half) return;
      if (y < lay.cy - 10 || y > lay.cy + lay.gh) return;
      const dist = Math.abs(x - lay.cx);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    return best;
  };

  BSFWardrobe.prototype.beginSlide = function (index, slot) {
    this.sliding = index;
    this.inspecting = null;
    this.items.forEach((g) => {
      g.inspectTarget = 0;
      g.yawTarget = REST_YAW;
      g.twist = 0;
    });
    if (slot != null) this.items[index].slot = slot;
  };

  BSFWardrobe.prototype.slideTo = function (index, xNorm) {
    const g = this.items[index];
    if (!g) return;
    g.slot = Math.max(0.04, Math.min(0.96, xNorm));
    g.slotTarget = g.slot;
    const nearest = this.nearestSlot(g.slot, index);
    this.showMarker(nearest);
  };

  BSFWardrobe.prototype.nearestSlot = function (slot, ignore) {
    let best = slot;
    let bestD = Infinity;
    this.items.forEach((g, i) => {
      if (i === ignore) return;
      const d = Math.abs(g.slotTarget - slot);
      if (d < bestD) {
        bestD = d;
        best = g.slotTarget;
      }
    });
    const n = this.items.length;
    for (let i = 0; i < n; i++) {
      const t = this.restSlot(i, n);
      const d = Math.abs(t - slot);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best;
  };

  BSFWardrobe.prototype.showMarker = function (slot) {
    if (!this.marker) return;
    const hook = this.railPoint(slot);
    const r = this.canvas.getBoundingClientRect();
    this.marker.hidden = false;
    this.marker.style.left = (r.left + hook.x * r.width) + "px";
    this.marker.style.top = (r.top + hook.y * r.height) + "px";
  };

  BSFWardrobe.prototype.hideMarker = function () {
    if (this.marker) this.marker.hidden = true;
  };

  BSFWardrobe.prototype.endSlide = function (index) {
    const g = this.items[index];
    if (!g) return;
    const target = this.nearestSlot(g.slot, index);
    const order = this.items
      .map((it, i) => ({ i, slot: i === index ? target : it.slotTarget }))
      .sort((a, b) => a.slot - b.slot);
    const n = order.length;
    order.forEach((entry, rank) => {
      this.items[entry.i].slotTarget = this.restSlot(rank, n);
    });
    g.carry = 1;
    this.sliding = null;
    this.insertOpen = false;
    this.hideMarker();
  };

  BSFWardrobe.prototype.inspect = function (index) {
    this.inspecting = index;
    this.sliding = null;
    this.items.forEach((g, i) => {
      g.inspectTarget = i === index ? 1 : 0;
      g.yawTarget = i === index ? 0 : REST_YAW;
      g.twist = 0;
    });
    this.hideMarker();
  };

  BSFWardrobe.prototype.twistBy = function (dx) {
    if (this.inspecting == null) return;
    const g = this.items[this.inspecting];
    g.twist = Math.max(-INSPECT_TWIST, Math.min(INSPECT_TWIST, g.twist + dx * 0.0045));
  };

  BSFWardrobe.prototype.returnToRack = function (index, slot) {
    const i = index == null ? this.inspecting : index;
    if (i == null) return;
    const g = this.items[i];
    this.insertOpen = true;
    if (slot != null) g.slotTarget = slot;
    g.inspectTarget = 0;
    g.yawTarget = REST_YAW;
    g.twist = 0;
    g.carry = 1;
    this.inspecting = null;
    window.setTimeout(() => { this.insertOpen = false; }, 420);
  };

  BSFWardrobe.prototype.placeOnHook = function (xNorm) {
    if (this.inspecting == null) return;
    const slot = this.nearestSlot(xNorm, this.inspecting);
    this.returnToRack(this.inspecting, slot);
  };

  BSFWardrobe.prototype.unmount = function () {
    this.running = false;
    this.items = [];
    this.inspecting = null;
    this.sliding = null;
    this.opacity = 0;
    this.hideMarker();
    if (this.canvas) {
      this.canvas.hidden = true;
      this.canvas.classList.remove("is-ready", "is-defocused");
      this.canvas.style.opacity = "0";
    }
    if (this.inspectCanvas) {
      this.inspectCanvas.hidden = true;
      this.inspectCanvas.classList.remove("is-ready");
    }
  };

  BSFWardrobe.prototype.prerender = function (inertCanvas) {
    if (!inertCanvas || !this.items.length) return;
    this.resize();
    this.draw();
    if (this.gl) this.gl.finish();
    const ctx = inertCanvas.getContext("2d");
    inertCanvas.width = this.canvas.width;
    inertCanvas.height = this.canvas.height;
    ctx.clearRect(0, 0, inertCanvas.width, inertCanvas.height);
    ctx.drawImage(this.canvas, 0, 0);
    inertCanvas.hidden = false;
    inertCanvas.style.opacity = "0";
  };

  global.BSFWardrobe = BSFWardrobe;
})(window);
