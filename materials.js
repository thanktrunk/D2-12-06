// Vật liệu PBR sinh bằng mã (không cần tải ảnh): màu + pháp tuyến + độ nhám.
import * as THREE from "three";

export function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y, z = 0) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

// nhiễu lặp được theo chu kỳ px, py
function noise(x, y, px, py, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  // chạy hàng chục triệu lần: không tạo hàm con để khỏi sinh rác bộ nhớ
  const x0 = ((xi % px) + px) % px, x1 = (((xi + 1) % px) + px) % px, y0 = ((yi % py) + py) % py, y1 = (((yi + 1) % py) + py) % py;
  return mix(mix(hash(x0, y0, s), hash(x1, y0, s), u), mix(hash(x0, y1, s), hash(x1, y1, s), u), v);
}
function fbm(u, v, px, py, oct, s = 0) {
  let a = 0.5, sum = 0, n = 0;
  for (let i = 0; i < oct; i++) { sum += a * noise(u * px, v * py, px, py, s + i * 17); n += a; a *= 0.5; px *= 2; py *= 2; }
  return sum / n;
}
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = smooth(0, 1, x - X), v = smooth(0, 1, y - Y), w = smooth(0, 1, z - Z);
  const l = (k) => mix(mix(hash(X, Y, k), hash(X + 1, Y, k), u), mix(hash(X, Y + 1, k), hash(X + 1, Y + 1, k), u), v);
  return mix(l(Z), l(Z + 1), w);
}
const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

let detail = 1; // 1 = đầy đủ; 0.5 = vân nhỏ một nửa mỗi chiều cho điện thoại, máy tính bảng
function tex(data, n, srgb, metres) {
  const c = document.createElement("canvas"); c.width = c.height = n;
  c.getContext("2d").putImageData(new ImageData(data, n, n), 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / metres, 1 / metres);
  t.userData.mimeType = "image/jpeg";
  return t;
}
// fn(u, v) → [r, g, b, cao, nhám]; metres = cạnh ô vân ngoài đời
function pbr(n, metres, bump, fn) {
  n *= detail; bump *= detail;
  const col = new Uint8ClampedArray(n * n * 4), nor = new Uint8ClampedArray(n * n * 4), rou = new Uint8ClampedArray(n * n * 4), H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, k = i * 4, p = fn(x / n, y / n);
    col[k] = p[0] * 255; col[k + 1] = p[1] * 255; col[k + 2] = p[2] * 255; H[i] = p[3];
    rou[k] = 255; rou[k + 1] = p[4] * 255; rou[k + 2] = 0; col[k + 3] = rou[k + 3] = 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, h = (a, b) => H[((y + b + n) % n) * n + ((x + a + n) % n)];
    const dx = (h(-1, 0) - h(1, 0)) * bump, dy = (h(0, 1) - h(0, -1)) * bump, l = 1 / Math.hypot(dx, dy, 1);
    nor[k] = (dx * l * 0.5 + 0.5) * 255; nor[k + 1] = (dy * l * 0.5 + 0.5) * 255; nor[k + 2] = (l * 0.5 + 0.5) * 255; nor[k + 3] = 255;
  }
  return { map: tex(col, n, true, metres), normalMap: tex(nor, n, false, metres), roughnessMap: tex(rou, n, false, metres) };
}
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

