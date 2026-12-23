// paranoia audio, Frutiger Aero edition: the scenery.
// One tall painting behind the page. Scrolling moves the camera down it:
// sky and clouds, grassy hills, the waterline, open water, the sea floor.
// A WebGL shader paints the world; a 2D canvas adds soap bubbles and fish.
(() => {
  const html = document.documentElement;
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TRAVEL = 2.0;      // how many screen heights the camera sinks over a whole page
  const SURFACE = -0.15;   // world height of the waterline (0 = bottom of the first screen)

  // s0/s1 sky top/horizon, su sun, g0/g1 grass dark/light, w0/w1 water shallow/deep
  const SCENES = {
    day:    { s0: "#0d6fd1", s1: "#bdeaff", su: "#fff6d0", g0: "#1f7d12", g1: "#a6e22e", w0: "#35c8ee", w1: "#043a7c", aur: .10, night: 0, aurc: "#ffffff" },
    lagoon: { s0: "#0095c8", s1: "#d6fff2", su: "#ffffff", g0: "#0b8a5b", g1: "#8df27a", w0: "#3df0d8", w1: "#00607f", aur: .14, night: 0, aurc: "#d0fff0" },
    sunset: { s0: "#5a3aa8", s1: "#ffc27a", su: "#ffd98a", g0: "#4b5a12", g1: "#e0b23a", w0: "#ff9d7a", w1: "#3b1a6b", aur: .12, night: 0, aurc: "#ffd0e8" },
    aurora: { s0: "#020b2a", s1: "#0b5a78", su: "#9fd8ff", g0: "#04331f", g1: "#1f9a52", w0: "#129aa8", w1: "#021238", aur: .85, night: 1, aurc: "#5dffb0" },
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  let cam = 0;
  const readCam = () => {
    const max = html.scrollHeight - innerHeight;
    cam = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) * TRAVEL : 0;
  };

  /* ---------- the shader ---------- */
  const FRAG = `
precision highp float;
uniform vec2 R; uniform float T, C, aur, night;
uniform vec3 s0, s1, su, g0, g1, w0, w1, aurc;
float h(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float caustic(vec2 p){ float t=T*.45; float a=n(p+vec2(t,0.)), b=n(p*1.35-vec2(0.,t)); return pow(1.-abs(a-b), 13.); }

vec3 sky(vec2 p, float A){
  float k = clamp((p.y-.28)/.75, 0., 1.);
  vec3 col = mix(s1, s0, pow(k, .85));
  vec2 sp = vec2(A*.76, .88);
  float d = length(p-sp);
  col += su*(.022/(d*d+.03))*(1.-night*.75);
  col += su*smoothstep(.052, .044, d)*.8;
  if (night > .5) {
    vec2 q = p*150.; float s = h(floor(q));
    col += step(.992, s)*smoothstep(.45, .0, length(fract(q)-.5))*(.5+.5*sin(T*1.5+s*900.))*k;
  }
  vec2 q = vec2(p.x*1.25+T*.010, p.y*2.7);
  float w = fbm(q*2.6)*.55, c = fbm(q*1.5+w), l = fbm((q+vec2(.06,.11))*1.5+w);
  float dens = smoothstep(.43, .60, c)*smoothstep(.24, .50, p.y);
  vec3 cc = mix(mix(s1, s0, .28), vec3(1.), clamp(.70+(c-l)*3.2, 0., 1.));
  col = mix(col, mix(cc, col, night*.75), dens*.92);
  for (int i=0;i<3;i++){
    float fi = float(i);
    float y = .52+.13*fi+.075*sin(p.x*(1.25+.2*fi)+T*.13+fi*2.1)+.03*sin(p.x*3.3-T*.09+fi);
    float e = p.y-y;
    float band = exp(-max(e,0.)*(6.+fi*2.))*smoothstep(-.014, .004, e);
    band *= .45+.75*n(vec2(p.x*16.+fi*9., T*.22));
    col += mix(aurc, vec3(.45,.55,1.), clamp(e*3.+fi*.2,0.,1.))*band*aur*(.75-.15*fi);
  }
  return col;
}
vec3 grass(vec2 p, float H, float s, float haze){
  float t = clamp((H-p.y)/.26, 0., 1.);
  vec3 col = mix(g1, g0, pow(t,.75));
  col *= .80+.42*n(vec2(p.x*s*1.7+p.y*28., p.y*s*.24));
  col *= .82+.36*fbm(p*3.+vec2(T*.03,0.));
  col += g1*smoothstep(.022, 0., H-p.y)*.35;
  return mix(col, s1, haze);
}
void main(){
  vec2 uv = gl_FragCoord.xy/R; float A = R.x/R.y;
  vec2 p = vec2(uv.x*A, uv.y-C);
  float x = p.x;
  float surf = ${SURFACE}+.008*sin(x*6.+T*1.2)+.005*sin(x*13.-T*1.7);
  vec3 col;
  if (p.y > surf) {
    float H1 = .345+.045*sin(x*1.7+1.)+.018*sin(x*4.1+.5);
    float H2 = .265+.065*sin(x*1.15+3.3)+.012*sin(x*3.7);
    float sway = .004*sin(T*1.4+x*9.);
    float H3 = .135+.060*sin(x*1.45+.5)+.020*n(vec2((x+sway)*150.,0.))+.010*n(vec2((x-sway)*330.,4.));
    if (p.y < H3) col = grass(p, H3, 120., 0.);
    else if (p.y < H2) col = grass(p, H2, 90., .14);
    else if (p.y < H1) col = grass(p, H1, 60., .42);
    else col = sky(p, A);
    col = mix(col, col*vec3(.55,.8,.9), smoothstep(.06, 0., p.y-surf)*.6);
  } else {
    float d = surf-p.y;
    col = mix(w0, w1, pow(clamp(d/1.65,0.,1.), .72));
    float a = x+d*.32+sin(d*1.3)*.05;
    float r = n(vec2(a*6.+T*.14, T*.10))*n(vec2(a*14.-T*.11, 3.));
    col += mix(vec3(.6,.95,1.), s1, .4)*pow(r,1.4)*exp(-d*1.15)*(1.15-night*.7);
    col += vec3(.8,1.,1.)*caustic(vec2(x*9., d*22.))*exp(-d*8.)*.45;
    col += vec3(1.)*smoothstep(.012, 0., d)*.75;
    vec2 dq = vec2(x*46.+T*.35, p.y*46.-T*.22), di = floor(dq); float ds = h(di);
    col += step(.965, ds)*smoothstep(.16, .0, length(fract(dq)-.2-.6*vec2(h(di+3.), h(di+7.))))*.22;
    float sb = -1.80+.035*sin(x*2.1+.4)+.015*sin(x*6.3);
    for (int i=0;i<2;i++){
      float fi = float(i);
      float xs = x+(.10+.04*fi)*sin(p.y*9.+T*.7+fi*2.+x*2.)*max(p.y-sb,0.);
      float kh = sb+(1.05-.35*fi)*pow(n(vec2(xs*(30.+fi*13.)+fi*31., 1.5)), 4.5);
      if (p.y < kh) { vec3 k = mix(mix(g0,w1,.62-.25*fi), g1, .30*clamp((p.y-sb)/.4,0.,1.)); col = mix(col, k, .82); }
    }
    if (p.y < sb) {
      vec3 sand = mix(vec3(.98,.88,.62), w0, .32)*(.62-night*.25);
      sand *= .88+.2*n(vec2(x*7.,p.y*70.+sin(x*5.)*3.));
      sand += vec3(.6,.9,.9)*caustic(vec2(x*8.,p.y*26.))*.28;
      col = mix(sand, w1, clamp((sb-p.y)*1.8,0.,.55));
    }
  }
  col += (h(gl_FragCoord.xy)-.5)/200.;
  gl_FragColor = vec4(col, 1.);
}`;

  const gcv = document.createElement("canvas");
  gcv.className = "scene"; gcv.setAttribute("aria-hidden", "true");
  let gl = null, U = {}, scale = Math.min(devicePixelRatio || 1, 1.5) * .6;
  try { if (sessionStorage.getItem("pa-lite") === "1") { html.classList.add("lite"); scale = .4; } } catch {}

  function initGL() {
    gl = gcv.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return false;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ["R", "T", "C", "aur", "night", "s0", "s1", "su", "g0", "g1", "w0", "w1", "aurc"].forEach((k) => (U[k] = gl.getUniformLocation(pr, k)));
    return true;
  }

  function setScene(name) {
    const s = SCENES[name] || SCENES.day;
    html.dataset.scene = SCENES[name] ? name : "day";
    if (!gl) return;
    ["s0", "s1", "su", "g0", "g1", "w0", "w1", "aurc"].forEach((k) => gl.uniform3fv(U[k], rgb(s[k])));
    gl.uniform1f(U.aur, s.aur); gl.uniform1f(U.night, s.night);
    paint(performance.now());
  }
  function paint(t) {
    if (!gl) return;
    gl.uniform2f(U.R, gcv.width, gcv.height);
    gl.uniform1f(U.T, RM ? 20 : 20 + t / 1000);
    gl.uniform1f(U.C, cam);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- bubbles and fish ---------- */
  const cv = document.createElement("canvas");
  cv.className = "scene life"; cv.setAttribute("aria-hidden", "true");
  const cx = cv.getContext("2d");
  let W = 0, H = 0, D = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // one glossy soap bubble, drawn once and stamped at any size
  const orb = document.createElement("canvas"); orb.width = orb.height = 160;
  {
    const o = orb.getContext("2d"), c = 80;
    let g = o.createRadialGradient(c, c, 30, c, c, 78);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.72, "rgba(190,240,255,.10)");
    g.addColorStop(.88, "rgba(255,190,240,.30)"); g.addColorStop(.95, "rgba(170,255,225,.50)"); g.addColorStop(1, "rgba(255,255,255,.85)");
    o.fillStyle = g; o.beginPath(); o.arc(c, c, 78, 0, 7); o.fill();
    o.save(); o.translate(54, 42); o.rotate(-.7); g = o.createRadialGradient(0, 0, 0, 0, 0, 26);
    g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)");
    o.scale(1, .55); o.fillStyle = g; o.beginPath(); o.arc(0, 0, 26, 0, 7); o.fill(); o.restore();
    o.strokeStyle = "rgba(255,255,255,.55)"; o.lineWidth = 5; o.lineCap = "round";
    o.beginPath(); o.arc(c, c, 62, .5, 1.25); o.stroke();
  }

  // fish face right; three species
  const fishSVG = (body, belly, stripe, fin) => `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120"><defs>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${body}"/><stop offset="1" stop-color="${belly}"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="c"><path d="M40 60C60 20 130 8 184 58C190 63 190 66 184 70C130 112 60 100 40 60Z"/></clipPath></defs>
<path d="M50 60C34 46 20 26 6 24C16 46 16 74 6 98C20 94 34 74 50 60Z" fill="${fin}"/>
<path d="M80 28C96 4 130 2 144 26Z" fill="${fin}"/><path d="M88 94C96 114 116 116 124 96Z" fill="${fin}"/>
<path d="M40 60C60 20 130 8 184 58C190 63 190 66 184 70C130 112 60 100 40 60Z" fill="url(#b)"/>
<g clip-path="url(#c)" fill="${stripe}"><path d="M138 0C126 40 126 80 138 120H122C110 80 110 40 122 0Z"/><path d="M84 0C74 40 74 80 84 120H68C60 80 60 40 68 0Z"/></g>
<path d="M56 50C76 24 130 16 170 50C130 40 90 40 56 50Z" fill="url(#g)"/>
<path d="M112 66C100 76 96 86 100 92C112 90 120 80 124 70Z" fill="${fin}"/>
<circle cx="160" cy="54" r="9" fill="#fff"/><circle cx="162" cy="54" r="5.5" fill="#06182c"/><circle cx="164" cy="51.500" r="2" fill="#fff"/></svg>`;
  const SPECIES = [["#ff7a1a", "#ffb347", "#ffffff", "#ff5a00"], ["#1d6bff", "#37c8ff", "#0a2a80", "#ffd400"], ["#ffe23a", "#fff7a8", "#23272f", "#ffb800"]]
    .map((s) => { const i = new Image(); i.src = "data:image/svg+xml," + encodeURIComponent(fishSVG(...s)); return i; });

  const bubbles = [], fish = [], drops = [];
  const newBubble = (b = {}, first) => Object.assign(b, { x: rnd(0, W), y: first ? rnd(0, H) : H + rnd(20, 200), r: Math.pow(Math.random(), 2.2) * 44 + 7, v: rnd(10, 26), p: rnd(0, 7) });
  const newFish = (f = {}, first) => {
    const dir = Math.random() < .5 ? 1 : -1, z = rnd(.45, 1);
    return Object.assign(f, { dir, z, x: first ? rnd(0, W) : dir > 0 ? -200 : W + 200, wy: rnd(SURFACE - .22, -1.62), v: rnd(22, 58) * z, p: rnd(0, 7), k: Math.floor(rnd(0, SPECIES.length)) });
  };

  function size() {
    W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 1.5);
    gcv.width = Math.max(2, Math.round(W * scale)); gcv.height = Math.max(2, Math.round(H * scale));
    cv.width = W * D; cv.height = H * D;
    if (gl) gl.viewport(0, 0, gcv.width, gcv.height);
    const nb = Math.round(Math.min(22, W / 62)), nf = Math.round(Math.min(11, W / 120));
    while (bubbles.length < nb) bubbles.push(newBubble({}, true)); bubbles.length = nb;
    while (fish.length < nf) fish.push(newFish({}, true)); fish.length = nf;
    readCam(); paint(performance.now()); life(0, performance.now());
  }

  let mx = 0, my = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });

  function life(dt, t) {
    const stare = window.PA?.paranoid;     // see secrets.js
    cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
    for (const f of fish) {
      if (stare) {                          // gather round the pointer and look at it
        const dx = mx - f.x, keep = 90 + f.p * 34;
        if (Math.abs(dx) > 8) f.dir = Math.sign(dx);
        if (Math.abs(dx) > keep) f.x += f.dir * f.v * 2.6 * dt;
        f.wy += Math.max(-.1, Math.min(.1, Math.min(SURFACE - .1, 1 - my / H - cam + Math.sin(f.p * 5) * .25) - f.wy)) * dt * 2.5;
      } else f.x += f.dir * f.v * dt;
      if (f.x < -220 || f.x > W + 220) newFish(f);
      const y = (1 - (f.wy + cam)) * H + Math.sin(t / 900 + f.p) * 8;
      if (y < -80 || y > H + 80) continue;
      const img = SPECIES[f.k]; if (!img.complete || !img.naturalWidth) continue;
      const w = 118 * f.z, h2 = w * .6, N = 14, sw = 200 / N;
      cx.save(); cx.translate(f.x, y); cx.scale(f.dir, 1); cx.globalAlpha = .45 + .55 * f.z;
      // slice the fish and bend it, more towards the tail
      for (let i = 0; i < N; i++) {
        const bend = Math.sin(t / 170 + f.p - i * .42) * (1 - i / N) * w * .055;
        cx.drawImage(img, i * sw, 0, sw, 120, -w / 2 + i * w / N, -h2 / 2 + bend, w / N + .6, h2);
      }
      cx.restore();
    }
    for (const b of bubbles) {
      b.y -= b.v * dt * (cam > .7 ? 1.9 : 1); b.p += dt;
      if (b.y < -60) newBubble(b);
      const x = b.x + Math.sin(b.p * .8) * 14, q = 1 + Math.sin(b.p * 3) * .035;
      b.sx = x; cx.drawImage(orb, x - b.r * q, b.y - b.r / q, b.r * 2 * q, b.r * 2 / q);
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.l -= dt * 2.4; if (d.l <= 0) { drops.splice(i, 1); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 260 * dt;
      cx.globalAlpha = d.l; cx.drawImage(orb, d.x - 4, d.y - 4, 8, 8); cx.globalAlpha = 1;
    }
  }

  // pop bubbles by clicking the empty scenery
  addEventListener("pointerdown", (e) => {
    if (e.target.closest("a,button,input,.win,.taskbar,.start,.gadget,dialog,.boot")) return;
    const b = bubbles.find((k) => Math.hypot(k.sx - e.clientX, k.y - e.clientY) < k.r + 8);
    if (!b) return;
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; drops.push({ x: b.sx + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 40, l: 1 }); }
    const r = b.r; newBubble(b);
    dispatchEvent(new CustomEvent("pa:pop", { detail: r }));
  });

  /* ---------- loop: 30 fps is plenty, and slow machines get less ---------- */
  let last = 0, slow = 0, seen = 0;
  function goLite() {
    html.classList.add("lite"); scale = .4;
    try { sessionStorage.setItem("pa-lite", "1"); } catch {}
    size();
  }
  function loop(t) {
    requestAnimationFrame(loop);
    const gap = html.classList.contains("lite") ? 48 : 31;
    if (t - last < gap) return;
    const dt = Math.min(.1, (t - last) / 1000);
    if (seen < 150 && t > 4000) { seen++; if (t - last > 70) slow++; if (seen === 150 && slow > 60 && !html.classList.contains("lite")) goLite(); }
    last = t;
    paint(t); life(dt, t);
  }

  document.body.prepend(gcv, cv);
  if (!initGL()) { gl = null; gcv.remove(); html.classList.add("no-gl"); }
  addEventListener("scroll", () => { readCam(); if (RM) { paint(0); life(0, 0); } }, { passive: true });
  addEventListener("resize", size);
  size();
  let stored = null; try { stored = localStorage.getItem("pa-scene"); } catch {}
  setScene(stored || html.dataset.scene || "day");
  if (!RM) requestAnimationFrame(loop);

  window.PA = Object.assign(window.PA || {}, { SCENES, setScene, RM });
})();
