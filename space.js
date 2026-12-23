/* The flight. One canvas behind the page: scrolling moves the ship from world to world.
   Written directly in WebGL 2, so there is no 3D library or model file to load. */
window.Space = (function () {
  const canvas = document.getElementById('space');
  const api = { ok: false, setHours() {}, setAccent() {}, layout() {} };
  const gl = canvas && canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return api;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');
  const TAU = Math.PI * 2;

  /* ============================================================ maths */
  const V = (x, y, z) => [x, y, z];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, b, k) => a + (b - a) * k, mixV = (a, b, k) => a.map((x, i) => mix(x, b[i], k));
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => x * x * (3 - 2 * x);
  // Rotations are 3x3, column-major: columns are the right, up and back directions.
  const euler = (yaw, pitch, roll) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), cz = Math.cos(roll), sz = Math.sin(roll);
    return [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz, -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz, sy * cx, -sx, cy * cx];
  };
  const m3v = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
  const m3 = (a, b) => [0, 1, 2].flatMap((c) => m3v(a, b.slice(c * 3, c * 3 + 3)));
  const place = (r, p, s = 1) => [r[0] * s, r[1] * s, r[2] * s, 0, r[3] * s, r[4] * s, r[5] * s, 0, r[6] * s, r[7] * s, r[8] * s, 0, p[0], p[1], p[2], 1];
  const m4 = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const viewOf = (r, p) => [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, -dot(r.slice(0, 3), p), -dot(r.slice(3, 6), p), -dot(r.slice(6, 9), p), 1];
  const hex = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  const rng = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hashOf = (s) => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

  /* ============================================================ GL helpers */
  const progs = {};
  for (const [name, [vs, fs]] of Object.entries(window.SHADERS)) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); progs[name] = { p, s: [...((progs[name] || {}).s || []), s], u: {} }; }
    gl.linkProgram(p);
  }
  for (const [name, o] of Object.entries(progs)) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) { console.error('space:', name, gl.getProgramInfoLog(o.p), ...o.s.map((s) => gl.getShaderInfoLog(s))); return api; }
    const count = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) { const { name: n, type } = gl.getActiveUniform(o.p, i); o.u[n] = [gl.getUniformLocation(o.p, n), type]; }
  }
  let cur;
  const use = (name, vals) => { cur = progs[name]; gl.useProgram(cur.p); if (vals) set(vals); };
  function set(vals) {
    for (const k in vals) {
      const e = cur.u[k]; if (!e) continue; const [l, t] = e, v = vals[k];
      if (t === gl.FLOAT) gl.uniform1f(l, v); else if (t === gl.INT || t === gl.SAMPLER_2D) gl.uniform1i(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else if (t === gl.FLOAT_VEC4) gl.uniform4fv(l, v);
      else if (t === gl.FLOAT_MAT3) gl.uniformMatrix3fv(l, false, v); else if (t === gl.FLOAT_MAT4) gl.uniformMatrix4fv(l, false, v);
    }
  }
  const buffer = (data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; };
  function attribs(stride, list, div = 0) { let off = 0; for (const [loc, size] of list) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(loc, div); off += size; } }
  const bindTex = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
  const empty = gl.createVertexArray();
  const full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  /* ============================================================ shapes */
  class Shape {
    constructor() { this.v = []; this.i = []; }
    tri(a, b, c, col, m) { const n = norm(cross(sub(b, a), sub(c, a))), k = this.v.length / 10; for (const p of [a, b, c]) this.v.push(...p, ...n, ...col, m); this.i.push(k, k + 1, k + 2); }
    // eight corners: 0-3 around the bottom, 4-7 around the top
    block(p, col, m = 0) {
      const mid = mul(p.reduce(add), 1 / 8);
      for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
        const [a, b, c, d] = f.map((i) => p[i]); const n = cross(sub(b, a), sub(c, a));
        if (dot(n, sub(a, mid)) < 0) { this.tri(a, c, b, col, m); this.tri(a, d, c, col, m); } else { this.tri(a, b, c, col, m); this.tri(a, c, d, col, m); }
      }
    }
    box(c, s, col, m = 0) { const [x, y, z] = s.map((k) => k / 2); this.block([[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]].map((p) => add(p, c)), col, m); }
    // a skin stretched over rings along z: [z, x, y, width, height, roundness]
    loft(rings, seg, col, m = 0) {
      const base = this.v.length / 10, R = rings.length, pts = [], pow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
      for (const [z, x, y, rx, ry, e = 2] of rings) for (let j = 0; j < seg; j++) { const a = j / seg * TAU; pts.push([x + pow(Math.cos(a), e) * rx, y + pow(Math.sin(a), e) * ry, z]); }
      const nn = pts.map(() => [0, 0, 0]);
      for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) {
        const q = [i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j];
        const n = cross(sub(pts[q[2]], pts[q[0]]), sub(pts[q[3]], pts[q[1]]));
        for (const k of q) nn[k] = add(nn[k], n);
        this.i.push(base + q[0], base + q[1], base + q[2], base + q[0], base + q[2], base + q[3]);
      }
      pts.forEach((p, k) => { const [, x, y] = rings[Math.floor(k / seg)]; let n = norm(nn[k]); if (dot(n, [p[0] - x, p[1] - y, 0]) < 0) n = mul(n, -1); this.v.push(...p, ...n, ...col, m); });
    }
    disc(c, r, col, m, seg = 20) { for (let j = 0; j < seg; j++) { const a = j / seg * TAU, b = (j + 1) / seg * TAU; this.tri(c, [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]], [c[0] + Math.cos(b) * r, c[1] + Math.sin(b) * r, c[2]], col, m); } }
    torus(R, r, col, m, A = 56, B = 14, squash = 1) {
      const base = this.v.length / 10;
      for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = i / A * TAU, b = j / B * TAU, n = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; this.v.push(Math.cos(a) * (R + Math.cos(b) * r), Math.sin(b) * r * squash, Math.sin(a) * (R + Math.cos(b) * r), ...n, ...col, m); }
      for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const a = base + i * (B + 1) + j, b = a + B + 1; this.i.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    mirror(fn) { fn(1); fn(-1); }
    done() { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(new Float32Array(this.v)); attribs(10, [[0, 3], [1, 3], [2, 4]]); buffer(new Uint32Array(this.i), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, n: this.i.length }; }
  }
  const WHITE = [.62, .63, .64], DARK = [.045, .05, .06], ORANGE = [.86, .125, .015], STEEL = [.26, .28, .31], GLASS = [.012, .02, .035], HOT = [1.2, 2.2, 5];

  function buildShip() {
    const s = new Shape();
    s.loft([[-4.7, 0, -.1, .015, .015], [-4.3, 0, -.09, .13, .09], [-3.4, 0, -.05, .36, .23, 2.3], [-2.3, 0, 0, .6, .4, 2.5], [-1.0, 0, .02, .82, .55, 2.8], [.6, 0, .04, .94, .62, 3], [2.0, 0, .05, .9, .58, 3], [2.8, 0, .05, .74, .46, 3], [2.8, 0, .05, 0, 0]], 28, WHITE);
    s.loft([[-3.38, 0, -.05, .372, .242, 2.3], [-3.2, 0, -.045, .41, .27, 2.3]], 28, ORANGE);
    s.loft([[1.25, 0, .046, .948, .628, 3], [1.5, 0, .048, .938, .62, 3]], 28, ORANGE);
    s.loft([[-2.75, 0, .2, .02, .02], [-2.45, 0, .27, .2, .17], [-1.8, 0, .36, .34, .32], [-1.1, 0, .46, .36, .32], [-.35, 0, .5, .24, .2], [.1, 0, .5, .02, .02]], 20, GLASS, 2);
    s.block([[-.2, .5, -.5], [.2, .5, -.5], [.26, .5, 2.7], [-.26, .5, 2.7], [-.13, .74, .05], [.13, .74, .05], [.18, .78, 2.6], [-.18, .78, 2.6]], STEEL, 1); // spine
    s.box([0, -.56, .7], [.9, .16, 2.7], DARK, 1);
    s.box([0, .05, 2.84], [1.0, .5, .1], DARK, 1);
    for (let i = -2; i <= 2; i++) s.box([i * .19, .05, 2.92], [.09, .36, .06], STEEL, 1);
    s.mirror((k) => {
      s.block([[.7, -.16, -1.1], [.7, -.16, 2.4], [3.7, -.42, 2.75], [3.7, -.42, 1.75], [.7, .06, -1.0], [.7, .06, 2.35], [3.7, -.36, 2.73], [3.7, -.36, 1.78]].map((p) => [p[0] * k, p[1], p[2]]), WHITE);
      s.block([[3.7, -.43, 1.72], [3.7, -.43, 2.78], [4.5, -.5, 3.0], [4.5, -.5, 2.3], [3.7, -.35, 1.74], [3.7, -.35, 2.76], [4.5, -.46, 2.98], [4.5, -.46, 2.32]].map((p) => [p[0] * k, p[1], p[2]]), ORANGE);
      s.block([[4.44, -.6, 2.2], [4.44, -.6, 3.05], [4.54, -.6, 3.05], [4.54, -.6, 2.2], [4.6, .25, 2.85], [4.6, .25, 3.3], [4.66, .25, 3.3], [4.66, .25, 2.85]].map((p) => [p[0] * k, p[1], p[2]]), WHITE);
      s.block([[1.0, .062, -.55], [1.0, .062, -.3], [3.5, -.32, 1.95], [3.5, -.32, 1.82], [1.0, .085, -.55], [1.0, .085, -.3], [3.5, -.30, 1.95], [3.5, -.30, 1.82]].map((p) => [p[0] * k, p[1], p[2]]), ORANGE);
      const x = 1.42 * k;
      s.loft([[-.35, x, .08, .3, .3], [-.3, x, .08, .4, .4], [.1, x, .08, .47, .47], [1.6, x, .08, .5, .5], [2.7, x, .08, .43, .43]], 24, WHITE);
      s.disc([x, .08, -.32], .34, DARK, 1);
      s.loft([[.55, x, .08, .497, .497], [.75, x, .08, .5, .5]], 24, ORANGE);
      s.loft([[2.62, x, .08, .4, .4], [3.0, x, .08, .36, .36], [3.35, x, .08, .44, .44], [3.35, x, .08, .37, .37], [2.95, x, .08, .28, .28]], 24, STEEL, 1);
      s.disc([x, .08, 3.0], .3, HOT, 3);
      s.block([[1.36, .5, 1.1], [1.36, .5, 2.6], [1.48, .5, 2.6], [1.48, .5, 1.1], [1.98, 1.75, 2.35], [1.98, 1.75, 3.05], [2.03, 1.75, 3.05], [2.03, 1.75, 2.35]].map((p) => [p[0] * k, p[1], p[2]]), WHITE);
      s.block([[1.99, 1.752, 2.34], [1.99, 1.752, 3.06], [2.04, 1.752, 3.06], [2.04, 1.752, 2.34], [2.13, 2.08, 2.68], [2.13, 2.08, 3.15], [2.16, 2.08, 3.15], [2.16, 2.08, 2.68]].map((p) => [p[0] * k, p[1], p[2]]), ORANGE);
      s.loft([[-.6, 2.7 * k, -.42, .05, .05], [.9, 2.7 * k, -.42, .05, .05], [.9, 2.7 * k, -.42, .1, .1], [2.2, 2.7 * k, -.42, .1, .1]], 10, STEEL, 1);
    });
    return s.done();
  }
  function buildStation() {
    const s = new Shape();
    s.torus(5, .62, WHITE, 0, 72, 16, .8);
    s.torus(5, .66, ORANGE, 0, 72, 6, .1);
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; if (i % 5) for (const r of [5.63, 4.37]) s.box([Math.cos(a) * r, .12, Math.sin(a) * r], [.12, .1, .12], [5, 3.1, 1.3], 3); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4, d = [Math.cos(a), 0, Math.sin(a)], t = [-d[2] * .16, 0, d[0] * .16]; const p = (r, side, y) => [d[0] * r + t[0] * side, y, d[2] * r + t[2] * side]; s.block([p(.7, -1, -.14), p(.7, 1, -.14), p(4.6, 1, -.14), p(4.6, -1, -.14), p(.7, -1, .14), p(.7, 1, .14), p(4.6, 1, .14), p(4.6, -1, .14)], STEEL, 1); }
    // The centre column stands upright, so its rings run along y.
    const at = s.v.length; s.loft([[-3.2, 0, 0, .3, .3], [-3, 0, 0, .55, .55], [-1.4, 0, 0, .55, .55], [-1.2, 0, 0, 1.05, 1.05], [1.2, 0, 0, 1.05, 1.05], [1.5, 0, 0, .5, .5], [2.8, 0, 0, .5, .5], [3.1, 0, 0, .7, .7], [3.5, 0, 0, .7, .7], [3.5, 0, 0, 0, 0]], 26, WHITE);
    for (let i = at; i < s.v.length; i += 10) { [s.v[i + 1], s.v[i + 2]] = [s.v[i + 2], -s.v[i + 1]]; [s.v[i + 4], s.v[i + 5]] = [s.v[i + 5], -s.v[i + 4]]; }
    s.mirror((k) => { s.box([k * 4.4, -2.4, 0], [7.8, .08, .1], STEEL, 1); for (let i = 0; i < 6; i++) for (const z of [-1, 1]) s.box([k * (1.6 + i * 1.12), -2.4, z * .95], [1.02, .04, 1.6], [.012, .03, .11], 1); });
    s.box([0, 4.3, 0], [.05, 1.7, .05], STEEL, 1); s.box([0, 5.2, 0], [.12, .12, .12], [8, .9, .2], 3);
    return s.done();
  }
  function icosphere(sub, rough = 0, seed = 1) {
    const t = (1 + Math.sqrt(5)) / 2; let P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let k = 0; k < sub; k++) { const memo = {}, midp = (a, b) => { const id = a < b ? a + '_' + b : b + '_' + a; return memo[id] ??= P.push(norm(mixV(P[a], P[b], .5))) - 1; }; F = F.flatMap(([a, b, c]) => { const x = midp(a, b), y = midp(b, c), z = midp(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
    if (rough) { const r = rng(seed), dents = Array.from({ length: 16 }, () => [norm([r() - .5, r() - .5, r() - .5]), .3 + r() * .7]); P = P.map((p) => { let k = 1; for (const [d, w] of dents) k += rough * (w - .55) * Math.pow(Math.max(0, dot(p, d)), 5); return mul(p, k); }); }
    return { P, F };
  }
  function smoothMesh({ P, F }) {
    const N = P.map(() => [0, 0, 0]); for (const f of F) { const n = cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]])); for (const i of f) N[i] = add(N[i], n); }
    const s = new Shape(); P.forEach((p, i) => s.v.push(...p, ...norm(N[i]), 1, 1, 1, 0)); s.i = F.flat(); return s;
  }

  const ship = buildShip(), station = buildStation();
  const ballGeo = icosphere(5), ball = (() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(new Float32Array(ballGeo.P.flat())); attribs(3, [[0, 3]]); buffer(new Uint32Array(ballGeo.F.flat()), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { vao, n: ballGeo.F.length * 3 }; })();
  // Many copies of one shape: each is x,y,z, axis x,y,z, phase, size x,y,z, colour r,g,b, material
  function copies(shape, list) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    buffer(new Float32Array(shape.v)); attribs(10, [[0, 3], [1, 3], [2, 4]]);
    const data = new Float32Array(list.flat()), buf = buffer(data, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attribs(14, [[3, 3], [4, 4], [5, 3], [6, 4]], 1);
    buffer(new Uint32Array(shape.i), gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
    return { vao, n: shape.i.length, count: list.length, data, sync() { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); } };
  }
  const cube = new Shape(); cube.box([0, 0, 0], [1, 1, 1], [1, 1, 1]);
  const flameVao = gl.createVertexArray(); gl.bindVertexArray(flameVao);
  { const v = [], A = 18, B = 10; for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const q = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b], [a + 1, b + 1], [a, b + 1]]; for (const [x, y] of q) v.push(x / A, y / B); } buffer(new Float32Array(v)); attribs(2, [[0, 2]]); flameVao.n = v.length / 2; }
  const quadVao = gl.createVertexArray(); gl.bindVertexArray(quadVao); buffer(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1])); attribs(2, [[0, 2]]);
  const lineVao = gl.createVertexArray(); gl.bindVertexArray(lineVao); const lineBuf = buffer(new Float32Array(7 * 4000), gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attribs(7, [[0, 3], [1, 4]]); gl.bindVertexArray(null);

  /* ---------- stars ---------- */
  const STARS = innerWidth < 720 ? 4200 : 8000, r0 = rng(11), starData = [];
  for (let i = 0; i < STARS; i++) {
    const t = r0(), c = t < .62 ? [.85, .9, 1] : t < .82 ? [.6, .74, 1] : t < .94 ? [1, .83, .6] : [1, .55, .32], row = [r0(), r0(), r0(), r0(), ...c, i < STARS * .5 ? 1 : 0];
    starData.push(...row, ...row);
  }
  const starBuf = buffer(new Float32Array(starData)), starLines = gl.createVertexArray(), starDots = gl.createVertexArray();
  gl.bindVertexArray(starLines); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf); attribs(8, [[0, 4], [1, 4]]);
  gl.bindVertexArray(starDots); gl.bindBuffer(gl.ARRAY_BUFFER, starBuf);
  for (const [loc, off] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, off); }
  gl.bindVertexArray(null);

  /* ---------- the galaxy backdrop ---------- */
  const skyTex = gl.createTexture(); bindTex(0, skyTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1536, 768, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, skyTex, 0); gl.viewport(0, 0, 1536, 768); use('skyBake'); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }

  /* ---------- the name ---------- */
  const wordTex = gl.createTexture(); let wordTall = null, wordFont = false;
  function drawWord(tall) {
    wordTall = tall; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 2048; c.height = tall ? 1400 : 420;
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const face = '"Mona Sans", "Arial Black", sans-serif', rows = tall ? ['DIVYA', 'RAJ'] : ['DIVYA  RAJ'];
    rows.forEach((t, i) => {
      x.font = `900 400px ${face}`; if ('fontStretch' in x) x.fontStretch = 'expanded'; if ('letterSpacing' in x) x.letterSpacing = '10px';
      const w = x.measureText(t), high = tall ? 590 : 360, wide = (tall && i ? 1330 : 2000) / w.width, k = high / w.actualBoundingBoxAscent;
      x.save(); x.translate(1024, tall ? 660 + i * 690 : 390); x.scale(wide, k); x.fillText(t, 0, 0); x.restore();
    });
    bindTex(0, wordTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  if (document.fonts) document.fonts.load('900 100px "Mona Sans"', 'DIVYA RAJ').then(() => { wordFont = true; wordTall = null; }).catch(() => {});

  /* ============================================================ worlds */
  const KINDS = { moon: 0, gas: 1, ocean: 2, machine: 3, layers: 4, lava: 5, star: 6 };
  const LOOKS = {
    moon: [['#4a4a50', '#a09a92', '#ffffff', '#8fa6c4'], ['#5a4030', '#b98a63', '#ffffff', '#c99a70'], ['#39424d', '#8d9aa6', '#ffffff', '#86a8c8']],
    gas: [['#7a4a2a', '#d9b48a', '#f1dfc2', '#d9642c'], ['#28506b', '#8fb8c4', '#dcebe8', '#e0a35c'], ['#5d2f3c', '#c98a78', '#f0d4b8', '#8a2f2a']],
    ocean: [['#0a3350', '#5c6b34', '#a08a58', '#4f9ce8'], ['#0b4146', '#7a5a38', '#c0a070', '#45c0c0'], ['#162a55', '#4a6b3a', '#9a8a60', '#5a8cf0']],
    machine: [['#15181d', '#4a525c', '#ffffff', '#ff5a14'], ['#14191c', '#48565a', '#ffffff', '#2fd0c0']],
    layers: [['#c8d0d8', '#6f8698', '#0c1a28', '#a8cdf0'], ['#d8c4a4', '#8f6644', '#24140c', '#f0c090']],
    lava: [['#0e0a0a', '#3a2a26', '#ffffff', '#ff3a08']],
    star: [['#1b52d8', '#a8d0ff', '#ffffff', '#3a7cff'], ['#d8480c', '#ffd890', '#ffffff', '#ff7a1c']]
  };
  const HOME = { 'Book Exchange': ['ocean', 0, 'books'], 'Workspace Coding Agent': ['machine', 0, ''], 'PDF Intelligence': ['layers', 0, 'pages'], 'Work Done Tracker': ['moon', 2, 'hours'], 'Aurelia Café': ['gas', 0, ''], 'Learning platform': ['lava', 0, 'moons'], 'OrionAI': ['star', 0, ''] };
  const AUTO = ['gas', 'ocean', 'layers', 'moon', 'machine', 'lava'];
  const styleOf = (p) => {
    const h = hashOf(p.title), known = HOME[p.title], kind = KINDS[p.planet] !== undefined ? p.planet : known ? known[0] : AUTO[h % AUTO.length], looks = LOOKS[kind];
    const look = looks[known && known[0] === kind ? known[1] : (h >>> 5) % looks.length].map(hex);
    return { kind: KINDS[kind], look, seed: known ? 3.7 + known[1] : (h % 977) / 40, extra: known ? known[2] : ['', 'moons', 'rubble', ''][(h >>> 9) % 4], r: 7.2 };
  };
  function ringOf(n, r, make) { return Array.from({ length: n }, (_, i) => make(i, i / n * TAU, r)); }
  function extras(kind, seed) {
    const r = rng(seed * 100 | 0);
    if (kind === 'books') return copies(cube, ringOf(620, 0, (i) => { const a = r() * TAU, d = 10 + Math.pow(r(), .8) * 4.4, c = [[.6, .09, .03], [.05, .16, .3], [.7, .5, .25], [.06, .22, .14], [.62, .6, .55], [.35, .06, .09]][i % 6]; return [Math.cos(a) * d, (r() - .5) * .35, Math.sin(a) * d, ...norm([r() - .5, r() - .5, r() - .5]), r() * TAU, .34 + r() * .12, .07 + r() * .06, .24 + r() * .08, ...c, 0]; }));
    if (kind === 'pages') return copies(cube, ringOf(420, 0, () => { const a = r() * TAU, d = 9.6 + r() * 3.6; return [Math.cos(a) * d, (r() - .5) * .25, Math.sin(a) * d, ...norm([r() - .5, .3, r() - .5]), r() * TAU, .3, .012, .42, .72, .74, .76, 0]; }));
    if (kind === 'hours') return copies(cube, ringOf(48, 10.6, (i, a, d) => [Math.cos(a) * d, 0, Math.sin(a) * d, 0, 1, 0, -a, .55, .9, 1.02, .05, .06, .08, 1]));
    if (kind === 'rubble') return copies(rock, ringOf(260, 0, () => { const a = r() * TAU, d = 10 + r() * 3.4, k = .05 + Math.pow(r(), 3) * .3; return [Math.cos(a) * d, (r() - .5) * .5, Math.sin(a) * d, ...norm([r() - .5, r() - .5, r() - .5]), r() * 6, k, k * .8, k, .3, .27, .24, 0]; }));
    return null;
  }
  const rock = smoothMesh(icosphere(3, .9, 5));

  let stops = [], belt = null;
  api.build = (list, solved) => {
    stops = list.map((s, i) => ({ ...s, i, p: [0, 0, 0], r: 0 }));
    for (const s of stops) {
      if (s.kind === 'project') { s.style = styleOf(s.project); s.r = s.style.r; s.name = s.project.title; s.extra = extras(s.style.extra, hashOf(s.name)); s.extraKind = s.style.extra; }
      if (s.kind === 'moons') { s.r = 3.4; s.moons = s.names.map((n, k) => ({ style: { ...styleOf({ title: n, planet: 'moon' }) }, a: k / Math.max(1, s.names.length) * TAU + .6, d: k ? 8.4 + (k % 2) * 1.8 : 0, r: k ? 1.5 + (hashOf(n) % 10) / 10 : 3.4 })); }
      if (s.kind === 'asteroids') {
        const r = rng(129), items = [], [e, m, h] = solved, all = e + m + h, slots = Array.from({ length: all }, (_, k) => k < h ? 2 : k < h + m ? 1 : 0);
        for (let k = 0; k < all; k++) {
          const d = slots[k], a = innerWidth / innerHeight < .82 ? .1 + r() * 2.9 : -.85 + r() * 3.85, away = 9 + Math.pow(r(), .7) * 30, k2 = d === 2 ? 2.5 + r() * .7 : d === 1 ? 1.1 + r() * .9 : .55 + r() * .6;
          items.push([Math.cos(a) * away * 1.15, Math.sin(a) * away * .62, -14 - r() * 62, ...norm([r() - .5, r() - .5, r() - .5]), r() * 6, k2 * (.8 + r() * .4), k2 * (.7 + r() * .3), k2, ...(d === 2 ? [.6, .63, .68] : d === 1 ? [.6, .15, .025] : [.17, .2, .235]), 0]);
        }
        belt = s.belt = copies(rock, items); s.total = all; s.hit = new Set(); s.r = 0;
      }
      if (s.kind === 'station') s.r = 6; if (s.kind === 'hole') s.r = 9;
    }
    api.layout();
  };
  api.setHours = (min) => { const s = stops.find((x) => x.extraKind === 'hours'); if (!s) return; for (let i = 0; i < 48; i++) { const on = i < min / 30; s.extra.data.set(on ? [5.2, 1.5, .22, 3] : [.05, .06, .08, 1], i * 14 + 10); } s.extra.sync(); };
  api.setAccent = (h) => { const s = stops.find((x) => x.project && x.project.demo === 'cafe'); if (!s) return; const c = hex(h); s.want = [mul(c, .55), mixV(c, [.75, .55, .38], .55), mixV(c, [.95, .85, .7], .78), c]; };

  /* ============================================================ the route */
  const GAP = 92, FOV = 48 * Math.PI / 180; let aspect = 1, tall = false, vh = 1;
  const at = (s) => ({ p: [7 * Math.sin(s * .9), 3 * Math.sin(s * 1.3), -s * GAP], yaw: .13 * Math.sin(s * 1.15), pitch: .06 * Math.sin(s * 1.7) });
  const wide = (d) => Math.tan(FOV / 2) * aspect * d, high = (d) => Math.tan(FOV / 2) * d;
  function look(s) { // the camera at any point on the route, swerving round the world it has just visited
    const c = at(s), i = Math.floor(s), f = s - i, st = stops[i]; if (!st) return c;
    if (st.kind === 'hero') { c.p[1] += 9 * Math.pow(Math.sin(Math.PI * clamp((f - .02) / .7)), 2); c.pitch -= .1 * Math.sin(Math.PI * clamp(f / .5)); }
    else if (st.r) { const b = Math.pow(Math.sin(Math.PI * clamp((f - .05) / .62)), 2), k = st.kind === 'hole' ? 0 : 1; c.p = add(c.p, [-(st.side || 1) * (tall ? 13 : 8) * b * k, 3 * b * k, 0]); c.yaw -= (st.side || 1) * .16 * b * k; c.roll = (st.side || 1) * .34 * Math.sin(Math.PI * clamp((f - .05) / .5)) * k; }
    return c;
  }
  function resizeWorlds() {
    for (const s of stops) {
      const c = at(s.i), R = euler(c.yaw, c.pitch, 0), d = s.kind === 'station' ? 27 : s.kind === 'hole' ? 46 : s.kind === 'asteroids' || s.kind === 'stars' ? 0 : tall ? 38 : 28;
      s.side = s.side || 1; s.p = add(c.p, m3v(R, [wide(d) * (tall ? .22 * s.side : .5 * s.side), high(d) * (tall ? .46 : .04), -d]));
      if (s.kind === 'hero') { s.p = add(c.p, [tall ? -8 : -26, -128, -92]); s.big = 122; }
    }
  }
  api.layout = () => {
    if (!stops.length) return; vh = innerHeight; const top = scrollY;
    for (const s of stops) { const b = s.el.getBoundingClientRect(); s.a = b.top + top; s.e = Math.max(s.a, b.bottom + top - vh); }
    stops[0].a = 0; stops[0].e = 0;
    for (let i = 1; i < stops.length; i++) stops[i].a = Math.max(stops[i].a, stops[i - 1].e + 1);
    const last = stops[stops.length - 1], end = document.documentElement.scrollHeight - vh; last.a = Math.min(last.a, end); last.e = Math.max(last.a, end);
  };
  const DRIFT = .055;
  function route(y) {
    let i = 0; while (i < stops.length - 1 && y >= stops[i + 1].a) i++;
    const s = stops[i], next = stops[i + 1];
    if (y <= s.e || !next) { const k = s.e > s.a ? clamp((y - s.a) / (s.e - s.a)) : 0; return { s: i + DRIFT * k, lift: clamp((y - s.a) / vh * .5, 0, tall ? .5 : .3), fly: 0 }; }
    const k = clamp((y - s.e) / (next.a - s.e)), from = clamp((s.e - s.a) / vh * .5, 0, tall ? .5 : .3), base = i ? DRIFT * (s.e > s.a ? 1 : 0) : 0;
    return { s: i + base + (1 - base) * ease(k), lift: from * (1 - ease(clamp(k * 1.6))), fly: Math.sin(Math.PI * k) };
  }

  /* ============================================================ render targets */
  let msaa = 4, W = 0, H = 0, quality = Math.min(devicePixelRatio || 1, innerWidth < 720 ? 1.6 : 1.5), targets = null;
  function makeTargets() {
    if (targets) { for (const t of targets.tex) gl.deleteTexture(t); for (const f of targets.fb) gl.deleteFramebuffer(f); for (const r of targets.rb) gl.deleteRenderbuffer(r); }
    targets = { tex: [], fb: [], rb: [] }; const inner = hdr ? gl.RGBA16F : gl.RGBA8, type = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const tex = (w, h) => { const t = gl.createTexture(); bindTex(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, gl.RGBA, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); targets.tex.push(t); targets.fb.push(f); return { t, f, w, h }; };
    targets.scene = tex(W, H); targets.bent = tex(W, H); targets.mips = []; let w = W, h = H;
    for (let i = 0; i < 6 && Math.min(w, h) > 16; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); targets.mips.push(tex(w, h)); }
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); targets.fb.push(f); targets.ms = f;
    const samples = Math.min(msaa, gl.getParameter(gl.MAX_SAMPLES));
    for (const [fmt, att] of [[inner, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, att, gl.RENDERBUFFER, r); targets.rb.push(r); }
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    // Some graphics chips can't do the best quality. Step down instead of showing nothing.
    if (!good && (hdr || msaa)) { if (hdr) hdr = false; else msaa = 0; makeTargets(); }
  }
  let boxW = 0, boxH = 0;
  function size() {
    // Phones change height as the address bar hides. Ignore that so the picture doesn't jump.
    if (innerWidth !== boxW || Math.abs(innerHeight - boxH) > 140) { boxW = innerWidth; boxH = innerHeight; }
    const w = Math.max(2, Math.round(boxW * quality)), h = Math.max(2, Math.round(canvas.clientHeight * quality));
    if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h; aspect = W / H; tall = aspect < .82; makeTargets(); resizeWorlds(); api.layout();
  }

  /* ============================================================ drawing */
  const SUN = norm([-.62, .42, .56]), DAWN = norm([.45, .06, -.9]); let time = 0, day = 0;
  let cam = { p: [0, 0, 0], R: euler(0, 0, 0) }, VP, proj;
  function setCamera(p, R, fov, sx, sy) {
    const f = 1 / Math.tan(fov / 2), n = .1, fr = 900; proj = [f / aspect, f, sx, sy];
    const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, sx, sy, -(fr + n) / (fr - n), -1, 0, 0, -2 * fr * n / (fr - n), 0];
    cam = { p, R }; VP = m4(P, viewOf(R, p));
  }
  const project = (p) => { const [x, y, z] = p, w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w, (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w, w]; };
  const seen = (p, r) => { const c = project(p); return c[2] > -r && c[2] < 420 && (c[2] < r * 2 || (Math.abs(c[0]) < 1.2 + r * 3 / c[2] && Math.abs(c[1]) < 1.2 + r * 3 / c[2])); };
  const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function drawBall(p, r, style, rot, detail = 1, sun = SUN) {
    const [A, B, C, G] = style.look; gl.disable(gl.BLEND); gl.depthMask(true);
    use('planet', { vp: VP, pos: p, rot, r, kind: style.kind, A, B, C, G, cam: cam.p, sun, seed: style.seed, time, detail: detail * r / 7 }); gl.bindVertexArray(ball.vao); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_INT, 0);
  }
  function drawAir(p, r, style, thick = 1, sun = SUN) {
    if (style.kind === 0 || style.kind === 3) return; const star = style.kind === 6, R = r * (star ? 1.75 : 1 + .16 * thick);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    use('air', { vp: VP, pos: p, r: R, core: r, cam: cam.p, sun, G: style.look[3], power: star ? 1.7 : 1.15 }); gl.bindVertexArray(ball.vao); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE); gl.depthMask(true);
  }
  function drawMesh(m, model, opt = {}) {
    gl.disable(gl.BLEND); gl.depthMask(true); use('mesh', { vp: VP, model, cam: cam.p, sun: SUN, bounce: [.03, .04, .06], panels: 0, inst: 0, time, rate: 0, fade: 1, ...opt }); gl.bindVertexArray(m.vao);
    if (m.count) gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.count);
    else { for (const l of [3, 4, 5, 6]) gl.vertexAttrib4f(l, 0, 0, 0, 0); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
  }
  let lines = [], dots = [];
  function flushLines(list, mode) { if (!list.length) return; const n = Math.min(list.length / 7 | 0, 4000); gl.bindVertexArray(lineVao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(list.slice(0, n * 7))); use('line', { vp: VP, px: quality * (mode === gl.POINTS ? 4.5 : 1), round_: mode === gl.POINTS ? 1 : 0 }); gl.drawArrays(mode, 0, n); }

  /* The star map: every skill is a star, joined into one constellation */
  const mapRnd = rng(42), mapStars = Array.from({ length: 34 }, (_, i) => { const a = i * 2.399, r = 5 + Math.sqrt(i / 34) * 27; return [Math.cos(a) * r * 1.35 + (mapRnd() - .5) * 5, Math.sin(a) * r * .62 + (mapRnd() - .5) * 4, -46 - mapRnd() * 16]; });
  const mapLinks = mapStars.flatMap((p, i) => { let best = -1, d = 1e9; for (let j = 0; j < i; j++) { const k = len(sub(p, mapStars[j])); if (k < d) { d = k; best = j; } } return best < 0 ? [] : [[i, best]]; });

  const me = { p: [0, 0, 0], R: ID, thrust: .3, roll: 0, ready: false };
  let vel = [0, 0, 0], warp = 0;

  function scene(dt) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.ms); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); bindTex(0, skyTex); use('sky', { tex: 0, camRot: cam.R, proj }); full();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const streak = mul(vel, .028 + .03 * warp); use('stars', { vp: VP, cam: cam.p, vel: streak, px: quality, time, streak: 0 }); gl.bindVertexArray(starDots); gl.drawArrays(gl.POINTS, 0, STARS);
    if (len(streak) > .12) { set({ streak: 1 }); gl.bindVertexArray(starLines); gl.drawArrays(gl.LINES, 0, STARS * 2); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); lines = []; dots = [];
    const air = []; let bounce = [.03, .04, .06];

    for (const s of stops) {
      if (Math.abs(s.p[2] - cam.p[2]) > 330 && s.kind !== 'hero') continue;
      if (s.kind === 'project' && seen(s.p, 15)) {
        if (s.want) s.style.look = s.style.look.map((c, i) => mixV(c, s.want[i], 1 - Math.exp(-dt * 5)));
        const tilt = euler(.4, .42 + (s.i % 3) * .1, (s.i % 2 ? -.34 : .3)), rot = m3(tilt, euler(time * .035 + s.i, 0, 0));
        drawBall(s.p, s.r, s.style, rot); air.push([s.p, s.r, s.style]);
        if (len(sub(s.p, cam.p)) < 60) bounce = mul(s.style.look[3], .13);
        if (s.extra) drawMesh(s.extra, place(m3(tilt, euler(time * (s.extraKind === 'hours' ? .02 : .05), 0, 0)), s.p), { inst: 1, rate: s.extraKind === 'hours' ? 0 : .5 });
        if (s.extraKind === 'moons') for (let k = 0; k < 2; k++) { const a = time * (.09 - k * .03) + k * 2.6 + 1, q = add(s.p, m3v(tilt, [Math.cos(a) * (11 + k * 3), 0, Math.sin(a) * (11 + k * 3)])); drawBall(q, 1 - k * .35, { kind: 0, look: LOOKS.moon[k].map(hex), seed: 3 + k }, euler(time * .1, 0, 0)); }
      }
      if (s.kind === 'hero' && cam.p[2] > -160) { const st = { kind: 2, look: LOOKS.ocean[0].map(hex), seed: 12.3 }; drawBall(s.p, s.big, st, euler(1.9 + time * .0035, -.35, .2), .16, DAWN); air.push([s.p, s.big, st, .38, DAWN]); }
      if (s.kind === 'moons' && seen(s.p, 14)) s.moons.forEach((m, k) => { const a = m.a + time * .04 * (1 + k * .1), q = add(s.p, [Math.cos(a) * m.d, Math.sin(a * 1.0) * m.d * .32, Math.sin(a) * m.d]); drawBall(q, m.r, m.style, euler(time * .06 + k, .3, 0)); });
      if (s.kind === 'asteroids') drawMesh(s.belt, place(euler(at(s.i).yaw, at(s.i).pitch, 0), s.p), { inst: 1, rate: .22 });
      if (s.kind === 'station' && seen(s.p, 14)) drawMesh(station, place(m3(euler(.5, .5, .24), euler(time * .09, 0, 0)), s.p, 1.0), { panels: 0 });
      if (s.kind === 'stars') {
        const near = 1 - clamp(Math.abs(cam.p[2] - s.p[2]) / 60); if (near > 0) { const R = euler(at(s.i).yaw, at(s.i).pitch, 0), w = (i) => add(s.p, m3v(R, mapStars[i])), on = api.lit || [];
          for (const [a, b] of mapLinks) { const h = on.includes(a % 34) || on.includes(b % 34) ? 1 : .2; lines.push(...w(a), .35, .6, 1, h * near, ...w(b), .35, .6, 1, h * near); }
          mapStars.forEach((_, i) => { const h = on.includes(i); dots.push(...w(i), ...(h ? [5, 1.7, .4] : [.7, .95, 1.5]), near * (h ? 1 : .8)); }); }
      }
      if (s.kind === 'hero' && cam.p[2] > -34 && !free && !api.plain) {
        if (wordTall !== tall) drawWord(tall); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); bindTex(0, wordTex);
        const d = 30, w = tall ? Math.min(wide(d) * .9, high(d) * .55) : Math.min(wide(d) * .925, high(d) * 1.55); use('word', { vp: VP, pos: [0, high(d) * (tall ? .5 : .36), -d], size: [w, w * (tall ? 1400 : 420) / 2048], depth: tall ? 1.1 : 2, layers: 26, sun: SUN, time, tex: 0, fade: clamp((cam.p[2] + 32) / 14) }); gl.bindVertexArray(quadVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, 26);
      }
    }
    for (const a of air) drawAir(...a);
    const hole = stops.find((s) => s.kind === 'hole'), rel = hole && sub(hole.p, cam.p), pull = hole ? clamp((190 - len(rel)) / 60) : 0;
    const resolve = (to) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
    let out = targets.scene;
    if (pull > 0) { // bend everything behind the ship, then draw the ship on top so it stays straight
      const v = [dot(cam.R.slice(0, 3), rel), dot(cam.R.slice(3, 6), rel), dot(cam.R.slice(6, 9), rel)];
      if (v[2] < 6) { resolve(targets.scene); gl.bindFramebuffer(gl.FRAMEBUFFER, targets.ms); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); bindTex(0, targets.scene.t); bindTex(1, skyTex); use('hole', { scene: 0, sky: 1, at: v, camRot: cam.R, proj, rs: tall ? 2 : 2.5, time, power: pull }); full(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); out = targets.bent; }
    }
    const model = place(me.R, me.p, me.size); drawMesh(ship, model, { panels: 1, bounce });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    gl.bindVertexArray(flameVao); for (const k of [-1, 1]) for (const [l, w, p] of [[1, 1, 1], [.55, .55, 1.6]]) { use('flame', { vp: VP, model, at: [1.42 * k, .08, 3.02], len: (1.3 + 6 * me.thrust) * l * (1 + .06 * Math.sin(time * 70 + k)), wide: .31 * w, time, power: (.35 + 1.1 * me.thrust) * p }); gl.drawArrays(gl.TRIANGLES, 0, flameVao.n); }
    shots(dt); flushLines(lines, gl.LINES); flushLines(dots, gl.POINTS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    resolve(out);

    const M = targets.mips; let src = out;
    for (let i = 0; i < M.length; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, M[i].f); gl.viewport(0, 0, M[i].w, M[i].h); bindTex(0, src.t); use('down', { tex: 0, px: [.75 / src.w, .75 / src.h], first: i ? 0 : 1 }); full(); src = M[i]; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = M.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, M[i - 1].f); gl.viewport(0, 0, M[i - 1].w, M[i - 1].h); bindTex(0, M[i].t); use('up', { tex: 0, px: [1 / M[i].w, 1 / M[i].h] }); full(); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); bindTex(0, out.t); bindTex(1, M[0].t);
    use('final', { scene: 0, bloom: 1, warp, day, time: still.matches ? 0 : time }); full();
  }

  /* ============================================================ flying it yourself */
  let free = null; const keys = new Set(), bolts = [], sparks = [];
  const steer = { x: 0, y: 0, on: false }, buttons = { boost: false, fire: false };
  function shots(dt) {
    const field = stops.find((s) => s.kind === 'asteroids');
    for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t -= dt; b.p = add(b.p, mul(b.v, dt)); lines.push(...b.p, 6, 1.2, .3, 1, ...add(b.p, mul(b.v, -.014)), 6, 1.2, .3, 0); let gone = b.t < 0;
      if (field && !gone) { const c = at(field.i), R = euler(c.yaw, c.pitch, 0), q = sub(b.p, field.p), l = [dot(R.slice(0, 3), q), dot(R.slice(3, 6), q), dot(R.slice(6, 9), q)], D = field.belt.data;
        for (let k = 0; k < field.total; k++) { const o = k * 14, r = D[o + 9]; if (r && !field.hit.has(k) && Math.hypot(D[o] - l[0], D[o + 1] - l[1], D[o + 2] - l[2]) < r * 1.15 + 1.1) { field.hit.add(k); const col = [D[o + 10], D[o + 11], D[o + 12]]; D[o + 7] = D[o + 8] = D[o + 9] = 0; field.belt.sync(); gone = true;
          for (let n = 0; n < 46; n++) sparks.push({ p: b.p, v: mul(norm([Math.random() - .5, Math.random() - .5, Math.random() - .5]), 4 + Math.random() * 22), t: 1 + Math.random() * .6, c: n % 3 ? mul(col, 4) : [6, 2, .5] }); if (free) free.onHit(field.hit.size, field.total); break; } } }
      if (gone) bolts.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.t -= dt; if (s.t < 0) { sparks.splice(i, 1); continue; } s.p = add(s.p, mul(s.v, dt)); s.v = mul(s.v, Math.exp(-dt * 1.3)); dots.push(...s.p, ...s.c, s.t); }
  }
  let cool = 0;
  function fly(dt) {
    const k = (...c) => c.some((x) => keys.has(x)), f = free; const kx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0), ky = (k('ArrowUp') ? 1 : 0) - (k('ArrowDown') ? 1 : 0);
    const tx = clamp(steer.x + kx, -1, 1), ty = clamp(steer.y + ky, -1, 1); f.x += (tx - f.x) * Math.min(1, dt * 5); f.y += (ty - f.y) * Math.min(1, dt * 5);
    f.yaw -= f.x * 1.15 * dt; f.pitch = clamp(f.pitch + f.y * .95 * dt, -1.25, 1.25); const go = k('KeyW', 'ShiftLeft', 'ShiftRight') || buttons.boost ? 1 : k('KeyS') ? -.75 : 0;
    f.speed += (26 + go * (go > 0 ? 64 : 26) - f.speed) * Math.min(1, dt * 1.6); const R = euler(f.yaw, f.pitch, 0); me.p = add(me.p, m3v(R, [0, 0, -f.speed * dt]));
    for (const s of stops) if (s.r && s.kind !== 'hole') { const d = sub(me.p, s.p), l = len(d), m = s.r + 3; if (l < m) me.p = add(s.p, mul(d, m / l)); }
    me.roll += (-f.x * .85 - me.roll) * Math.min(1, dt * 4); me.R = euler(f.yaw - f.x * .16, f.pitch + f.y * .14, me.roll); me.thrust += ((go > 0 ? 1 : go < 0 ? .08 : .4) - me.thrust) * Math.min(1, dt * 5); me.size = 1;
    cool -= dt; if ((k('Space') || buttons.fire) && cool <= 0) { cool = .13; for (const s of [-1, 1]) bolts.push({ p: add(me.p, m3v(me.R, [2.7 * s, -.42, -1.5])), v: m3v(R, [0, 0, -260 - f.speed]), t: 1 }); }
    const C = euler(f.yaw + f.x * .05, f.pitch, me.roll * .22), goal = add(me.p, m3v(C, [0, 2.4, 14 + f.speed * .035])); f.cam = f.cam ? mixV(f.cam, goal, 1 - Math.exp(-dt * 9)) : goal;
    const fov = FOV * (1 + clamp((f.speed - 26) / 64) * .36); setCamera(f.cam, C, tall ? fov * 1.25 : fov, 0, tall ? .1 : .06); f.onFrame(stops, project, me.p, f.speed);
  }

  /* ============================================================ every frame */
  let sNow = null, lift = 0, mx = 0, my = 0, last = 0, slow = 0, count = 0, raf = 0, lastCam = null, needs = true;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; if (free) { steer.x = clamp(mx * 1.25, -1, 1); steer.y = clamp(my * 1.25, -1, 1); } } }, { passive: true });
  let ox = 0, oy = 0;
  function cruise(dt, first) {
    const want = route(scrollY), k = first || still.matches ? 1 : 1 - Math.exp(-dt * 5.5); sNow = first ? want.s : mix(sNow, want.s, k); lift = first ? want.lift : mix(lift, want.lift, k);
    ox = mix(ox, still.matches ? 0 : mx, 1 - Math.exp(-dt * 2.5)); oy = mix(oy, still.matches ? 0 : my, 1 - Math.exp(-dt * 2.5));
    const c = look(sNow), i = Math.floor(sNow), f = sNow - i, st = stops[i], nx = stops[i + 1] || st;
    const R = euler(c.yaw - ox * .035, c.pitch + oy * .025, c.roll || 0); setCamera(add(c.p, m3v(R, [ox * .5, oy * .35, 0])), R, FOV * (1 + warp * .4), 0, -lift);
    // Where the ship sits in the picture at each stop: x, y, distance, yaw, pitch, roll
    const pose = (s) => { const q = s.side || 1; if (s.kind === 'hero') return tall ? [.12, aspect > .48 ? -.04 : -.2, aspect > .48 ? 24 : 21, .62, .1, -.22] : [.3, -.2, 15.5, .72, .1, -.24]; if (s.kind === 'project' || s.kind === 'moons') return tall ? [-.45 * q, .3, 30, -.5 * q, .08, .35 * q] : [.16 * q, -.6, 21, -.42 * q, .14, .34 * q]; if (s.kind === 'station') return tall ? [-.5, .22, 30, -.6, .1, .3] : [.12, -.55, 24, -.6, .16, .3]; if (s.kind === 'hole') return tall ? [-.45, .2, 34, -.35, .1, .3] : [.16, .5, 34, -.7, .02, .4]; if (s.kind === 'stars') return [.7, tall ? .7 : -.62, 26, .3, .1, -.3]; return [.62, tall ? .7 : -.55, 22, .25, .08, -.25]; };
    const a = pose(st), b = pose(nx), g = ease(clamp((f - DRIFT) / (1 - DRIFT))), mid = Math.sin(Math.PI * g), p = a.map((x, n) => mix(x, b[n], g)), cen = [0, -.28, tall ? 21 : 15, 0, .02, 0];
    const q = p.map((x, n) => mix(x, cen[n], mid * .95)), bob = still.matches ? 0 : 1; const d = q[2];
    const off = [(q[0] * wide(d)) + ox * .5, (q[1] + lift * (1 - mid)) * high(d) + Math.sin(time * .9) * .12 * bob, -d]; const pos = add(cam.p, m3v(R, off));
    me.p = pos; me.size = 1; me.R = m3(R, euler(q[3] - ox * .12, q[4] + oy * .08 + Math.sin(time * .7) * .015 * bob, q[5] + Math.sin(time * .55) * .04 * bob - (c.roll || 0) * .6)); me.thrust = mix(me.thrust, .22 + clamp(warp * 1.6) * .9, 1 - Math.exp(-dt * 6));
  }
  function frame(now) {
    raf = 0; if (document.hidden) return; const dt = clamp((now - last) / 1000, .001, .05); last = now; if (!still.matches) time += dt; size(); if (!stops.length) return;
    const first = sNow === null; if (first) resizeWorlds();
    if (free) fly(dt); else cruise(dt, first);
    if (lastCam && !first) { const v = mul(sub(cam.p, lastCam), 1 / dt); vel = len(v) > 900 ? [0, 0, 0] : mixV(vel, v, 1 - Math.exp(-dt * 8)); } lastCam = cam.p;
    warp = still.matches ? 0 : mix(warp, clamp((len(vel) - (free ? 60 : 14)) / (free ? 90 : 110)), 1 - Math.exp(-dt * 5)); if (still.matches) vel = [0, 0, 0];
    day = document.documentElement.dataset.theme === 'light' ? 1 : 0; scene(dt);
    if (first) document.documentElement.classList.add('drawn');
    // If this device can't keep up, draw fewer pixels rather than fewer frames.
    if (dt < .05) { slow += dt; if (++count === 50) { const ms = slow / 50 * 1000; if (ms > 23 && quality > .6) { quality = Math.max(.6, quality * .8); } slow = count = 0; } }
    if (!still.matches || free) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame((t) => { last = t - 16; frame(t); }); };
  document.addEventListener('visibilitychange', wake); addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);
  new MutationObserver(wake).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); document.documentElement.classList.remove('gl', 'drawn'); cancelAnimationFrame(raf); raf = -1; });
  // The browser took the graphics away and gave them back: start fresh, but never in a loop.
  canvas.addEventListener('webglcontextrestored', () => { try { if (Date.now() - (+sessionStorage.getItem('restored') || 0) < 60000) return; sessionStorage.setItem('restored', Date.now()); location.reload(); } catch (e) {} });

  api.ok = true; api.wake = wake; api.keys = keys; api.steer = steer; api.buttons = buttons;
  api.start = () => { size(); wake(); new ResizeObserver(() => { api.layout(); wake(); }).observe(document.body); };
  api.takeControls = (hooks) => { const c = cam; free = { yaw: at(sNow).yaw, pitch: 0, x: 0, y: 0, speed: 10, ...hooks }; free.cam = c.p; steer.x = steer.y = 0; wake(); };
  api.letGo = () => { free = null; bolts.length = 0; keys.clear(); buttons.boost = buttons.fire = false; sNow = null; wake(); };
  api.stops = () => stops;
  // For testing: draw one exact moment.
  api.shot = (t = 3) => { time = t; size(); sNow = null; warp = 0; vel = [0, 0, 0]; cruise(.016, true); lastCam = null; day = document.documentElement.dataset.theme === 'light' ? 1 : 0; scene(.016); };
  return api;
})();