function* textures() { // yield sau mỗi bộ vân để trang kịp vẽ tiến độ
  const T = {};
  // gạch men vân đá 60×60
  yield;
  T.marble = pbr(1024, 1.2, 1.2, (u, v) => {
    const i = Math.floor(u * 2), j = Math.floor(v * 2), fu = (u * 2) % 1, fv = (v * 2) % 1, s = 50 + i * 3 + j * 7;
    const wx = fbm(fu, fv, 3, 3, 4, s) - 0.5, wy = fbm(fu, fv, 3, 3, 4, s + 9) - 0.5;
    const a = Math.abs(fbm(clamp(fu * 0.8 + wx * 0.5 + fv * 0.35, 0, 2), fv * 0.5 + wy * 0.4, 3, 3, 2, s + 20) - 0.5);
    const vein = (1 - smooth(0, 0.014, a)) * smooth(0.35, 0.7, fbm(fu, fv, 3, 3, 2, s + 31)) * 0.34 + (1 - smooth(0, 0.09, a)) * 0.05;
    const e = Math.min(fu, 1 - fu, fv, 1 - fv), g = 1 - smooth(0.0018, 0.0034, e), b = 0.93 - vein + wx * 0.03;
    return [mix(b, 0.66, g), mix(b * 0.995, 0.64, g), mix(b * 0.985, 0.6, g), 1 - g, mix(0.13 + vein * 0.2, 0.8, g)];
  });
  // sàn gỗ vàng mật, thanh 15 cm
  yield;
  T.floorWood = pbr(1024, 1.2, 1.4, (u, v) => {
    const row = Math.floor(v * 8), fv = (v * 8) % 1, off = hash(row, 3), pu = (u + off) % 1, id = row * 2, fu = pu;
    const warp = fbm(u, v, 3, 16, 3, 5) * 0.09, g = fbm(u + hash(id, 9), (v + warp * 0.12) % 1, 4, 90, 4, 11), fine = noise(u * 24, v * 512, 24, 512, 4);
    const ring = 0.5 + 0.5 * Math.sin((fv * 5 + fbm(u, v, 3, 8, 3, id) * 9) * 3.1), k = 0.84 + hash(id, 21) * 0.13 + (g - 0.5) * 0.22 + (ring - 0.5) * 0.05 - (fine > 0.86 ? 0.07 : 0);
    const e = Math.min(Math.min(fv, 1 - fv) / 8, Math.min(fu, 1 - fu)), gap = 1 - smooth(0.0008, 0.0022, e), c = tint([0.9, 0.67, 0.41], k);
    return [...tint(c, 1 - gap * 0.4), 1 - gap + g * 0.08, 0.36 + (1 - g) * 0.16];
  });
  // vân gỗ trung tính, nhuộm bằng material.color; thớ chạy theo u
  yield;
  T.grain = pbr(1024, 0.9, 1.2, (u, v) => {
    const w = fbm(u, v, 2, 6, 3, 3), ring = 0.5 + 0.5 * Math.sin((v * 9 + w * 5) * 6.2832), g = fbm(u, v, 5, 120, 4, 8), pore = noise(u * 30, v * 420, 30, 420, 2);
    const k = 0.87 + (g - 0.5) * 0.2 + (ring - 0.5) * 0.06 - (pore > 0.84 ? 0.05 : 0);
    return [clamp(k), clamp(k * 0.975), clamp(k * 0.94), g * 0.5 - (pore > 0.84 ? 0.35 : 0), 0.8 + (0.5 - g) * 0.35];
  });
  yield;
  T.fabric = pbr(512, 0.16, 2.2, (u, v) => {
    const n = 48, a = Math.sin(u * n * 6.2832), b = Math.sin(v * n * 6.2832), over = (Math.floor(u * n) + Math.floor(v * n)) % 2, h = over ? Math.abs(a) : Math.abs(b), f = fbm(u, v, 10, 10, 4, 6), k = 0.78 + h * 0.16 + (f - 0.5) * 0.12;
    return [k, k, k, h * 0.8 + f * 0.6, 0.95];
  });
  yield;
  T.plaster = pbr(512, 0.7, 1.5, (u, v) => { const f = fbm(u, v, 40, 40, 4, 2), s = fbm(u, v, 3, 3, 3, 40), k = 0.965 + (s - 0.5) * 0.05; return [k, k, k, f, 0.92]; });
  yield;
  T.brush = pbr(512, 0.5, 0.35, (u, v) => { const f = fbm(u, v, 260, 3, 2, 3), k = 0.9 + (f - 0.5) * 0.12; return [k, k, k, f, 0.75 + f * 0.4]; });
  yield;
  const ceramic = (c0, c1, grout, nx, ny, seed) => (u, v) => {
    const fu = (u * nx) % 1, fv = (v * ny) % 1, id = hash(Math.floor(u * nx), Math.floor(v * ny), seed), f = fbm(u, v, 6, 6, 5, seed), e = Math.min(Math.min(fu, 1 - fu) / nx, Math.min(fv, 1 - fv) / ny), g = 1 - smooth(0.0022, 0.0042, e), t = clamp(f * 0.8 + id * 0.25);
    return [0, 1, 2].map((i) => mix(mix(c0[i], c1[i], t), grout[i], g)).concat([1 - g + f * 0.1, mix(0.3 + f * 0.25, 0.9, g)]);
  };
  yield;
  T.slate = pbr(512, 1.2, 2, ceramic(rgb(0x4a413b), rgb(0x74675e), rgb(0x8d8478), 4, 4, 5));
  yield;
  T.brownTile = pbr(512, 1.2, 2, ceramic(rgb(0x4f4037), rgb(0x6f5d50), rgb(0x9a8f82), 2, 4, 8));
  yield;
  T.balcony = pbr(512, 1.2, 2, ceramic(rgb(0xa99a7e), rgb(0xd3c5a8), rgb(0x877c66), 3, 3, 12));
  yield;
  T.stone = pbr(512, 0.4, 0.4, (u, v) => { const s = noise(u * 180, v * 180, 180, 180, 6), f = fbm(u, v, 8, 8, 4, 9), k = 0.82 + (f - 0.5) * 0.14 + (s > 0.86 ? 0.13 : s < 0.12 ? -0.16 : 0); return [k, k * 0.965, k * 0.9, f, 0.28]; });
  yield;
  T.knit = pbr(512, 0.35, 2, (u, v) => { const f = fbm(u, v, 9, 9, 4, 3), a = Math.sin(u * 125.66 + Math.sin(v * 125.66) * 0.8), k = 0.88 + a * 0.05 + (f - 0.5) * 0.12; return [k, k, k, a * 0.5 + f, 0.97]; });
  return T;
}

