/* Shaders for space.js. Everything you see in 3D is drawn by these: no models, no textures to download. */
window.SHADERS = (() => {
  const NOISE = `
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float fbm3(vec3 p){ return .5*noise(p) + .25*noise(p*2.03+7.1) + .125*noise(p*4.1+3.7); }`;
  const HEAD = `#version 300 es
precision highp float; precision highp int;
`;
  const TRI = HEAD + `out vec2 uv; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = p; gl_Position = vec4(p * 2. - 1., 1., 1.); }`;

  return {
    /* the galaxy, painted once into a texture */
    skyBake: [TRI, HEAD + NOISE + `
in vec2 uv; out vec4 o;
void main(){
  float lon = (uv.x - .5) * 6.2831853, lat = (uv.y - .5) * 3.1415927;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon));
  vec3 q = d + .35 * vec3(fbm(d * 2.), fbm(d * 2. + 9.), fbm(d * 2. + 17.));
  vec3 ax = normalize(vec3(.42, .86, .28));
  float band = exp(-pow(dot(d, ax) * 2.6 + (fbm(d * 3. + 4.) - .5) * 1.1, 2.));
  float cloud = pow(fbm(q * 2.6), 2.2) * 2.4;
  float dust = smoothstep(.42, .72, fbm(q * 4.5 + 21.));
  vec3 c = vec3(.0035, .005, .009);
  c += band * cloud * mix(vec3(.05, .07, .12), vec3(.16, .095, .06), smoothstep(.35, .75, fbm(d * 1.7 + 31.))) * (1. - .85 * dust);
  c += pow(max(0., fbm(q * 1.8 + 50.) - .52), 2.) * vec3(.10, .32, .42) * 1.6;
  c += pow(max(0., fbm(q * 2.1 + 80.) - .55), 2.) * vec3(.65, .18, .08) * 1.4;
  c = max(c - .0025, 0.) * .55 + vec3(.0006, .0009, .0016); o = vec4(sqrt(c), 1.);
}`],
    sky: [TRI, HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D tex; uniform mat3 camRot; uniform vec4 proj;
void main(){
  vec2 n = uv * 2. - 1.;
  vec3 d = normalize(camRot * vec3((n.x + proj.z) / proj.x, (n.y + proj.w) / proj.y, -1.));
  vec3 c = textureLod(tex, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.1415927 + .5), 0.).rgb;
  o = vec4(c * c, 1.);
}`],
    /* stars: near ones wrap around the camera and stretch into streaks at speed */
    stars: [HEAD + `
layout(location=0) in vec4 a; layout(location=1) in vec4 b;
uniform mat4 vp; uniform vec3 cam, vel; uniform float px, streak, time; out vec4 col;
void main(){
  bool far = b.w > .5; float size = 260.;
  vec3 p = far ? normalize(a.xyz - .5) * 480. : mod(a.xyz * size - cam, size) - size * .5;
  float dist = length(p);
  float fade = far ? 1. : smoothstep(size * .5, size * .3, dist) * smoothstep(2., 9., dist);
  if (streak > .5 && (gl_VertexID & 1) == 1) p += vel * (far ? .25 : 1.);
  gl_Position = vp * vec4(p + cam, 1.);
  float tw = .8 + .2 * sin(time * (1. + a.w * 3.) + a.w * 90.);
  float m = pow(a.w, 7.);
  gl_PointSize = px * (far ? 1. + 2.2 * m : clamp((1. + 3. * m) * 60. / dist, .9, 5.));
  float s = length(vel);
  float dim = streak > .5 ? ((gl_VertexID & 1) == 1 ? 0. : smoothstep(.15, 3., s) * .9) : 1. / (1. + s * .12);
  col = vec4(b.rgb * (.35 + 3.2 * m) * tw, fade * dim);
}`, HEAD + `
in vec4 col; out vec4 o; uniform float streak;
void main(){ float a = streak > .5 ? 1. : smoothstep(.5, .1, length(gl_PointCoord - .5)); o = vec4(col.rgb * col.a * a, 0.); }`],
    /* planets */
    planet: [HEAD + `
layout(location=0) in vec3 p; uniform mat4 vp; uniform vec3 pos; uniform mat3 rot; uniform float r; out vec3 vO, vN, vW;
void main(){ vO = p; vN = rot * p; vW = pos + vN * r; gl_Position = vp * vec4(vW, 1.); }`, HEAD + NOISE + `
in vec3 vO, vN, vW; out vec4 o;
uniform int kind; uniform vec3 A, B, C, G, cam, sun; uniform float seed, time, detail;
void main(){
  vec3 p = vO, N = normalize(vN), V = normalize(cam - vW); vec3 S = vec3(seed);
  float h = 0., gloss = 0., bump = .0, lights = 0.; vec3 col = A, glow = vec3(0.);
  if (kind == 0) {            // moon
    h = fbm(p * 2.6 + S); float cr = 0.;
    for (int k = 0; k < 3; k++) { float f = 3. * pow(2.1, float(k)); vec3 q = p * f + S * 3., i = floor(q); float m = 9.;
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z) + i;
        vec3 c = g + .5 + .35 * (vec3(hash(g), hash(g + 5.), hash(g + 11.)) * 2. - 1.); m = min(m, distance(q, c) / (.28 + .3 * hash(g + 3.))); }
      cr += (smoothstep(1.15, .95, m) * smoothstep(.7, 1., m) - .8 * smoothstep(.95, .5, m)) / (1. + float(k)); }
    col = mix(A, B, smoothstep(.3, .7, h)) * (1. + .45 * cr); h += cr * .35; bump = 1.1;
  } else if (kind == 1) {     // gas giant
    float w = fbm(p * vec3(1.6, 4., 1.6) + S + vec3(time * .01, 0, 0));
    float w2 = fbm(p * vec3(2.5, 9., 2.5) + w * 2.4 + S);
    float b = sin(p.y * 13. + w * 4.2 + seed) * .5 + .5;
    col = mix(mix(A, B, b), C, smoothstep(.42, .72, w2) * .75);
    vec3 st = normalize(vec3(.75, -.32, .58)); float e = length((p - st) * vec3(1., 2., 1.)) + (w2 - .5) * .12;
    col = mix(col, G, smoothstep(.34, .14, e) * .8); col *= .85 + .4 * w2;
  } else if (kind == 2) {     // ocean world
    h = fbm(p * 1.9 + S); float land = smoothstep(.49, .515, h), t = fbm(p * 7. + S);
    col = mix(mix(A, A * 2.4, smoothstep(.36, .5, h)), mix(B, C, smoothstep(.35, .65, t)), land);
    col = mix(col, vec3(.8, .86, .9), smoothstep(.93, .96, abs(p.y) + (fbm(p * 6. + S) - .5) * .5));
    float cl = smoothstep(.47, .72, fbm(p * vec3(3., 4.6, 3.) + S + fbm3(p * 5.) * .8 + vec3(time * .012, 0, 0)));
    gloss = (1. - land) * (1. - cl); bump = land * (1. - cl) * 1.2; col = mix(col, vec3(.86, .9, .95), cl * .92);
    lights = land * (1. - cl * .8) * smoothstep(.56, .74, noise(p * 26. + S)) * smoothstep(.45, .8, noise(p * 95.)) * 2.4;
  } else if (kind == 3) {     // machine world
    vec2 g = vec2(atan(p.x, p.z) / 6.2831853 * 48., asin(clamp(p.y, -1., 1.)) / 3.1415927 * 24.);
    vec2 c = floor(g), f = fract(g); float id = hash(vec3(c, seed)), id2 = hash(vec3(floor(g * 3.), seed + 4.));
    vec2 e = min(f, 1. - f); float seam = smoothstep(.0, .05, min(e.x, e.y));
    col = mix(A, B, id * .7 + id2 * .3) * mix(.25, 1., seam); gloss = .35; bump = .5; h = id * .2 * seam;
    float tr = (id > .5 ? smoothstep(.06, .02, abs(f.x - .5)) : smoothstep(.06, .02, abs(f.y - .5)));
    float run = id > .5 ? g.y : g.x; float pulse = pow(fract(run * .12 - time * (.12 + .2 * id) + id * 7.), 9.);
    glow = G * tr * (.35 + 7. * pulse) * step(.22, id2) + G * step(.93, id2) * 1.3 * seam;
  } else if (kind == 4) {     // layered world, like pages in a book
    float w = fbm(p * 2.2 + S), l = (p.y + (w - .5) * .55) * 17.; float k = floor(l), f = fract(l);
    col = mix(A, B, hash(vec3(k, seed, 1.))) * (.86 + .28 * noise(p * vec3(9., 60., 9.)));
    col = mix(col, C, smoothstep(.12, .02, f) * .85); h = f * .28; bump = 1.3; gloss = .12;
  } else if (kind == 5) {     // molten world
    float r1 = 1. - abs(fbm(p * 2.8 + S) * 2. - 1.), r2 = 1. - abs(fbm(p * 6. + S + 4.) * 2. - 1.);
    float k = pow(r1, 9.) + .45 * pow(r2, 12.); h = fbm(p * 5. + S) - k * .4; bump = 1.4;
    col = mix(A, B, h); glow = mix(G, vec3(1., .75, .35), smoothstep(.5, 1.1, k)) * smoothstep(.22, 1., k) * (2.4 + .8 * sin(time * .7 + h * 20.));
  } else {                    // star
    float w = fbm(p * 5. + vec3(0, time * .05, 0) + S), w2 = fbm(p * 13. - vec3(time * .08, 0, 0) + w * 2.);
    float f = pow(1. - max(dot(N, V), 0.), 2.2);
    o = vec4(mix(A, B, smoothstep(.25, .7, w * .6 + w2 * .5)) * (.62 + 1.1 * pow(w2 + .15, 2.)) + G * f * 1.1, 1.); return;
  }
  if (bump > 0.) { vec3 dx = dFdx(vW), dy = dFdy(vW); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, N), r2 = cross(N, dx);
    float det = dot(dx, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2); N = normalize(abs(det) * N - bump * detail * gr); }
  float nl = dot(N, sun), soft = dot(normalize(vN), sun), day = smoothstep(-.08, .22, soft);
  float dif = max(nl, 0.) * day; vec3 H = normalize(sun + V);
  vec3 lit = col * (dif * vec3(1.75, 1.65, 1.52) + vec3(.012, .017, .028));
  lit += gloss * pow(max(dot(N, H), 0.), 70.) * vec3(.5, .45, .4) * day * detail;
  float rim = pow(1. - max(dot(normalize(vN), V), 0.), 3.);
  lit += (kind == 3 || kind == 0 ? .12 : 1.) * rim * G * smoothstep(-.25, .5, soft) * 1.1;
  lit += glow + lights * vec3(1., .62, .25) * (1. - smoothstep(-.12, .08, soft));
  o = vec4(lit, 1.);
}`],
    /* the thin glow of air around a planet */
    air: [HEAD + `
