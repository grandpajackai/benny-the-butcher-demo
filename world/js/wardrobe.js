/* WebGL2 boutique rack: photographed garments on wooden hangers, packed side-on. */
(function (global) {
  const REST_YAW = -0.69;
  const DT = 1 / 120;
  const COLS = 13;
  const ROWS = 21;
  const INSPECT_TWIST = 0.64;

  const VERT = `#version 300 es
    in vec2 a_uv;
    in vec3 a_pos;
    uniform vec2 u_res;
    out vec2 v_uv;
    void main() {
      vec2 clip = vec2((a_pos.x / u_res.x) * 2.0 - 1.0, 1.0 - (a_pos.y / u_res.y) * 2.0);
      gl_Position = vec4(clip, 0.0, 1.0);
      v_uv = a_uv;
    }
  `;

  const FRAG = `#version 300 es
    precision highp float;
    in vec2 v_uv;
    uniform sampler2D u_tex;
    uniform float u_opacity;
    uniform float u_dark;
    uniform vec2 u_texel;
    uniform float u_soft;
    uniform int u_mode;
    uniform vec2 u_size;
    uniform float u_back;
    out vec4 outColor;
    void main() {
      if (u_mode == 1) {
        // Brushed antique brass tube, with a continuous cylindrical highlight.
        float x = v_uv.y * 2.0 - 1.0;
        float n = sqrt(max(0.0, 1.0 - x*x));
        float diff = 0.28 + 0.52*n;
        float spec = exp(-pow((x+0.38)/0.20,2.0))*0.72;
        float rim = exp(-pow((x-0.65)/0.16,2.0))*0.22;
        float grain = sin(v_uv.x*u_size.x*1.7 + x*37.0)*0.012
                    + sin(x*91.0 + v_uv.x*9.0)*0.018;
        vec3 col = vec3(0.48,0.36,0.22)*(diff+grain)
                 + vec3(0.95,0.81,0.57)*(spec+rim)*0.65;
        float edge = 1.0-smoothstep(0.82,1.0,abs(x));
        outColor=vec4(col*u_dark,edge*u_opacity);
        return;
      }
      if (u_mode == 2) {
        vec2 q=(v_uv-0.5)*2.0;
        float a=exp(-dot(q,q)*3.5)*(1.0-smoothstep(0.8,1.0,length(q)));
        outColor=vec4(0.015,0.01,0.006,a*u_opacity);
        return;
      }
      if (u_mode == 3) {
        vec2 q=(v_uv-0.5)*2.0;
        float r=length(q);
        float a=1.0-smoothstep(0.78,1.0,r);
        float light=0.3+0.7*sqrt(max(0.0,1.0-r*r));
        vec3 col=mix(vec3(0.07,0.055,0.04),vec3(0.65,0.49,0.29),light);
        col += vec3(0.25,0.20,0.13)*exp(-length(q-vec2(-0.3,-0.35))*4.0);
        outColor=vec4(col*u_dark,a*u_opacity);
        return;
      }
      vec4 c=texture(u_tex,v_uv);
      if(u_soft>0.01){
        vec4 b=texture(u_tex,v_uv+vec2(u_texel.x,0.0)*u_soft);
        b+=texture(u_tex,v_uv-vec2(u_texel.x,0.0)*u_soft);
        b+=texture(u_tex,v_uv+vec2(0.0,u_texel.y)*u_soft);
        b+=texture(u_tex,v_uv-vec2(0.0,u_texel.y)*u_soft);
        c=mix(c,b*0.25,clamp(u_soft*0.35,0.0,0.85));
      }
      if(c.a<0.025) discard;
      if(u_mode==4){
        outColor=vec4(0.012,0.008,0.004,c.a*u_opacity*smoothstep(0.19,0.30,v_uv.y));
        return;
      }
      float wave=sin(v_uv.x*15.0+v_uv.y*3.0)*sin(v_uv.y*8.0+1.0);
      float cloth=smoothstep(0.15,0.28,v_uv.y);
      float light=0.88 + 0.15*v_uv.x + 0.08*(1.0-v_uv.y)
                 + 0.10*sin(v_uv.x*3.14159) + wave*0.045*cloth;
      c.rgb *= light*u_dark;
      c.rgb=mix(c.rgb,c.rgb*vec3(1.06,0.98,0.88),0.4);
      outColor=vec4(c.rgb,c.a*u_opacity);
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
    const glOpts = { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true };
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
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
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


  /* Complete freestanding rack, drawn in the same picture coordinates as the garments. */
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b-a)*t;
  const smooth = t => { t=clamp(t,0,1); return t*t*(3-2*t); };

  BSFWardrobe.prototype.rackGeometry = function () {
    const c=this.canvas;
    const w=(c && c.clientWidth)||1280, h=(c && c.clientHeight)||720;
    const st=c && c.closest ? c.closest('#stage') : null;
    const sw=st ? st.clientWidth : w, sh=st ? st.clientHeight : h;
    const l=Math.max(0,(w-sw)/2/w), t=Math.max(0,(h-sh)/2/h);
    const vw=1-2*l, vh=1-2*t;
    const P=(x,y)=>({x:l+x*vw,y:t+y*vh});
    if(this.mobile){
      return {
        a:P(.09,.145), b:P(.91,.195),
        af:P(.09,.865), bf:P(.91,.825),
        scale:vh, l:l, t:t, vw:vw, vh:vh, w:w,h:h
      };
    }
    return {
      a:P(.10,.105), b:P(.70,.205),
      af:P(.10,.915), bf:P(.70,.825),
      scale:vh,l:l,t:t,vw:vw,vh:vh,w:w,h:h
    };
  };

  BSFWardrobe.prototype.railPoint = function (t) {
    if(!this.canvas)return {x:.2+t*.5,y:.16};
    const r=this.rackGeometry();
    return {x:lerp(r.a.x,r.b.x,t),y:lerp(r.a.y,r.b.y,t)};
  };

  BSFWardrobe.prototype.slotAtX = function (x) {
    const r=this.rackGeometry();
    return clamp((x-r.a.x)/(r.b.x-r.a.x),...this.slotBounds());
  };

  BSFWardrobe.prototype.restSlot = function(index,count){
    const n=count==null?this.items.length:count;
    if(n<=1)return .5;
    const b=this.slotBounds();
    return lerp(b[0],b[1],index/(n-1));
  };

  BSFWardrobe.prototype.slotBounds=function(){
    return this.mobile?[.16,.84]:[.115,.875];
  };

  const originalLoad=BSFWardrobe.prototype.load;
  BSFWardrobe.prototype.load=function(garments){
    this.hovered=-1;
    this.browseIndex=0;
    this.scrollAccum=0;
    this.browseCooldown=0;
    this.time=0;
    originalLoad.call(this,garments);
    this.items.forEach((g,i)=>{
      g.phase=i*1.73;
      g.swing=0;g.swingVel=0;
      g.hover=0;g.wrap=-1;
      g.depth=1;
      if(g.image){
        const c=document.createElement('canvas');
        c.width=152;c.height=200;
        const ctx=c.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(g.image,0,0,c.width,c.height);
        g.alphaData=ctx.getImageData(0,0,c.width,c.height).data;
        g.alphaW=c.width;g.alphaH=c.height;
      }
    });
  };

  BSFWardrobe.prototype._cleanTextureSource=function(img){
    const c=document.createElement('canvas');
    c.width=img.naturalWidth||img.width;
    c.height=img.naturalHeight||img.height;
    c.getContext('2d').drawImage(img,0,0);
    return c;
  };

  const originalUpload=BSFWardrobe.prototype._upload;
  BSFWardrobe.prototype._upload=function(gl,img){
    const tex=originalUpload.call(this,gl,img);
    if(tex){
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    }
    return tex;
  };

  const originalSetup=BSFWardrobe.prototype._setupGL;
  BSFWardrobe.prototype._setupGL=function(gl,program){
    originalSetup.call(this,gl,program);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    program.uniforms={};
    const count=gl.getProgramParameter(program,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<count;i++){
      const info=gl.getActiveUniform(program,i);
      program.uniforms[info.name]=gl.getUniformLocation(program,info.name);
    }
    // A separate quad buffer avoids changing the garment mesh topology.
    program.quad=gl.createBuffer();
  };

  BSFWardrobe.prototype._step=function(dt){
    this.time=(this.time||0)+dt;
    this.browseCooldown=Math.max(0,(this.browseCooldown||0)-dt);
    const n=this.items.length;
    const restGap=n>1?.85/(n-1):.08;
    this.items.forEach((g,i)=>{
      if(g.wrap>=0){
        g.wrap+=dt;
        if(g.wrap>=.16 && !g.wrapMoved){
          g.slot=g.slotTarget;
          g.slotVel=0;
          g.wrapMoved=true;
        }
        if(g.wrap>=.34){g.wrap=-1;g.wrapMoved=false;}
      }
      if(this.sliding!==i){
        const acc=(g.slotTarget-g.slot)*65 - g.slotVel*15.5;
        g.slotVel+=acc*dt;
        g.slot+=g.slotVel*dt;
        if(Math.abs(g.slotTarget-g.slot)<.00002 && Math.abs(g.slotVel)<.0002){
          g.slot=g.slotTarget;g.slotVel=0;
        }
      }
      g.inspect+=(g.inspectTarget-g.inspect)*Math.min(1,dt*8);
      if(Math.abs(g.inspectTarget-g.inspect)<.001)g.inspect=g.inspectTarget;

      let neighbor=0;
      const active=this.sliding!=null?this.sliding:this.inspecting;
      if(active!=null && active!==i && this.items[active]){
        const delta=g.slotTarget-this.items[active].slot;
        if(Math.abs(delta)<restGap*1.8){
          neighbor=(delta<0?-1:1)*(1-Math.abs(delta)/(restGap*1.8))*.18;
        }
      }
      g.separation=(g.separation||0)+(neighbor-(g.separation||0))*Math.min(1,dt*7);

      const hover=this.hovered===i && this.inspecting==null ? 1:0;
      g.hover=(g.hover||0)+(hover-(g.hover||0))*Math.min(1,dt*9);
      const base=this.sliding===i ? -.30 : REST_YAW;
      const target=this.inspecting===i ? 0 : lerp(base,-.32,g.hover||0);
      g.yaw+=(target-g.yaw)*Math.min(1,dt*8);
      g.lift+=((this.sliding===i?1:0)-g.lift)*Math.min(1,dt*12);

      const dx=g.slot-(g.prevSlot==null?g.slot:g.prevSlot);
      g.prevSlot=g.slot;
      const impulse=-dx*7;
      g.swingVel=(g.swingVel||0)+impulse;
      g.swingVel+=(-(g.swing||0)*32-(g.swingVel||0)*5.2)*dt;
      g.swing=clamp((g.swing||0)+g.swingVel*dt,-.10,.10);

      g.mesh.forEach(p=>{
        // The hook and wooden shoulders remain rigid; only the fabric underneath sways.
        const f=smooth((p.v-.17)/.83);
        const sleeve=(p.u<.18||p.u>.82)?1.15:1;
        const ambient=Math.sin(this.time*1.25+(g.phase||0)-p.v*1.8)*.0045
                    +Math.sin(this.time*.73+(g.phase||0)*1.3+p.u*3)*.0025;
        const ox=f*f*((g.swing||0)*sleeve+ambient);
        const oz=f*Math.sin(this.time*1.1+(g.phase||0)+p.u*4)*.006;
        p.x=p.u-.5+ox;
        p.y=p.v-Math.abs(ox)*.025*f;
        p.z=Math.sin(p.u*Math.PI)*.025*f+oz;
      });
    });
  };

  BSFWardrobe.prototype.layoutOf=function(g,inspecting){
    const r=this.rackGeometry(),w=r.w,h=r.h;
    const bounds=this.slotBounds();
    const slot=clamp(g.slot+(g.separation||0),bounds[0],bounds[1]);
    const hook=this.railPoint(slot);
    const depth=1-slot*.19;
    const img=g.image;
    const aspect=img?(img.naturalWidth||img.width)/(img.naturalHeight||img.height):.76;

    let gh=h*r.scale*(this.mobile?.50:.62)*depth;
    if(this.mobile){
      // Keep the projected garment inside the portrait frame.
      gh=Math.min(gh,w*.95);
    }
    let gw=gh*aspect*(this.mobile?.52:.65);
    if(this.mobile){
      // Unusual portrait sizes still keep the hanging garments inside the side posts.
      gw=Math.min(gw,(r.b.x-r.a.x)*w*.36);
    }
    let cx=hook.x*w;
    let lift=g.lift*h*.006;
    let cy=hook.y*h-gh*.032-lift;
    let yaw=g.yaw+g.twist;

    if(inspecting||g.inspect>.001){
      const t=smooth(g.inspect);
      let ih=h*r.scale*(this.mobile?.60:.72);
      let iw=ih*aspect;
      const maxW=w*r.vw*(this.mobile?.88:.48);
      if(iw>maxW){iw=maxW;ih=iw/aspect;}
      const ix=w*(r.l+r.vw*(this.mobile?.50:.46));
      const iy=h*(r.t+r.vh*(this.mobile?.13:.10));
      cx=lerp(cx,ix,t);cy=lerp(cy,iy,t);
      gw=lerp(gw,iw,t);gh=lerp(gh,ih,t);
      // g.yaw itself interpolates to frontal during inspection.
      yaw=g.yaw+g.twist;
    }
    return {w:w,h:h,cx:cx,cy:cy,gw:gw,gh:gh,yaw:yaw,hook:hook};
  };

  BSFWardrobe.prototype.project=function(g,p,lay){
    const cos=Math.cos(lay.yaw),sin=Math.sin(lay.yaw);
    const lx=p.x*lay.gw;
    const anchor=lay.gh*.032;
    const ly=p.y*lay.gh-anchor;
    const z=lx*sin+p.z*lay.gw;
    const focal=Math.max(lay.w,lay.h)*1.8;
    const persp=focal/(focal+z);
    // Rotate the hanger around its contact point with the rail.
    const swing=(g.swing||0)*.22;
    const x=lx*cos*persp + p.z*lay.gw*.12*sin;
    const y=ly*persp - lx*sin*.16;
    return {
      x:lay.cx+x*Math.cos(swing)+y*Math.sin(swing),
      y:lay.cy+anchor+y*Math.cos(swing)-x*Math.sin(swing),
      z:0
    };
  };

  function uniform(gl,pr,name){
    return pr.uniforms ? pr.uniforms[name] : gl.getUniformLocation(pr,name);
  }

  BSFWardrobe.prototype._quad=function(points,mode,opacity,dark,length){
    const gl=this.gl,pr=this.program;
    gl.useProgram(pr);
    const data=[];
    const uv=[0,0,1,0,0,1,0,1,1,0,1,1];
    const order=[0,1,2,2,1,3];
    order.forEach((k,j)=>{
      data.push(points[k][0],points[k][1],0,uv[j*2],uv[j*2+1]);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER,pr.quad);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(pr._locPos);
    gl.vertexAttribPointer(pr._locPos,3,gl.FLOAT,false,20,0);
    gl.enableVertexAttribArray(pr._locUv);
    gl.vertexAttribPointer(pr._locUv,2,gl.FLOAT,false,20,12);
    gl.uniform2f(uniform(gl,pr,'u_res'),this.canvas.clientWidth,this.canvas.clientHeight);
    gl.uniform1i(uniform(gl,pr,'u_mode'),mode);
    gl.uniform1f(uniform(gl,pr,'u_opacity'),opacity);
    gl.uniform1f(uniform(gl,pr,'u_dark'),dark==null?1:dark);
    gl.uniform2f(uniform(gl,pr,'u_size'),length||1,1);
    gl.drawArrays(gl.TRIANGLES,0,6);
  };

  BSFWardrobe.prototype._drawRack=function(){
    const r=this.rackGeometry(),w=r.w,h=r.h;
    const self=this;
    const dim=this.inspecting!=null?.55:1;
    const unit=h*r.scale/900;
    const P=q=>[q.x*w,q.y*h];
    const A=P(r.a),B=P(r.b),AF=P(r.af),BF=P(r.bf);
    const tube=(a,b,width,dark)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const len=Math.hypot(dx,dy)||1;
      const nx=-dy/len*width/2,ny=dx/len*width/2;
      self._quad([
        [a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],
        [a[0]-nx,a[1]-ny],[b[0]-nx,b[1]-ny]
      ],1,1,(dark||1)*dim,len);
    };
    const rect=(x,y,rx,ry,mode,op)=>self._quad([
      [x-rx,y-ry],[x+rx,y-ry],[x-rx,y+ry],[x+rx,y+ry]
    ],mode,op,dim,1);
    const joint=(p,rad,dark)=>tube([p[0],p[1]-rad],[p[0],p[1]+rad],rad*2,dark);

    const d1=(this.mobile?24:27)*unit;
    const d2=(this.mobile?17:19)*unit;
    const leftFront=[AF[0]-d1*.72,AF[1]+d1*.74];
    const leftBack=[AF[0]+d1*.72,AF[1]-d1*.74];
    const rightFront=[BF[0]-d2*.70,BF[1]+d2*.66];
    const rightBack=[BF[0]+d2*.70,BF[1]-d2*.66];

    rect((AF[0]+BF[0])/2,(AF[1]+BF[1])/2+8*unit,
         (BF[0]-AF[0])*.59,25*unit,2,.65);
    [leftFront,leftBack,rightFront,rightBack].forEach(p=>{
      rect(p[0]+3*unit,p[1]+8*unit,17*unit,6*unit,2,.7);
    });

    // Rear floor rail and the two cross feet form one connected base.
    tube(leftBack,rightBack,8*unit,.76);
    tube(leftBack,leftFront,12*unit,.92);
    tube(rightBack,rightFront,9*unit,.88);
    tube(AF,leftBack,11*unit,.92);

    [[leftBack,1],[rightBack,.82],[leftFront,1],[rightFront,.85]].forEach(([p,s])=>{
      tube([p[0],p[1]-2*unit],[p[0],p[1]+5*unit],6*unit,.8);
      rect(p[0],p[1]+7*unit,5.5*unit*s,6*unit*s,3,1);
    });

    tube(leftFront,rightFront,11*unit,1);
    tube(A,AF,15*unit,1);
    tube(B,BF,11*unit,.9);

    // Extend the rail a fraction beyond each joint to close both corners.
    tube([A[0]-7*unit,A[1]-1.5*unit],[B[0]+6*unit,B[1]+1.2*unit],13*unit,1);
    // Uprights meet the rail with rounded solid connectors.
    [[A,8],[B,6],[AF,7.5],[BF,5.5]].forEach(([p,rad])=>{
      rect(p[0],p[1],rad*unit,rad*unit,3,1);
    });
    tube([A[0],A[1]+9*unit],[A[0],A[1]+19*unit],19*unit,.9);
    tube([B[0],B[1]+7*unit],[B[0],B[1]+15*unit],14*unit,.85);
  };

  BSFWardrobe.prototype._draw2dRack=function(ctx){
    const r=this.rackGeometry(),w=r.w,h=r.h,u=h*r.scale/900;
    const A=[r.a.x*w,r.a.y*h],B=[r.b.x*w,r.b.y*h],
          C=[r.af.x*w,r.af.y*h],D=[r.bf.x*w,r.bf.y*h];
    ctx.save();ctx.globalAlpha=1;ctx.lineCap='round';ctx.lineJoin='round';
    const line=(a,b)=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();};
    const segments=[[C,D],[A,C],[B,D],[A,B],
      [[C[0]-23*u,C[1]+23*u],[C[0]+23*u,C[1]-23*u]],
      [[D[0]-17*u,D[1]+17*u],[D[0]+17*u,D[1]-17*u]],
      [[C[0]+23*u,C[1]-23*u],[D[0]+17*u,D[1]-17*u]]];
    ctx.strokeStyle='#392b1b';ctx.lineWidth=15*u;segments.forEach(s=>line(s[0],s[1]));
    ctx.strokeStyle='#a18455';ctx.lineWidth=9*u;segments.forEach(s=>line(s[0],s[1]));
    ctx.restore();
  };

  BSFWardrobe.prototype._drawGarment=function(gl,program,g,inspecting,dimRack){
    if(!g.image)return;
    const lay=this.layoutOf(g,inspecting);
    const pr=program;
    let alpha=1;
    if(g.wrap>=0){
      alpha=g.wrap<.16?1-g.wrap/.16:smooth((g.wrap-.16)/.18);
    }
    const img=g.image;
    const render=(ox,oy,mode,opacity)=>{
      const pos=[];
      g.mesh.forEach(p=>{
        const q=this.project(g,p,lay);
        pos.push(q.x+ox,q.y+oy,0);
      });
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER,pr._uvBuf);
      gl.enableVertexAttribArray(pr._locUv);
      gl.vertexAttribPointer(pr._locUv,2,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,pr._posBuf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(pos),gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(pr._locPos);
      gl.vertexAttribPointer(pr._locPos,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,pr._ibo);
      gl.uniform2f(uniform(gl,pr,'u_res'),this.canvas.clientWidth,this.canvas.clientHeight);
      gl.uniform1i(uniform(gl,pr,'u_mode'),mode);
      gl.uniform1f(uniform(gl,pr,'u_opacity'),opacity);
      const depthLight=1-clamp(g.slot,0,1)*.10;
      gl.uniform1f(uniform(gl,pr,'u_dark'),inspecting?1.02:(dimRack?.53:(.91+.12*(g.hover||0))*depthLight));
      gl.uniform1f(uniform(gl,pr,'u_soft'),mode===4?5:(dimRack?2.4:0));
      gl.uniform2f(uniform(gl,pr,'u_texel'),1/(img.naturalWidth||img.width),1/(img.naturalHeight||img.height));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,inspecting?g.inspectTexture:g.texture);
      gl.uniform1i(uniform(gl,pr,'u_tex'),0);
      gl.drawElements(gl.TRIANGLES,pr._count,gl.UNSIGNED_SHORT,0);
    };
    const unit=this.canvas.clientHeight/900;
    render(-9*unit,7*unit,4,.38*alpha);
    render(-4*unit,3*unit,4,.28*alpha);
    render(0,0,0,alpha);
  };

  BSFWardrobe.prototype.sortedItems=function(){
    // Far (right) to near (left); the actively carried garment is drawn last.
    return this.items.map((g,i)=>({g:g,i:i})).sort((a,b)=>{
      if(this.sliding===a.i)return 1;
      if(this.sliding===b.i)return -1;
      return b.g.slot-a.g.slot;
    });
  };

  BSFWardrobe.prototype.draw=function(){
    if(!this.canvas)return;
    if(this.fallback2d){this._draw2d();return;}
    const gl=this.gl;
    // Draw the rack as a transparent overlay in fixed 2D picture coordinates.
    // Painter ordering keeps every structural member visible without depth or culling artifacts.
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0,0,this.canvas.width,this.canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    this._drawRack();
    const inspecting=this.inspecting;
    this.sortedItems().forEach(({g,i})=>{
      if(inspecting===i)return;
      this._drawGarment(gl,this.program,g,false,inspecting!=null);
    });
    const igl=this.igl;
    igl.viewport(0,0,this.inspectCanvas.width,this.inspectCanvas.height);
    igl.clearColor(0,0,0,0);igl.clear(igl.COLOR_BUFFER_BIT);
    if(inspecting!=null&&this.items[inspecting]){
      this._drawGarment(igl,this.iprogram,this.items[inspecting],true,false);
    }
    this.canvas.classList.toggle('is-defocused',inspecting!=null);
    this.canvas.classList.toggle('is-ready',this.opacity>.02);
    this.inspectCanvas.classList.toggle('is-ready',inspecting!=null&&this.opacity>.02);
  };

  const original2d=BSFWardrobe.prototype._draw2d;
  BSFWardrobe.prototype._draw2d=function(){
    original2d.call(this);
    // The fallback draws garments after a separate rack pass below.
  };

  BSFWardrobe.prototype._draw2d=function(){
    const ctx=this.ctx,w=this.canvas.clientWidth,h=this.canvas.clientHeight;
    ctx.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    ctx.clearRect(0,0,w,h);
    this._draw2dRack(ctx);
    this.sortedItems().forEach(({g,i})=>{
      if(this.inspecting===i||!g.image)return;
      const l=this.layoutOf(g,false),sx=Math.cos(l.yaw);
      ctx.save();ctx.globalAlpha=this.inspecting!=null?.55:1;
      ctx.drawImage(g.image,l.cx-l.gw*sx/2,l.cy,l.gw*sx,l.gh);
      ctx.restore();
    });
    const ic=this.ictx;
    ic.setTransform(this.inspectCanvas.width/w,0,0,this.inspectCanvas.height/h,0,0);
    ic.clearRect(0,0,w,h);
    if(this.inspecting!=null&&this.items[this.inspecting]){
      const g=this.items[this.inspecting],l=this.layoutOf(g,true);
      ic.drawImage(g.image,l.cx-l.gw*Math.cos(l.yaw)/2,l.cy,l.gw*Math.cos(l.yaw),l.gh);
    }
  };

  BSFWardrobe.prototype.pick=function(x,y){
    const test=i=>{
      const g=this.items[i];
      if(!g||!g.image||!g.alphaData)return false;
      if(g.wrap>=0&&g.wrap>.06&&g.wrap<.25)return false;
      const l=this.layoutOf(g,this.inspecting===i);
      const cos=Math.max(.25,Math.cos(l.yaw));
      const u=(x-l.cx)/(l.gw*cos)+.5;
      const v=(y-l.cy+(u-.5)*l.gw*Math.sin(l.yaw)*.16)/l.gh;
      const hk=l.hook;
      if(this.inspecting!==i && Math.hypot(x-hk.x*l.w,y-hk.y*l.h)<12)return true;
      if(u<0||u>1||v<0||v>1)return false;
      const ax=Math.min(g.alphaW-1,Math.floor(u*g.alphaW));
      const ay=Math.min(g.alphaH-1,Math.floor(v*g.alphaH));
      return g.alphaData[(ay*g.alphaW+ax)*4+3]>100;
    };
    if(this.inspecting!=null)return test(this.inspecting)?this.inspecting:-1;
    const order=this.sortedItems().reverse();
    for(const entry of order)if(test(entry.i))return entry.i;
    return -1;
  };

  BSFWardrobe.prototype.setHover=function(i){
    if(this.hovered===i)return;
    this.hovered=i;
    if(i>=0&&this.items[i])this.items[i].swingVel+=.055;
  };

  BSFWardrobe.prototype.scrollRack=function(delta){
    if(!this.items.length||this.inspecting!=null||this.sliding!=null)return;
    this.scrollAccum=(this.scrollAccum||0)+delta;
    if(Math.abs(this.scrollAccum)<45)return;
    const dir=Math.sign(this.scrollAccum);
    this.scrollAccum=0;
    if(this.browseCooldown>0)return;
    this.browseCooldown=.12;

    // Cycle garments along the rail. The exiting end garment fades at the end
    // and reappears on the opposite end, always attached to the same rail.
    if(this.items.some(g=>g.wrap>=0))return;
    const order=this.items.slice().sort((a,b)=>a.slotTarget-b.slotTarget);
    const n=order.length;
    const wrapped=dir>0?order[0]:order[n-1];
    if(dir>0)order.push(order.shift());else order.unshift(order.pop());
    order.forEach((g,i)=>{
      g.slotTarget=this.restSlot(i,n);
      g.swingVel+=dir*-.035;
    });
    wrapped.wrap=0;wrapped.wrapMoved=false;
    this.setHover(-1);
  };

  BSFWardrobe.prototype.beginSlide=function(index,slot){
    const g=this.items[index];
    if(!g)return;
    this.items.forEach(it=>{
      if(it.wrap>=0){it.slot=it.slotTarget;it.wrap=-1;it.wrapMoved=false;}
      it.inspectTarget=0;it.yawTarget=REST_YAW;it.twist=0;
    });
    this.sliding=index;this.inspecting=null;
    if(slot!=null)g.slot=slot;
  };

  BSFWardrobe.prototype.slideTo=function(index,xNorm){
    const g=this.items[index];if(!g)return;
    g.slot=clamp(xNorm,...this.slotBounds());
    const n=this.items.length;
    let nearest=0,best=Infinity;
    for(let i=0;i<n;i++){
      const d=Math.abs(this.restSlot(i,n)-g.slot);
      if(d<best){best=d;nearest=i;}
    }
    g.dropSlot=nearest;
    // Push the other garments aside to open the insertion point.
    const rest=this.items.filter((it,i)=>i!==index).sort((a,b)=>a.slotTarget-b.slotTarget);
    rest.splice(nearest,0,g);
    const gap=.85/Math.max(1,n-1);
    rest.forEach((it,i)=>{it.slotTarget=this.restSlot(i,n);});
    this.insertOpen=true;
    this.showMarker(this.restSlot(nearest,n));
    this._slideMarkerGap=gap;
  };

  BSFWardrobe.prototype.endSlide=function(index){
    const g=this.items[index];if(!g)return;
    this.sliding=null;this.insertOpen=false;
    g.swingVel+=.16;
    this.hideMarker();
  };

  BSFWardrobe.prototype.placeOnHook=function(xNorm){
    if(this.inspecting==null)return;
    const i=this.inspecting,g=this.items[i];
    const n=this.items.length;
    let nearest=clamp(Math.round((xNorm-this.slotBounds()[0])/((this.slotBounds()[1]-this.slotBounds()[0])/Math.max(1,n-1))),0,n-1);
    const rest=this.items.filter((it,j)=>j!==i).sort((a,b)=>a.slotTarget-b.slotTarget);
    rest.splice(nearest,0,g);
    rest.forEach((it,j)=>{it.slotTarget=this.restSlot(j,n);});
    this.returnToRack(i,g.slotTarget);
  };

  BSFWardrobe.prototype.returnToRack=function(index,slot){
    const i=index==null?this.inspecting:index;
    if(i==null)return;
    const g=this.items[i];if(!g)return;
    if(slot!=null)g.slotTarget=clamp(slot,...this.slotBounds());
    g.inspectTarget=0;g.yawTarget=REST_YAW;g.twist=0;
    g.swingVel+=.12;
    this.inspecting=null;
  };

  BSFWardrobe.prototype.syncFormat=function(mobile){
    if(this.mobile===!!mobile)return;
    this.mobile=!!mobile;
    const order=this.items.slice().sort((a,b)=>a.slotTarget-b.slotTarget);
    order.forEach((g,i)=>{
      g.slot=g.slotTarget=this.restSlot(i,order.length);
      g.slotVel=0;g.wrap=-1;g.wrapMoved=false;
    });
  };

  const originalUnmount=BSFWardrobe.prototype.unmount;
  BSFWardrobe.prototype.unmount=function(){
    this.hovered=-1;
    originalUnmount.call(this);
  };

  BSFWardrobe.prototype.prerender=function(inertCanvas){
    if(!inertCanvas||!this.items.length)return;
    this.resize();this.draw();
    if(this.gl)this.gl.finish();
    const ctx=inertCanvas.getContext('2d');
    inertCanvas.width=this.canvas.width;inertCanvas.height=this.canvas.height;
    ctx.clearRect(0,0,inertCanvas.width,inertCanvas.height);
    ctx.drawImage(this.canvas,0,0);
    inertCanvas.hidden=false;inertCanvas.style.opacity='0';
  };


  global.BSFWardrobe = BSFWardrobe;
})(window);