function painted(size, draw, alpha) {
  const c = document.createElement("canvas"); c.width = c.height = size; draw(c.getContext("2d"), size, rng(size + 7));
  let out = c; if (detail < 1) { out = document.createElement("canvas"); out.width = out.height = size * detail; out.getContext("2d").drawImage(c, 0, 0, out.width, out.height); c.width = c.height = 0; }
  const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (!alpha) t.userData.mimeType = "image/jpeg"; return t;
}
const rugArt = (g, s, r) => { // tam giác/hình thang xám – vàng – kem có ô kẻ sọc như tấm thảm trong video
  const cols = ["#55535f", "#c39a35", "#ded6c4", "#8b8590", "#272a35", "#cbc1ae", "#6d6977"], w = s / 4, h = s / 9;
  g.fillStyle = "#625f6c"; g.fillRect(0, 0, s, s);
  for (let j = 0; j < 9; j++) for (let i = -1; i < 5; i++) {
    const x = i * w + (j % 2) * w * 0.5, y = j * h, d = (j % 2 ? 1 : -1) * w * 0.28, k = Math.floor(r() * 7), cut = r();
    const shape = () => { g.beginPath(); g.moveTo(x + d, y); g.lineTo(x + w * 0.95 + d, y); g.lineTo(x + w * (cut > 0.5 ? 0.95 : 0.6), y + h); g.lineTo(x, y + h); g.closePath(); };
    shape(); g.fillStyle = cols[k]; g.fill();
    if (r() > 0.62) { g.save(); shape(); g.clip(); g.fillStyle = k === 4 || k === 0 ? "#d9d1c0" : "#3d3c48"; for (let q = 0; q < h; q += 9) g.fillRect(x - w, y + q, w * 3, 3); g.restore(); }
  }
  g.globalAlpha = 0.1; for (let i = 0; i < 26000; i++) { g.fillStyle = r() > 0.5 ? "#fff" : "#000"; g.fillRect(r() * s, r() * s, 2, 2); }
};
const leafArt = (a, b) => (g, s) => {
  const q = g.createLinearGradient(0, 0, s, 0); q.addColorStop(0, a); q.addColorStop(0.47, b); q.addColorStop(0.5, "#b9cf8d"); q.addColorStop(0.53, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, s, s);
  g.strokeStyle = "rgba(200,225,150,.22)"; g.lineWidth = 1.2; for (let y = -s; y < s * 1.4; y += 9) { g.beginPath(); g.moveTo(s / 2, y + 20); g.lineTo(0, y - 14); g.moveTo(s / 2, y + 20); g.lineTo(s, y - 14); g.stroke(); }
};
const dots = (bg, fg) => (g, s, r) => { g.fillStyle = bg; g.fillRect(0, 0, s, s); g.fillStyle = fg; for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { g.save(); g.translate(((i + (j % 2) / 2 + 0.25) * s) / 7, ((j + 0.5) * s) / 7); g.rotate((j % 2 ? 1 : -1) * 0.6); g.beginPath(); g.ellipse(0, 0, s * 0.022, s * 0.045, 0, 0, 7); g.fill(); g.restore(); } };
const triArt = (g, s, r) => { const c = ["#2a2a2c", "#cbb894", "#8d8674", "#2a2a2c", "#b5a27f", "#6d6a62"], h = s / 2; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = i * h, y = j * h, f = (i + j) % 2, k = (i * 2 + j) % 3; g.fillStyle = c[k]; g.fillRect(x, y, h, h); g.fillStyle = c[(k + 1 + f) % 6]; g.beginPath(); if (f) { g.moveTo(x, y); g.lineTo(x + h, y + h); g.lineTo(x, y + h); } else { g.moveTo(x + h, y); g.lineTo(x + h, y + h); g.lineTo(x, y + h); } g.fill(); } g.globalAlpha = 0.12; for (let i = 0; i < 9000; i++) { g.fillStyle = r() > 0.5 ? "#fff" : "#000"; g.fillRect(r() * s, r() * s, 2, 2); } };
const basketArt = (g, s) => { g.fillStyle = "#c9201f"; g.fillRect(0, 0, s, s); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 64; i++) for (let j = 0; j < 12; j++) g.fillRect(((i + 0.3) * s) / 64, s * (0.3 + j * 0.05), s / 150, s * 0.022); g.globalCompositeOperation = "source-over"; };
const floralArt = (g, s, r) => { // vải hoa nhí nền kem
  g.fillStyle = "#efe6d3"; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { g.save(); g.translate(r() * s, r() * s); g.rotate(r() * 6.28); g.globalAlpha = 0.75; g.strokeStyle = "#a59a80"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(22, -16, 58, -4); g.stroke(); g.fillStyle = ["#a89c7e", "#b9ab8c", "#9c9478"][i % 3]; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(12 + k * 11, (k % 2 ? 7 : -13), 9, 3.6, k % 2 ? 0.6 : -0.6, 0, 7); g.fill(); } if (i % 2) { g.fillStyle = i % 4 === 1 ? "#c9a08c" : "#c7b48c"; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(Math.cos(k * 1.257) * 8, Math.sin(k * 1.257) * 8, 7, 5, k * 1.257, 0, 7); g.fill(); } g.fillStyle = "#8d7a52"; g.beginPath(); g.arc(0, 0, 3.4, 0, 7); g.fill(); } g.restore(); }
};
const laptopArt = (g, s) => { g.fillStyle = "#1a2140"; g.fillRect(0, 0, s, s); g.fillStyle = "#f2f4fb"; g.fillRect(s * 0.06, s * 0.1, s * 0.62, s * 0.74); g.fillStyle = "#cdd5ee"; for (let i = 0; i < 9; i++) g.fillRect(s * 0.1, s * (0.17 + i * 0.07), s * (0.3 + 0.2 * hash(i, 4)), s * 0.02); g.fillStyle = "#3956b8"; for (let i = 0; i < 5; i++) g.fillRect(s * 0.72, s * (0.1 + i * 0.15), s * 0.22, s * 0.12); };
const clockArt = (g, s) => { g.fillStyle = "#3a2a20"; g.fillRect(0, 0, s, s); g.strokeStyle = "#d8b98a"; for (let i = 0; i < 60; i++) { const a = (i * Math.PI) / 30, l = i % 5 ? 0.02 : 0.07; g.lineWidth = i % 5 ? 2 : 7; g.beginPath(); g.moveTo(s / 2 + Math.sin(a) * s * 0.44, s / 2 - Math.cos(a) * s * 0.44); g.lineTo(s / 2 + Math.sin(a) * s * (0.44 - l), s / 2 - Math.cos(a) * s * (0.44 - l)); g.stroke(); } };
const meshArt = (g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = "#15161a"; for (let i = 0; i < 16; i++) g.fillRect(0, (i * s) / 16, s, s / 27); for (let i = 0; i < 32; i++) g.fillRect((i * s) / 32, 0, s / 90, s); };