layout(location=0) in vec3 p; uniform mat4 vp; uniform vec3 pos; uniform float r; out vec3 vW;
void main(){ vW = pos + p * r; gl_Position = vp * vec4(vW, 1.); }`, HEAD + `
in vec3 vW; out vec4 o; uniform vec3 pos, cam, sun, G; uniform float r, core, power;
void main(){
  vec3 d = normalize(vW - cam), oc = cam - pos; float tt = -dot(oc, d); vec3 q = oc + d * tt; float b = length(q);
  float k = clamp((r - b) / (r - core), 0., 1.); float inside = smoothstep(core * .985, core, b);
  float lit = power > 1.5 ? 1. : smoothstep(-.35, .55, dot(q / b, sun));
  o = vec4(G * pow(k, 3.4) * inside * lit * power, 0.);
}`],
    /* lit solid things: ship, station, asteroids, books */
    mesh: [HEAD + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 c;
layout(location=3) in vec3 iP; layout(location=4) in vec4 iR; layout(location=5) in vec3 iS; layout(location=6) in vec4 iC;
uniform mat4 vp, model; uniform float inst, time, rate; out vec3 vN, vW, vO; out vec4 vC;
vec3 turn(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1. - cos(a)); }
void main(){
  vec3 q = p, m = n; vC = c;
  if (inst > .5) { float a = iR.w + time * rate; q = turn(p * iS, iR.xyz, a) + iP; m = turn(n / max(iS, vec3(.001)), iR.xyz, a); vC = iC; }
  vO = p; vN = mat3(model) * m; vec4 w = model * vec4(q, 1.); vW = w.xyz; gl_Position = vp * w;
}`, HEAD + NOISE + `
in vec3 vN, vW, vO; in vec4 vC; out vec4 o;
uniform vec3 cam, sun, bounce; uniform float panels, inst, fade;
// vC.a says what it's made of: 0 rock or paint, 1 metal, 2 glass, 3 glowing
void main(){
  vec3 N = normalize(vN), V = normalize(cam - vW), c = vC.rgb; float m = vC.a;
  if (dot(N, V) < 0. && inst < .5) N = -N;
  if (m > 2.5) { o = vec4(c * fade, 1.); return; }
  float ao = 1.;
  if (panels > .5 && m < 1.5) {
    vec2 g = vec2(abs(vO.x) * 2.1, vO.z * 1.7); vec2 id = floor(g); vec2 f = min(fract(g), 1. - fract(g)), w = fwidth(g);
    float line = min(smoothstep(0., w.x * 1.4 + .012, f.x), smoothstep(0., w.y * 1.4 + .012, f.y));
    ao = mix(.5, 1., line); c *= .84 + .26 * hash(vec3(id, 3.)); c *= .9 + .2 * noise(vO * 7.);
  } else if (inst > .5 && m < .5) c *= .55 + .9 * fbm3(vO * 4. + vC.rgb * 9.);
  float nl = max(dot(N, sun), 0.); vec3 H = normalize(sun + V), R = reflect(-V, N);
  float gl = m > 1.5 ? 220. : m > .5 ? 46. : 14.; float ks = m > 1.5 ? 2.4 : m > .5 ? .8 : .12;
  float fr = .05 + .95 * pow(max(1. - max(dot(N, V), 0.), 0.), 5.);
  vec3 env = mix(vec3(.012, .016, .026), vec3(.10, .13, .19), smoothstep(-.2, .9, R.y)) + bounce * max(0., -R.y) * .6 + vec3(.9, .8, .7) * pow(max(dot(R, sun), 0.), 8.) * .5;
  vec3 col = c * (nl * vec3(1.75, 1.66, 1.55) + mix(vec3(.02, .026, .042), vec3(.055, .07, .1), N.y * .5 + .5) + bounce * max(0., -N.y) * .5) * ao;
  col += ks * pow(max(dot(N, H), 0.), gl) * nl * 1.8; col += env * (m > .5 ? .35 + fr : fr * .4);
  col += pow(max(1. - max(dot(N, V), 0.), 0.), 3.) * vec3(.10, .15, .24) * (inst > .5 ? .35 : 1.);
  o = vec4(col * fade, 1.);
}`],
    /* the name, as thick letters */
    word: [HEAD + `
layout(location=0) in vec2 p; uniform mat4 vp; uniform vec3 pos; uniform vec2 size; uniform float depth, layers; out vec2 uv; out float k; out vec3 vW;
void main(){ k = float(gl_InstanceID) / (layers - 1.); uv = p * .5 + .5; vW = pos + vec3(p * size, (k - 1.) * depth); gl_Position = vp * vec4(vW, 1.); }`, HEAD + `
in vec2 uv; in float k; in vec3 vW; out vec4 o; uniform sampler2D tex; uniform vec3 sun; uniform float fade, time;
void main(){
  float a = texture(tex, vec2(uv.x, 1. - uv.y)).r; a = smoothstep(.5 - fwidth(a), .5 + fwidth(a), a); if (a < .02) discard;
  float front = step(.999, k); float sweep = exp(-pow((uv.x - fract(time * .07) * 1.8 + .4) * 7. + uv.y, 2.));
  vec3 side = mix(vec3(.02, .008, .004), vec3(.95, .2, .035), k * k);
  vec3 face = vec3(.86, .85, .82) * mix(.5, 1.12, uv.y) + sweep * vec3(1.1, .8, .55);
  o = vec4(mix(side, face, front) * fade, a);
}`],
    flame: [HEAD + `
layout(location=0) in vec2 p; uniform mat4 vp, model; uniform vec3 at; uniform float len, wide; out vec2 q; out float ph;
void main(){ float a = p.x * 6.2831853; float r = wide * mix(1., .12, p.y) * (1. + .25 * sin(p.y * 9.) * (1. - p.y)); q = p; ph = a;
  gl_Position = vp * model * vec4(at + vec3(cos(a) * r, sin(a) * r, p.y * len), 1.); }`, HEAD + `
in vec2 q; in float ph; out vec4 o; uniform float time, power;
void main(){ float f = pow(max(1. - q.y, 0.), 1.7); float d = .75 + .25 * sin(q.y * 38. - time * 60.);
  o = vec4(mix(vec3(.12, .38, 1.6), vec3(1.5, 1.9, 2.4), pow(max(1. - q.y, 0.), 4.)) * f * d * power, 0.); }`],
    /* sparks, lasers and star-map lines */
    line: [HEAD + `
layout(location=0) in vec3 p; layout(location=1) in vec4 c; uniform mat4 vp; uniform float px; out vec4 col;
void main(){ gl_Position = vp * vec4(p, 1.); gl_PointSize = clamp(px * 90. / gl_Position.w, 1.5, 14. * px); col = c; }`, HEAD + `
in vec4 col; out vec4 o; uniform float round_;
void main(){ float a = round_ > .5 ? smoothstep(.5, 0., length(gl_PointCoord - .5)) : 1.; o = vec4(col.rgb * col.a * a, 0.); }`],
    /* a black hole that really bends the picture behind it */
    hole: [TRI, HEAD + NOISE + `
in vec2 uv; out vec4 o; uniform sampler2D scene, sky; uniform vec3 at; uniform mat3 camRot; uniform vec4 proj; uniform float rs, time, power;
vec3 behind(vec3 d){
  vec2 n = vec2(d.x / -d.z * proj.x - proj.z, d.y / -d.z * proj.y - proj.w);
  vec3 w = camRot * d; vec3 s = textureLod(sky, vec2(atan(w.x, -w.z) / 6.2831853 + .5, asin(clamp(w.y, -1., 1.)) / 3.1415927 + .5), 0.).rgb; s *= s;
  float inside = d.z < 0. ? smoothstep(1., .9, max(abs(n.x), abs(n.y))) : 0.;
  return inside > 0. ? mix(s, textureLod(scene, n * .5 + .5, 0.).rgb, inside) : s;
}
void main(){
  vec2 n = uv * 2. - 1.; vec3 d = normalize(vec3((n.x + proj.z) / proj.x, (n.y + proj.w) / proj.y, -1.));
  float t0 = dot(at, d), b = length(at - d * t0); vec3 base = textureLod(scene, uv, 0.).rgb;
  float reach = rs * 13.; if (b > reach || t0 < 0.) { o = vec4(base, 1.); return; }
  vec3 p = d * max(0., t0 - sqrt(reach * reach - b * b)) - at, v = d; p /= rs;
  vec3 up = normalize(vec3(.22, 1., .24)), e1 = normalize(cross(up, vec3(0, 0, 1))), e2 = cross(up, e1);
  vec3 hv = cross(p, v); float h2 = dot(hv, hv); vec3 acc = vec3(0.); float vis = 1.; bool eaten = false;
  float jit = hash(vec3(gl_FragCoord.xy, 1.));
  for (int i = 0; i < 90; i++) {
    float r = length(p); if (r < 1.) { eaten = true; break; } if (r > 13.6 && dot(p, v) > 0.) break;
    float st = clamp(r * .13, .04, 1.1) * (i == 0 ? jit : 1.); vec3 q = p + v * st; v = normalize(v - 1.5 * h2 * q / pow(r, 5.) * st);
    float y0 = dot(p, up), y1 = dot(q, up);
    if (y0 * y1 < 0.) { vec3 c = mix(p, q, y0 / (y0 - y1)); float cr = length(c);
      if (cr > 2.5 && cr < 9.) { float a = atan(dot(c, e2), dot(c, e1)); float sp = 2.6 / pow(cr, 1.5) * time;
        float tex = fbm3(vec3(cos(a + sp) * cr * 1.4, sin(a + sp) * cr * 1.4, cr * 2.2)) * 1.3; tex = mix(tex, .55, .25);
        float den = smoothstep(2.5, 3.1, cr) * smoothstep(9., 4.5, cr) * tex; vec3 vel = normalize(cross(up, c)); float dop = pow(1. / (1. + .55 * dot(vel, v)), 3.);
        vec3 hot = mix(vec3(1.9, .42, .08), vec3(2.6, 1.9, 1.35), smoothstep(6., 2.6, cr));
        acc += vis * hot * den * dop * 1.7; vis *= 1. - clamp(den * .9, 0., .92); } }
    p = q;
  }
  vec3 c = acc + (eaten ? vec3(0.) : behind(v) * vis);
  o = vec4(mix(base, c, power * smoothstep(1., .82, b / reach)), 1.);
}`],
    down: [TRI, HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 px; uniform float first;
void main(){ vec3 c = texture(tex, uv).rgb * .25; for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(tex, uv + d * px).rgb * .1875; } if (any(isnan(c)) || any(isinf(c))) c = vec3(0.);
  if (first > .5) { c = min(c, vec3(12.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.75, 1.7, l); } o = vec4(c, 1.); }`],
    up: [TRI, HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 px;
void main(){ vec3 c = texture(tex, uv).rgb * .25; for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(tex, uv + d * px).rgb * .0625;
  vec2 e = i < 2 ? vec2(d.x, 0.) : vec2(0., d.x); c += texture(tex, uv + e * px).rgb * .125; } o = vec4(c, 1.); }`],
    final: [TRI, HEAD + `
in vec2 uv; out vec4 o; uniform sampler2D scene, bloom; uniform float warp, day, time;
vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){
  vec2 c = uv - .5; float r = dot(c, c); vec2 s = c * r * warp * .05; vec3 col;
  col.r = texture(scene, uv - s).r; col.g = texture(scene, uv).g; col.b = texture(scene, uv + s).b;
  col += texture(bloom, uv).rgb * .17; col *= 1. - r * .75;
  col = pow(film(col * .82), vec3(1. / 2.2));
  float g = fract(sin(dot(gl_FragCoord.xy + fract(time) * 91., vec2(12.9898, 78.233))) * 43758.5453) - .5;
  // day side: the same sky as an ink star chart on pale paper
  float l = dot(col, vec3(.3, .55, .15)); vec3 paper = vec3(.902, .925, .949), ink = vec3(.03, .10, .22);
  vec3 chart = mix(paper, ink, smoothstep(.02, 1., l) * .95); chart = mix(chart, chart * (.55 + .9 * col / (max(col.r, max(col.g, col.b)) + .001)), .55 * smoothstep(.05, .4, l));
  o = vec4(mix(col, chart, day) + g * .022, 1.);
}`]
  };
})();