const runAll = (g) => { for (;;) { const q = g.next(); if (q.done) return q.value; } };
export async function prepareMaterials(onStep = () => {}, scale = 1) { // bản không chặn trang; onStep nhận 0..1
  detail = scale;
  const g = textures(); let i = 0, q;
  while (!(q = g.next()).done) { onStep(Math.min(1, i++ / 12)); await new Promise((r) => setTimeout(r, 16)); }
  return makeMaterials(q.value);
}
export function makeMaterials(T = runAll(textures())) {
  const std = (color, roughness = 0.8, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x });
  // t = bộ vân, n = độ nổi. userData: wood → thớ theo cạnh dài; world → uv theo toạ độ nhà; fit → giữ uv 0..1
  const pat = (t, color, rough = 1, n = 1, user = {}, x = {}) => { const m = std(color, rough, { ...T[t], ...x }); m.normalScale.set(n, n); m.userData = user; return m; };
  const wood = (c, r = 0.7) => pat("grain", c, r, 0.5, { wood: true });
  const cloth = (c, n = 0.8, x) => pat("fabric", c, 1, n, {}, x);
  const fit = (map, r, x) => { const m = std(0xffffff, r, { map, ...x }); m.userData = { fit: true }; return m; };
  const W = { world: true }, two = { side: THREE.DoubleSide };
  const m = {
    wall: pat("plaster", 0xf3ede3, 1, 0.2, W), balconyWall: pat("plaster", 0xdcc497, 1, 0.25, W), ceiling: pat("plaster", 0xfaf8f3, 1, 0.2, W), trim: std(0xe8dcc4, 0.42), skirt: std(0xc9c3b8, 0.35),
    marble: pat("marble", 0xffffff, 1, 0.5, W), wood: pat("floorWood", 0xffffff, 1, 0.6, W), slate: pat("slate", 0xffffff, 1, 0.8, W), tile: pat("balcony", 0xffffff, 1, 0.8, W), brownTile: pat("brownTile", 0xffffff, 0.8, 0.7, W),
    rug: fit(painted(1024, rugArt), 1, { normalMap: T.knit.normalMap.clone() }),
    oak: wood(0xa98049, 0.6), ash: wood(0xe3c394, 0.75), ashV: pat("grain", 0xd8bd97, 0.75, 0.4, { wood: true, up: true }), redwood: wood(0x7f4027, 0.45), yellowwood: wood(0xe2a550, 0.6), walnut: wood(0x63402e, 0.65), darkwood: wood(0x43342d, 0.6), twig: std(0x6a4c30, 0.9),
    white: std(0xf2efe9, 0.32), stool: std(0x9fb3c6, 0.4), ivory: std(0xe4dac2, 0.35), skin: std(0xd8a686, 0.5), gold: std(0xd0a548, 0.22, { metalness: 1 }), bow: std(0x6b1222, 0.7), violet: std(0x84578f, 0.6), navyGlaze: std(0x1b2338, 0.15), pinkFur: std(0xeec3cd, 0.95), greyBlue: std(0x8e9cab, 0.85), mint: std(0x9fb8ae, 0.2), ceramic: std(0xfbfaf7, 0.07), cream: std(0xf1dfa2, 0.35), linen: cloth(0xe9d9b4), stone: pat("stone", 0xffffff, 1, 0.2),
    blue: std(0x0f70b8, 0.08), navy: cloth(0x2f5273), navyDark: cloth(0x233b59), sheet: cloth(0xa9c3e0, 0.3), quilt: cloth(0xf0ece4, 0.35), grey: cloth(0xa3a5aa), khaki: cloth(0x9c8e70), bean: cloth(0x444553, 0.5),
    leafCloth: fit(painted(512, dots("#e9e2d0", "#2e3d49")), 0.95, two), black: std(0x18191c, 0.42), blackCloth: cloth(0x24252a, 0.7), screen: std(0x050608, 0.06), plastic: std(0x2a2c31, 0.55),
    steel: pat("brush", 0xb4b7ba, 0.36, 0.4, {}, { metalness: 0.85 }), fridge: pat("brush", 0xdde1e3, 0.55, 0.12, {}, { metalness: 0.12 }), alu: std(0xc6c9cb, 0.38, { metalness: 0.3 }), chrome: std(0xdcdfe2, 0.12, { metalness: 1 }), teal: std(0x14777f, 0.35), tealCloth: cloth(0x11605b, 1, two), fir: std(0xa3c0a9, 0.9, { side: THREE.DoubleSide }), aqua: cloth(0x4fa3b5, 1, two),
    pink: cloth(0xb89a7e, 0.6, two), sheer: cloth(0xf6efe0, 0.5, { transparent: true, opacity: 0.86, ...two }),
    glass: std(0xb8d0d4, 0.03, { transparent: true, opacity: 0.14, depthWrite: false }), mirror: std(0xe6ecef, 0.02, { metalness: 1 }), bottle: std(0x7e5a24, 0.08, { transparent: true, opacity: 0.8 }), bottleGreen: std(0x1c3a22, 0.08),
    leaf: fit(painted(256, leafArt("#2c5f2a", "#417a36")), 0.55, two), leafLight: fit(painted(256, leafArt("#5d8f36", "#82aa4a")), 0.6, two), soil: pat("knit", 0x3a2a1e, 1, 1.5), blossom: std(0xe6c234, 0.8),
    leafPlastic: std(0x6f9a35, 0.35), gloss: std(0xf0ece2, 0.16), shell: std(0xe9cdbb, 0.3), straw: cloth(0xc9ac7c, 0.9, two), mustard: cloth(0xb98a22, 0.5), hammock: cloth(0x24423a, 0.9, two), triRug: fit(painted(512, triArt), 1), basket: fit(painted(512, basketArt, true), 0.4, { transparent: true, alphaTest: 0.5, ...two }), ironBlue: std(0x2a2fa8, 0.25), net: std(0x0f6a4c, 0.95, { transparent: true, opacity: 0.45, depthWrite: false, ...two }), floral: fit(painted(1024, floralArt), 1, { normalMap: T.fabric.normalMap, ...two }), red: std(0xb81c26, 0.35), yellow: std(0xf0bd17, 0.45), pinkBox: std(0xd6788c, 0.4), clay: std(0x443c39, 0.55), rail: std(0x23262a, 0.45, { metalness: 0.5 }), paper: std(0xece7db, 0.9), kraft: std(0xb58a5c, 0.9), rubber: std(0x0f1012, 0.75),
    lamp: std(0xffffff, 1, { emissive: 0xffe9c9, emissiveIntensity: 6 }), clock: fit(painted(512, clockArt), 0.5),
    laptop: fit(painted(256, laptopArt), 0.2, { emissive: 0xffffff, emissiveIntensity: 0.9 }), mesh: fit(painted(512, meshArt, true), 0.8, { transparent: true, ...two }),
  };
  m.laptop.emissiveMap = m.laptop.map; m.laptop.color.set(0x222222);
  m.rug.normalMap.repeat.set(5, 7);
  for (const k in m) m[k].name = k;
  return m;
}
