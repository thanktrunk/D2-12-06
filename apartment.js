// Mô hình căn hộ dựng theo video IMG_9189.MOV và ảnh IMG_9190–9199. Đơn vị: mét.
// Trục: +X = đông (phía TV), -Z = bắc (phía ban công / phòng làm việc), Y = lên.
// Kích thước theo giấy tờ, số đo của chủ nhà và tỉ lệ trên mặt bằng: xem MEASUREMENTS.md. Tường vẽ mỏng 10 cm, giữ đúng số lọt lòng.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeMaterials, noise3, prepareMaterials, rng } from "./materials.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export { prepareMaterials };
export const H = 2.7; // chiều cao trần
export const HK = 2.61; // trần bếp hạ cấp, từ z = 4.3
export const ceilAt = (x, z) => ((x < 3.6 && z > 4.3) || (x > 3.65 && z > 0 && z < 4.1) ? HK : H); // bếp và phòng ngủ chính có trần hạ
const T = 0.1; // độ dày tường

// x0, z0, x1, z1 = mép sàn; view = vị trí mắt + điểm nhìn khi đi vào phòng
// phòng làm việc theo số đo của chủ nhà: lọt lòng 2,97 m, bàn 1,37 m sát tường phải, cạnh bàn chạm mép cửa sổ
const SL = 2.58, SR = SL + 2.97, DESK = 1.37; // mặt vách tủ âm tường, mặt tường phải, chiều dài bàn
const VX = SR + 0.05; // tim vách phòng làm việc | ban công phơi
const ST = 2.36, VE = 6.85, NB = -2.8, LG = -1.95; // tim vách góc giặt | phòng làm việc, tim tường đông ban công phơi, tường bắc, lan can
const WIN = [SR - DESK - 0.9, SR - DESK]; // cửa sổ rộng 0,9 m
export const ROOMS = [
  { id: "living", name: "Phòng khách", rect: [0, 0, 3.6, 7.2], floor: "marble", label: [1.75, 2.6], eye: [1.75, 5.95], look: [2.0, 1.25, 0] },
  { id: "kitchen", name: "Bếp", label: [2.2, 5.95], eye: [1.5, 4.25], look: [2.9, 1.15, 6.9] },
  { id: "hall", name: "Sảnh nhỏ", rect: [3.6, 4.1, 4.95, 5.25], floor: "marble", hidden: true },
  { id: "master", name: "Phòng ngủ chính", rect: [3.6, 0, 6.55, 4.1], floor: "wood", label: [5.1, 1.9], eye: [4.25, 3.75], look: [5.6, 0.95, 0.4] },
  { id: "study", name: "Phòng làm việc", rect: [ST, NB, VX, 0], floor: "wood", label: [4.1, -1.45], eye: [3.0, -0.35], look: [4.7, 0.95, -2.7] },
  { id: "bath1", name: "WC chung", rect: [3.65, 5.25, 4.95, 7.2], floor: "slate", label: [4.3, 6.2], eye: [4.55, 5.55], look: [4.15, 0.7, 7.1] },
  { id: "bath2", name: "WC phòng ngủ", rect: [4.95, 4.1, 6.55, 7.2], floor: "slate", label: [5.75, 5.6], eye: [5.75, 4.4], look: [5.75, 0.8, 7.1] },
  { id: "balcony", name: "Ban công cây", rect: [0, LG, 1.5, 0], floor: "tile", label: [0.75, -1], eye: [0.95, -0.2], look: [0.6, 1.0, -1.95] },
  { id: "laundry", name: "Góc giặt", rect: [1.5, NB, ST, 0], floor: "tile", label: [1.93, -1.4], eye: [1.75, -1.1], look: [2.05, 0.75, -2.6] },
  { id: "balcony2", name: "Ban công phơi", rect: [VX, LG, VE, 0], floor: "tile", label: [6.22, -0.95], eye: [6.1, -0.2], look: [6.1, 0.8, -1.9] },
];

// [x0, z0, x1, z1, lỗ mở: [từ, đến, đáy, đỉnh] đo theo toạ độ dọc tường]
const WALLS = [
  [0, LG, 0, 7.2, [[5.55, 6.45, 0, 2.085, "redwood"]]], // tây – cửa chính, 1 m tính cả khung
  [0, 7.2, 6.55, 7.2], // nam
  [6.55, 0, 6.55, 7.2], // đông
  [VE, LG, VE, 0], // đông, đoạn ban công lệch ra ngoài
  [0, 0, VE, 0, [[0.1, 1.4, 0, 2.35], [2.74, 3.49, 0, 2.1], [5.7, 6.45, 0, 2.35]]], // cửa ban công cây 1,4 m tính cả khung
  [1.5, NB, 1.5, 0, [[-1.75, -1.0, 0, 2.1], [-0.85, -0.2, 0.95, 2.2]]], // ban công | góc giặt
  [1.5, NB, ST, NB, [[1.65, 2.2, 1.5, 2.3]]],
  [ST, NB, ST, 0],
  [ST, NB, VX, NB, [[...WIN, 0.7, 2.4]]], // cửa sổ phòng làm việc
  [VX, NB, VX, 0],
  [3.65, 0, 3.65, 1.14], [3.65, 2.94, 3.65, 4.1], // tường TV, chừa chỗ kệ âm tường phòng ngủ
  [3.6, 4.1, 6.55, 4.1, [[3.9, 4.72, 0, 2.1], [5.2, 5.9, 0, 2.1]]],
  [4.95, 4.1, 4.95, 7.2],
  [3.6, 5.25, 4.95, 5.25, [[4.15, 4.85, 0, 2.1]]], // cửa WC chung
  [3.65, 5.25, 3.65, 7.2],
];

// Đồ đạc dựng theo toạ độ ban đầu trong từng món, rồi dời theo tường ở đây: [dx, dz].
// Món phải khít tường dùng hàm: tấm lớn co giãn theo hàm, món nhỏ chỉ dời chỗ nên không méo.
const lerp = (a, b, c, d) => (v) => c + ((v - a) * (d - c)) / (b - a);
const BEP_Z = (z) => (z <= 6.72 ? 5.22 + (z - 5.22) * 0.8 : z - 0.3), TV_Z = lerp(0.8, 4.05, 1.14, 4.07), trai30 = (x) => x - 0.3;
const MOVE = {
  KeBinhHoa: [0, -0.06], QuatTreoTuong: [0, -0.38], BanAn: [lerp(0.08, 1.3, 0.08, 1.48), (z) => z - 0.38],
  GheAn1: [0.1, -0.52], GheAn2: [0.1, -0.24], GheAn3: [0, -0.52], GheAn4: [0, -0.24], GheAn5: [0.12, -0.38],
  BanLamViecKhach: [-0.13, 0], GheXoayPhongKhach: [-0.13, 0], DieuHoaKhach: [-0.13, 0], DongHo: [-0.13, 0], GuongDung: [-0.3, 0],
  VachTV: [trai30, TV_Z], KeKhungGo: [trai30, TV_Z], VongXep: [-0.05, 0], QuatTran: [-0.1, 0], DenOpTran: [-0.1, -0.2],
  TuBepDuoi: [trai30, BEP_Z], TuBepTren: [trai30, BEP_Z], ThungRacTreo: [-0.3, -0.3], DoTrenTuBep: [-0.3, -0.3], TuLanh: [-0.3, -0.3], KeGiay: [0, -0.3], ThamCua: [0, -0.42], ThamBep: [-0.3, -0.3],
  CayNuocNong: [-0.27, 0],
  GiuongNgu: [-0.85, 0], TabDauGiuong: [-0.85, 0], QuatDung: [-0.85, 0], ThamPhongNgu: [-0.75, 0], DieuHoaPhongNgu: [-0.45, 0], DoTreoSauCua: [-0.3, 0],
  TuQuanAo: [lerp(4.02, 6.02, 3.71, 5.41), (z) => z], HocTuongPhongNgu: [(x) => x - 0.6, lerp(0.95, 2.95, 1.19, 2.89)],
  BanPhongLamViec: [0, 0.3], KeSach: [-0.24, 0], QuatBan: [-0.24, 0], GheLuoi: [-0.24, 0.05], GheQuatHop: [-0.24, 0.3], DieuHoaPhongLamViec: [-0.24, 0.3], MocTreo: [-0.24, 0],
  BonCauChung: [-0.4, -0.3], LavaboChung: [-0.3, -0.3], KeWCChung: [-0.4, -0.3], BonCauNgu: [-0.55, -0.17], LavaboNgu: [-0.55, -0.1], PhongTamKinh: [lerp(5.55, 7.35, 5, 6.5), (z) => z - 0.3],
  CayBanCong: [lerp(0.05, 1.55, 0.05, 1.45), lerp(-2.15, 0, -1.9, 0)], GianPhoiTuong: [0, 0.05], MayGiat: [-0.24, -0.6], KeGocGiat: [(x) => (x < 1.95 ? 1.5 + (x - 1.6) * 0.6 : x - 0.24), (z) => z],
  CucNongPhoi: [-0.55, 0],
};

/* ---------- dựng hình ---------- */
// tidy: true = đủ món như ảnh nhưng xếp ngay ngắn; false = để lộn xộn y như ảnh chụp
export function createApartment({ materials, tidy = true, coarse = false } = {}) {
  const M = materials ?? makeMaterials();
  const or = (neat, asShot) => (tidy ? neat : asShot);
  const root = new THREE.Group(); root.name = "CanHo";
  const colliders = []; // {x0,x1,z0,z1}
  const R = rng(4242);
  let parts, solids;

  const UR = rng(99);
  let sharp = false; // tường/sàn: cạnh sắc; đồ đạc: vát cạnh nhẹ để bắt sáng
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // uv theo mét, chiếu theo mặt trội của từng tam giác; gỗ chạy thớ theo cạnh dài
  function metricUV(g, u) {
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    g.computeBoundingBox();
    const s = g.boundingBox.getSize(V()), dim = [s.x, s.y, s.z], L = u.up ? 1 : dim.indexOf(Math.max(...dim)), ou = u.wood ? UR() * 3 : 0, ov = u.wood ? UR() * 3 : 0;
    const A = V(), B = V(), C = V();
    for (let i = 0; i < p.count; i += 3) {
      A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C);
      const n = [Math.abs(B.x), Math.abs(B.y), Math.abs(B.z)], k = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2;
      let a = k === 0 ? 2 : 0, b = k === 1 ? 2 : 1;
      if (u.wood && b === L) [a, b] = [b, a];
      for (let j = i; j < i + 3; j++) { uv[j * 2] = p.getComponent(j, a) + ou; uv[j * 2 + 1] = p.getComponent(j, b) + ov; }
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }
  const put = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, order = "XYZ") => {
    const g = geo.index ? geo.toNonIndexed() : geo, u = mat.userData;
    if (!g.attributes.normal) g.computeVertexNormals();
    if ((!u.fit && !u.world) || !g.attributes.uv) metricUV(g, u);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, order)).setPosition(x, y, z));
    if (u.world) metricUV(g, u);
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(g);
  };
  const brick = (w, h, d) => { const m = Math.min(w, h, d); return sharp || m < 0.009 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(0.004, m * 0.3)); };
  // hộp theo mép: x0..x1, y0..y1, z0..z1
  const box = (mat, x0, x1, y0, y1, z0, z1) => put(brick(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const cbox = (mat, w, h, d, x, y, z, rx, ry, rz) => put(brick(w, h, d), mat, x, y, z, rx, ry, rz);
  // khối đệm/vải: bo góc + phồng + nếp nhăn
  function cushion(mat, w, h, d, x, y, z, { r = 0.06, puff = 0.02, amp = 0.008, f = 7, seg = 0.045, rx = 0, ry = 0, rz = 0 } = {}) {
    const n = (l) => Math.min(44, Math.max(4, Math.round(l / seg)));
    let g = new THREE.BoxGeometry(w, h, d, n(w), n(h), n(d)); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g);
    const p = g.attributes.position, q = V(), c = V(), hw = w / 2, hh = h / 2, hd = d / 2, R0 = Math.min(r, hw * 0.98, hh * 0.98, hd * 0.98), o = UR() * 50;
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i); const a = 1 - (q.x / hw) ** 2, b = 1 - (q.y / hh) ** 2, e = 1 - (q.z / hd) ** 2;
      c.set(THREE.MathUtils.clamp(q.x, -hw + R0, hw - R0), THREE.MathUtils.clamp(q.y, -hh + R0, hh - R0), THREE.MathUtils.clamp(q.z, -hd + R0, hd - R0)); q.sub(c).normalize();
      const v = noise3((c.x + q.x * R0) * f + o, (c.y + q.y * R0) * f + 9, (c.z + q.z * R0) * f + o), ridge = 1 - Math.abs(v * 2 - 1);
      p.setXYZ(i, ...c.addScaledVector(q, R0 + puff * (a * b + b * e + a * e) * 0.7 + (ridge - 0.6) * amp).toArray());
    }
    g.computeVertexNormals(); put(g, mat, x, y, z, rx, ry, rz);
  }
  const soft = (mat, w, h, d, x, y, z, r = 0.06, rx, ry, rz) => put(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z, rx, ry, rz);
  // gối: hai mặt phồng, mép hơi lõm; nằm trong mặt XY, dày theo Z
  function pillow(mat, w, h, t, x, y, z, rx = 0, ry = 0, rz = 0, order) {
    const o = UR() * 40;
    for (const s of [1, -1]) {
      const g = new THREE.PlaneGeometry(2, 2, 18, 18), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), k = Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.42); p.setXYZ(i, (u * (1 - 0.07 * (1 - v * v)) * w) / 2, (v * (1 - 0.07 * (1 - u * u)) * h) / 2, s * (k * t) / 2 + s * k * (noise3(u * 3 + o, v * 3, s) - 0.5) * t * 0.22); }
      if (s < 0) g.index.array.reverse(); g.computeVertexNormals(); put(g, mat, x, y, z, rx, ry, rz, order);
    }
  }
  const lathe = (mat, pts, x, y, z, seg = 28, sx = 1, sz = 1) => { const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg); g.scale(sx, 1, sz); put(g, mat, x, y, z); };
  const tube = (mat, pts, r, seg = 24, closed = false) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed), seg, r, 7, closed), mat);
  // lá cong: gốc b, hướng az, góc ngẩng, độ rủ
  function blade(mat, b, az, el, droop, len, w, seg = 6) {
    const g = new THREE.PlaneGeometry(1, 1, 2, seg), p = g.attributes.position, cx = Math.cos(az), cz = Math.sin(az); let r = 0, y = 0; const row = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg, a = el - droop * t; row.push([r, y, Math.sin(Math.pow(t, 0.75) * Math.PI) * w * 0.5 + 0.001]); r += (Math.cos(a) * len) / seg; y += (Math.sin(a) * len) / seg; }
    for (let i = 0; i < p.count; i++) { const t = Math.round((p.getY(i) + 0.5) * seg), s = p.getX(i) * 2, [rr, yy, ww] = row[t]; p.setXYZ(i, Math.max(0.062, b[0] + cx * rr - cz * s * ww), b[1] + yy + Math.abs(s) * ww * 0.3, b[2] + cz * rr + cx * s * ww); }
    g.computeVertexNormals(); put(g, mat); return [b[0] + cx * r, b[1] + y, b[2] + cz * r];
  }
  const cyl = (mat, r0, r1, h, x, y, z, rx, ry, rz, seg = 20) => put(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z, rx, ry, rz);
  const ball = (mat, r, x, y, z, sy = 1, sx = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, ...(!coarse ? [20, 14] : r < 0.03 ? [10, 7] : [14, 10])); g.scale(sx, sy, sz); put(g, mat, x, y, z); };
  const rod = (mat, r, a, b) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r, r, d.length(), 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    A.add(B).multiplyScalar(0.5); put(g, mat, A.x, A.y, A.z);
  };
  const solid = (x0, x1, z0, z1) => solids.push([x0, x1, z0, z1]);

  // Mỗi món là một Group có tên; bên trong gộp lưới theo vật liệu.
  // at = [x, z, xoay] áp cho cả hình lẫn vùng va chạm.
  function item(name, build, at) {
    parts = new Map(); solids = [];
    build();
    const move = MOVE[name];
    if (typeof move?.[0] === "function") {
      const [fx, fz] = move, S = 0.36; // vật nhỏ hơn S mét: dời nguyên khối
      for (const geos of parts.values()) for (const g of geos) {
        g.computeBoundingBox(); const { min, max } = g.boundingBox, q = g.attributes.position, cx = (min.x + max.x) / 2, cz = (min.z + max.z) / 2, dx = fx(cx) - cx, dz = fz(cz) - cz, wx = max.x - min.x > S, wz = max.z - min.z > S;
        for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setX(i, wx ? fx(x) : x + dx); q.setZ(i, wz ? fz(z) : z + dz); }
        g.boundingBox = null;
      }
      solids = solids.map(([a, b, c, d]) => [fx(a), fx(b), fz(c), fz(d)]);
    } else if (move) at = [(at?.[0] ?? 0) + move[0], (at?.[1] ?? 0) + move[1], at?.[2]];
    const g = new THREE.Group(); g.name = name;
    for (const [mat, geos] of parts) {
      const mesh = new THREE.Mesh(mergeVertices(mergeGeometries(geos)), mat);
      mesh.name = `${name}_${mat.name}`;
      mesh.castShadow = !mat.transparent && mat !== M.lamp; mesh.receiveShadow = true;
      g.add(mesh);
    }
    if (at) { g.position.set(at[0], 0, at[1]); g.rotation.y = at[2] || 0; }
    g.updateMatrix();
    for (const [x0, x1, z0, z1] of solids) {
      const b = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 1, z1)).applyMatrix4(g.matrix);
      colliders.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z });
    }
    root.add(g);
    return g;
  }

  /* sàn, trần, tường */
  sharp = true;
  item("San", () => {
    for (const r of ROOMS) if (r.rect) {
      const [x0, z0, x1, z1] = r.rect, g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
      put(g, M[r.floor], (x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.PI / 2);
      box(M.trim, x0 - 0.05, x1 + 0.05, -0.15, -0.005, z0 - 0.05, z1 + 0.05);
    }
  });
  const ceiling = item("Tran", () => {
    for (const r of ROOMS) if (r.rect) { const [x0, z0, x1, z1] = r.rect; box(M.ceiling, x0 - 0.16, x1 + 0.16, H, H + 0.12, z0 - 0.16, z1 + 0.16); }
    box(M.ceiling, 0.05, 3.6, HK, H + 0.01, 4.3, 7.15);
    for (const [a, b, c, d] of [[3.7, 6.5, 0.05, 3.68], [3.7, 3.85, 3.68, 4.05], [4.95, 6.5, 3.68, 4.05], [3.4, 3.7, 1.19, 2.89]]) box(M.ceiling, a, b, HK, H + 0.01, c, d); // phòng ngủ: trần hạ, chừa hốc điều hoà
  });
  item("Tuong", () => {
    for (const [x0, z0, x1, z1, open = []] of WALLS) {
      const alongX = z0 === z1, s = alongX ? x0 : z0, e = alongX ? x1 : z1, c = alongX ? z0 : x0, h = T / 2;
      const seg = (a, b, y0, y1, mat = M.wall, t = h) => (alongX ? box(mat, a, b, y0, y1, c - t, c + t) : box(mat, c - t, c + t, y0, y1, a, b));
      const wet = c > 5 && !alongX ? false : z0 < -0.1 || (alongX && z0 === 5.25);
      const skirt = (a, b) => { if (!wet && b - a > 0.02) seg(a, b, 0, 0.085, M.skirt, h + 0.011); }; // len chân tường
      const hit = (a, b) => (alongX ? solid(a, b, c - h, c + h) : solid(c - h, c + h, a, b));
      let at = s - h;
      for (const [a, b, y0, y1, fm = "trim"] of open) {
        seg(at, a, 0, H + 0.1); hit(at, a); skirt(at + h, a - 0.05);
        seg(a, b, y1, H + 0.1);
        if (y0 > 0) { seg(a, b, 0, y0); hit(a, b); }
        // nẹp khung cửa
        seg(a - 0.05, a, y0, y1 + 0.05, M[fm], h + 0.015); seg(b, b + 0.05, y0, y1 + 0.05, M[fm], h + 0.015);
        seg(a, b, y1, y1 + 0.05, M[fm], h + 0.015);
        at = b;
      }
      seg(at, e + h, 0, H + 0.1); hit(at, e + h); skirt(at + (open.length ? 0.05 : h), e - h);
    }
    // ốp gạch nâu nửa tường hai WC
    const w = 0.012;
    for (const [x0, x1, z0, z1, door] of [[3.7, 4.9, 5.3, 7.15, [4.1, 4.9]], [5.0, 6.5, 4.15, 7.15, [5.15, 5.95]]]) {
      box(M.brownTile, x0, x0 + w, 0, 1.2, z0, z1); box(M.brownTile, x1 - w, x1, 0, 1.2, z0, z1); box(M.brownTile, x0, x1, 0, 1.2, z1 - w, z1);
      box(M.brownTile, x0, door[0], 0, 1.2, z0, z0 + w); box(M.brownTile, door[1], x1, 0, 1.2, z0, z0 + w);
    }
    // hộp kỹ thuật trong WC phòng ngủ, theo bản vẽ
    box(M.wall, 6.2, 6.5, 0, H, 4.15, 5.35); box(M.brownTile, 6.188, 6.2, 0, 1.2, 4.15, 5.362); box(M.brownTile, 6.188, 6.5, 0, 1.2, 5.35, 5.362); solid(6.2, 6.5, 4.15, 5.35);
    // sơn vàng ban công cây
    box(M.balconyWall, 0.05, 0.06, 0, H, LG, -0.05); box(M.balconyWall, 1.44, 1.45, 0, H, LG, -1.8); for (const [a, b, c, d] of [[0, 0.95, -0.95, -0.05], [2.2, H, -0.95, -0.05], [0.95, 2.2, -0.15, -0.05], [2.1, H, -1.8, -0.95]]) box(M.balconyWall, 1.44, 1.45, a, b, c, d);
  });

  sharp = false;

  /* cửa */
  const panel = (w, h, arch) => { // pano nổi, đỉnh vòm như cửa trong video
    const f = new THREE.Shape(); f.moveTo(-w / 2, 0); f.lineTo(w / 2, 0); f.lineTo(w / 2, h - arch); if (arch) { f.bezierCurveTo(w * 0.3, h - arch, w * 0.25, h, 0, h); f.bezierCurveTo(-w * 0.25, h, -w * 0.3, h - arch, -w / 2, h - arch); } else f.lineTo(-w / 2, h); f.closePath();
    return new THREE.ExtrudeGeometry(f, { depth: 0.001, bevelThickness: 0.009, bevelSize: 0.016, bevelSegments: 3, curveSegments: 12 });
  };
  const leaf = (name, hx, hz, w, ang, mat = M.trim, louver) => item(name, () => {
    box(mat, 0, w, 0.01, 2.08, -0.018, 0.018);
    for (const s of [-1, 1]) {
      const q = s < 0 ? Math.PI : 0;
      if (louver) { for (let y = louver[0]; y < louver[1]; y += 0.045) cbox(mat, w - 0.22, 0.04, 0.008, w / 2, y, s * 0.022, 0.6 * s); }
      if (mat === M.trim) { if (!louver) put(panel(w - 0.26, 0.62, 0), mat, w / 2, 0.2, s * 0.017, 0, q); if (!(louver && louver[1] > 1)) put(panel(w - 0.26, 0.94, 0.09), mat, w / 2, 1.0, s * 0.017, 0, q); cyl(M.chrome, 0.026, 0.026, 0.012, w - 0.06, 1.0, s * 0.024, Math.PI / 2); cyl(M.chrome, 0.01, 0.01, 0.04, w - 0.06, 1.0, s * 0.04, Math.PI / 2); ball(M.chrome, 0.026, w - 0.06, 1.0, s * 0.068); }
      else { box(M.steel, w - 0.085, w - 0.04, 0.9, 1.12, s * 0.018 - 0.004, s * 0.018 + 0.004); rod(M.steel, 0.009, [w - 0.062, 1.04, s * 0.02], [w - 0.062, 1.04, s * 0.06]); rod(M.steel, 0.009, [w - 0.062, 1.04, s * 0.06], [w - 0.18, 1.04, s * 0.06]); }
    }
    for (const y of [0.25, 1.05, 1.85]) cyl(M.steel, 0.008, 0.008, 0.09, 0, y, 0.022);
  }, [hx, hz, ang]);
  leaf("CuaChinh", 0, 6.446, 0.892, Math.PI / 2, M.redwood);
  colliders.push({ x0: -0.05, x1: 0.05, z0: 5.5, z1: 6.5 });
  leaf("CuaPhongLamViec", 2.74, -0.05, 0.75, Math.PI / 2 - 0.05);
  leaf("CuaPhongNguChinh", 3.9, 4.05, 0.82, Math.PI / 2 - 0.03);
  leaf("CuaWCChung", 4.85, 5.3, 0.7, -Math.PI / 2 - 0.02, M.trim, [0.2, 0.85]);
  leaf("CuaWCNgu", 5.9, 4.15, 0.7, -Math.PI / 2 + 0.1);
  leaf("CuaGiat", 1.56, -1.74, 0.36, 0.06, M.trim, [0.2, 1.9]);
  leaf("CuaGiatGap", 1.56, -1.69, 0.36, 0.0, M.trim, [0.2, 1.9]);

  const curtain = (mat, along, x0, x1, c, y0, y1) => {
    const w = x1 - x0, n = Math.round(w * 170), g = new THREE.PlaneGeometry(w, y1 - y0, n, 14), p = g.attributes.position, o = UR() * 9;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = 0.5 - p.getY(i) / (y1 - y0), ph = x * 62 + Math.sin(x * 11 + o) * 1.4 + Math.sin(t * 3 + x * 4 + o) * 0.35 * t; p.setZ(i, Math.sin(ph) * (0.022 + 0.026 * t) + Math.sin(x * 17 + o) * 0.012 * t); p.setX(i, x + Math.cos(ph) * 0.007); }
    g.computeVertexNormals(); const m = (x0 + x1) / 2; put(g, mat, along ? m : c, (y0 + y1) / 2, along ? c : m, 0, along ? 0 : Math.PI / 2);
  };
  item("RemPhongKhach", () => { curtain(M.sheer, true, 0.07, 0.5, 0.14, 0.03, 2.5); curtain(M.sheer, true, 1.1, 1.44, 0.14, 0.03, 2.5); rod(M.white, 0.012, [0.05, 2.52, 0.14], [1.47, 2.52, 0.14]); });
  item("RemPhongLamViec", () => { curtain(M.pink, true, WIN[0] - 0.3, WIN[0] + 0.2, NB + 0.17, 0.1, 2.56); curtain(M.pink, true, WIN[1] - 0.36, WIN[1] - 0.03, NB + 0.17, 0.1, 2.56); box(M.wall, ST + 0.05, WIN[1] + 0.06, 2.56, H, NB + 0.05, NB + 0.3); });
  item("RemPhongNgu", () => curtain(M.pink, true, 5.44, 5.72, 0.16, 0.03, 2.6));
  const windowFrame = (x0, x1, y0, y1, z, mull, trans) => {
    const f = 0.03;
    box(M.trim, x0, x1, y0, y0 + 0.05, z - f, z + f); box(M.trim, x0, x1, y1 - 0.05, y1, z - f, z + f);
    for (const x of [x0 + 0.025, x1 - 0.025, ...mull]) box(M.trim, x - 0.025, x + 0.025, y0, y1, z - f, z + f);
    for (const y of trans) box(M.trim, x0, x1, y - 0.025, y + 0.025, z - f, z + f);
    box(M.glass, x0, x1, y0, y1, z - 0.004, z + 0.004);
  };
  item("CuaSo", () => windowFrame(...WIN, 0.7, 2.4, NB, [WIN[0] + 0.42], [1.2, 2.05]));
  item("CuaBanCong", () => {
    windowFrame(0.1, 1.4, 2.1, 2.35, 0, [], []); windowFrame(5.7, 6.45, 2.1, 2.35, 0, [], []);
    for (const [x, z] of [[0.13, -0.5], [5.72, -0.45]]) { box(M.trim, x - 0.02, x + 0.02, 0.02, 0.1, z - 0.42, z + 0.42); box(M.trim, x - 0.02, x + 0.02, 2, 2.08, z - 0.42, z + 0.42); for (const s of [-0.4, 0.4]) box(M.trim, x - 0.02, x + 0.02, 0.02, 2.08, z + s - 0.03, z + s + 0.03); box(M.glass, x - 0.004, x + 0.004, 0.1, 2, z - 0.4, z + 0.4); }
  });
  const railing = (x0, x1, z) => {
    box(M.rail, x0, x1, 1.15, 1.2, z - 0.03, z + 0.03); box(M.rail, x0, x1, 0.95, 0.98, z - 0.015, z + 0.015); box(M.rail, x0, x1, 0.08, 0.11, z - 0.015, z + 0.015);
    for (let x = x0 + 0.06; x < x1; x += 0.11) box(M.rail, x - 0.008, x + 0.008, 0, 1.15, z - 0.008, z + 0.008);
    solid(x0, x1, z - 0.05, z + 0.05);
  };
  item("LanCan", () => { railing(0.05, 1.45, LG); railing(VX + 0.05, VE - 0.05, LG); });

  /* hàm dựng đồ dùng chung */
  const mug = (x, y, z, m = M.ceramic) => { lathe(m, [[0, 0.004], [0.028, 0], [0.036, 0.012], [0.038, 0.09], [0.035, 0.09], [0.033, 0.014], [0, 0.012]], x, y, z, 24); const g = new THREE.TorusGeometry(0.024, 0.005, 8, 16, 3.3); put(g, m, x + 0.036, y + 0.048, z, 0, 0, -1.65); };
  const socket = (x, y, z, ry, sw) => { const g = (w, h, d, dz) => new RoundedBoxGeometry(w, h, d, 2, 0.003).translate(0, 0, dz); put(g(0.078, 0.12, 0.01, 0.005), M.white, x, y, z, 0, ry); if (sw) put(g(0.03, 0.055, 0.008, 0.012), M.ceramic, x, y, z, 0, ry); else for (const k of [-0.025, 0.025]) for (const q of [-0.009, 0.009]) put(g(0.003, 0.012, 0.002, 0.0105).translate(q, k, 0), M.black, x, y, z, 0, ry); };
  const officeChair = (name, x, z, ry, base = M.chrome) => item(name, () => {
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 + 0.3, c = Math.cos(a), s = Math.sin(a); tube(base, [[0, 0.13, 0], [c * 0.16, 0.115, s * 0.16], [c * 0.31, 0.075, s * 0.31]], 0.017, 8); for (const k of [-1, 1]) cyl(M.rubber, 0.028, 0.028, 0.018, c * 0.31 - s * 0.014 * k, 0.03, s * 0.31 + c * 0.014 * k, Math.PI / 2, 0, a + Math.PI / 2, 14); }
    cyl(base, 0.024, 0.03, 0.3, 0, 0.26, 0); soft(M.plastic, 0.22, 0.05, 0.26, 0, 0.42, 0.02, 0.02);
    cushion(M.blackCloth, 0.51, 0.09, 0.49, 0, 0.485, -0.01, { r: 0.045, puff: 0.012, amp: 0.002 });
    const arc = (u) => 0.275 - 0.055 * (1 - u * u), lean = (y) => (y - 0.6) * 0.2;
    const panel = (w, y0, y1, dz) => {
      const g = new THREE.PlaneGeometry(1, 1, 12, 10), p = g.attributes.position, rim = [];
      const at = (u, v) => { const q = Math.pow(Math.abs(v), 4), y = (y0 + y1) / 2 + (v * (y1 - y0)) / 2; return [u * (w / 2) * (1 - 0.14 * q), y, arc(0) - arc(u) + 0.235 + dz + lean(y) - (arc(0) - arc(u)) * 2 + 0.02 * Math.sin((v + 1) * 2)]; };
      for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) * 2, p.getY(i) * 2)); g.computeVertexNormals(); put(g, M.mesh);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283, c = Math.cos(a), s = Math.sin(a), k = Math.max(Math.abs(c), Math.abs(s)) ** 0.75; rim.push(at(c / k, s / k)); } tube(M.plastic, rim, 0.011, 60, true);
    };
    panel(0.47, 0.6, 1.1, 0); panel(0.29, 1.17, 1.33, 0.03);
    tube(M.plastic, [[0, 0.42, 0.1], [0, 0.46, 0.27], [0, 0.75, 0.3], [0, 1.05, 0.36], [0, 1.25, 0.4]], 0.02);
    for (const s of [-0.29, 0.29]) { tube(M.plastic, [[s * 0.6, 0.43, 0.03], [s, 0.46, 0.03], [s, 0.68, 0.03]], 0.016, 12); cushion(M.plastic, 0.085, 0.035, 0.26, s, 0.7, -0.01, { r: 0.017, puff: 0.004, amp: 0 }); }
    solid(-0.22, 0.22, -0.2, 0.22);
  }, [x, z, ry]);
  const woodChair = (name, x, z, ry, extra) => item(name, () => {
    for (const a of [-0.19, 0.19]) { tube(M.yellowwood, [[a * 1.05, 0, -0.2], [a, 0.43, -0.17]], 0.016, 4); tube(M.yellowwood, [[a * 1.05, 0, 0.23], [a, 0.43, 0.2], [a * 0.92, 0.82, 0.25]], 0.016, 12); box(M.yellowwood, a - 0.01, a + 0.01, 0.36, 0.41, -0.17, 0.2); }
    for (const q of [-0.17, 0.19]) box(M.yellowwood, -0.18, 0.18, 0.36, 0.41, q - 0.01, q + 0.01);
    cushion(M.khaki, 0.44, 0.055, 0.42, 0, 0.44, 0, { r: 0.026, puff: 0.012, amp: 0.001 });
    const g = new THREE.BoxGeometry(0.44, 0.17, 0.02, 14, 6, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.22; p.setZ(i, p.getZ(i) + u * u * -0.045); p.setY(i, p.getY(i) * (1 - 0.35 * u ** 4)); } g.computeVertexNormals(); put(g, M.yellowwood, 0, 0.77, 0.262, 0.12);
    extra?.(); solid(-0.2, 0.2, -0.2, 0.2);
  }, [x, z, ry]);
  const monitor = (x, y, z, w = 0.62) => { box(M.screen, x - w / 2, x + w / 2, y + 0.12, y + 0.12 + w * 0.58, z - 0.015, z + 0.015); box(M.black, x - 0.02, x + 0.02, y, y + 0.2, z - 0.05, z - 0.02); box(M.black, x - 0.12, x + 0.12, y, y + 0.012, z - 0.12, z + 0.06); };
  const acUnit = (x, y, z, w = 0.85) => {
    const sh = new THREE.Shape(); sh.moveTo(-0.1, -0.13); sh.lineTo(-0.1, 0.14); sh.lineTo(0.07, 0.14); sh.quadraticCurveTo(0.105, 0.13, 0.105, 0.05); sh.quadraticCurveTo(0.105, -0.07, 0.03, -0.14); sh.lineTo(-0.1, -0.14);
    const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -w / 2); g.rotateY(-Math.PI / 2); put(g, M.white, x, y, z);
    cbox(M.plastic, w * 0.86, 0.045, 0.008, x, y - 0.105, z + 0.068, 0.95); cbox(M.white, w * 0.84, 0.05, 0.006, x, y - 0.12, z + 0.085, 0.5); box(M.skirt, x - w / 2, x + w / 2, y - 0.045, y - 0.043, z + 0.09, z + 0.1);
  };
  const outdoorAC = (x, y, z) => { box(M.white, x - 0.4, x + 0.4, y, y + 0.55, z - 0.15, z + 0.15); cyl(M.black, 0.225, 0.225, 0.01, x - 0.1, y + 0.28, z + 0.15, Math.PI / 2, 0, 0, 36); for (const r of [0.225, 0.17, 0.115, 0.06]) put(new THREE.TorusGeometry(r, 0.005, 6, 36), M.white, x - 0.1, y + 0.28, z + 0.162); for (let i = 0; i < 6; i++) cbox(M.white, 0.45, 0.006, 0.006, x - 0.1, y + 0.28, z + 0.163, 0, 0, (i * Math.PI) / 6); for (const k of [-0.3, 0.3]) box(M.rail, x + k - 0.02, x + k + 0.02, y - 0.04, y, z - 0.25, z + 0.2); };
  const bowlFan = (mat, x, y, z, r, ry = 0, wire = mat, wing = M.grey) => { // lồng quạt: vòng + nan toả + cánh
    const M4 = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), add = (g, m = mat) => { g.applyMatrix4(M4); put(g, m); };
    for (const q of [1, 0.7, 0.4]) for (const s of q === 1 ? [0] : [-1, 1]) { const g = new THREE.TorusGeometry(r * q, q === 1 ? 0.007 : 0.0025, 6, 36); g.translate(0, 0, s * r * 0.28 * (1 - q * q)); add(g, q === 1 ? mat : wire); }
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.283; for (const s of [-1, 1]) { const c = new THREE.QuadraticBezierCurve3(V(Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16, s * r * 0.3), V(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75, s * r * 0.3), V(Math.cos(a) * r, Math.sin(a) * r, 0)); add(new THREE.TubeGeometry(c, 4, 0.0016, 3), wire); } }
    for (let i = 0; i < 3; i++) { const g = new THREE.CircleGeometry(r * 0.38, 14); g.scale(1, 0.62, 1); g.rotateX(0.45); g.translate(r * 0.48, 0, 0); g.rotateZ((i * Math.PI * 2) / 3); const b = g.clone(); b.index.array.reverse(); b.computeVertexNormals(); add(g, wing); add(b, wing); }
    const h = new THREE.CylinderGeometry(r * 0.2, r * 0.24, r * 0.6, 18); h.rotateX(Math.PI / 2); add(h);
  };
  const plant = (x, y, z, r, n, mat, up = 0.8, wide = 0.3) => { for (let i = 0; i < n; i++) blade(mat, [x + (R() - 0.5) * 0.03, y, z + (R() - 0.5) * 0.03], R() * 6.283, 0.5 + up * (0.4 + R() * 0.6), 0.6 + R() * 1.1, r * (0.7 + R() * 0.6), r * wide * (0.7 + R() * 0.5)); };
  const broad = (x, y, z, n, h, len) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, s = 0.05 + R() * 0.16, hh = h * (0.6 + R() * 0.5), t = [x + Math.cos(a) * s, y + hh, z + Math.sin(a) * s]; tube(M.leafLight, [[x, y, z], [x + Math.cos(a) * s * 0.35, y + hh * 0.6, z + Math.sin(a) * s * 0.35], t], 0.006, 6); blade(M.leaf, t, a, 0.9 - R() * 0.4, 1.3, len * (0.8 + R() * 0.4), len * 0.42, 8); } };
  const fern = (x, y, z, n, len, mat = M.leafLight) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R(), el = 0.8 + R() * 0.6, l = len * (0.7 + R() * 0.5); let r = 0, yy = y; for (let k = 1; k < 11; k++) { const t = k / 10, e = el - 1.7 * t; r += (Math.cos(e) * l) / 10; yy += (Math.sin(e) * l) / 10; const b = [x + Math.cos(a) * r, yy, z + Math.sin(a) * r], q = l * 0.3 * Math.sin(Math.pow(1 - t, 0.7) * 2.4) + 0.012; for (const s of [-1, 1]) blade(mat, b, a + s * 1.15, 0.25, 0.7, q, q * 0.34, 2); } } };
  const pot = (mat, x, y, z, r, h) => { lathe(mat, [[0, 0], [r * 0.72, 0], [r * 0.78, 0.01], [r, h * 0.96], [r * 1.05, h * 0.97], [r * 1.05, h], [r * 0.93, h], [r * 0.9, h * 0.9], [0, h * 0.9]], x, y, z); cyl(M.soil, r * 0.9, r * 0.9, 0.012, x, y + h * 0.91, z); };
  const twigs = (x, y, z, n, h, spread, tip) => {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, s = spread * (0.3 + R() * 0.7), hh = h * (0.75 + R() * 0.3), e = [Math.max(0.08, x + Math.cos(a) * s), y + hh, z + Math.sin(a) * s];
      rod(M.twig, 0.004, [x, y, z], e);
      for (let k = 4; k < 13; k++) { const t = k / 12; put(new THREE.IcosahedronGeometry(0.0105, 1).scale(1, 1.5, 1), tip, x + (e[0] - x) * t, y + hh * t, z + (e[2] - z) * t); }
    }
  };
  const row = (x0, x1, y, z, hmin, hmax, axis = "x", d = 0.13) => { // sách, hộp đủ cỡ
    const cols = [M.white, M.navy, M.paper, M.red, M.kraft, M.black, M.pinkBox, M.blue];
    const all = [];
    for (let a = x0; a < x1; ) { const w = 0.016 + R() * 0.03, h = hmin + R() * (hmax - hmin), m = cols[Math.floor(R() * 8)], t = R() > 0.88 ? 0.12 : 0; all.push({ a, w, h, m, t, dd: d * (0.8 + R() * 0.25) }); a += w + t * 0.2 + 0.002; }
    if (tidy) { all.sort((p, q) => q.h - p.h); let a = x0; for (const o of all) { o.a = a; o.t = 0; o.dd = d; a += o.w + 0.002; } }
    for (const { a, w, h, m, t, dd } of all) {
      const c = a + w / 2, X = axis === "x";
      cbox(m, X ? w * 0.96 : dd, h, X ? dd : w * 0.96, X ? c : z, y + h / 2, X ? z : c, X ? 0 : t, 0, X ? t : 0); const e = w * 0.72; cbox(M.paper, X ? e : dd * 0.96, 0.004, X ? dd * 0.96 : e, X ? c : z, y + h + 0.0005, X ? z : c);
    }
  };

  const bottles = (a0, a1, y, c, hmin, hmax, axis = "z") => { // chai lọ tiện tròn, có nắp và nhãn
    const cols = [M.white, M.bottle, M.bottleGreen, M.pinkBox, M.white, M.black, M.bottle, M.kraft];
    const all = [];
    for (let a = a0; a < a1; ) { const r = 0.018 + R() * 0.02, h = hmin + R() * (hmax - hmin), k = Math.floor(R() * 8), n = 0.35 + R() * 0.3; all.push({ p: a + r, r, h, k, n }); a += r * 2 + 0.006 + R() * 0.03; }
    if (tidy) { all.sort((p, q) => q.h - p.h); const sum = all.reduce((t, o) => t + o.r * 2, 0), gap = Math.max(0.004, (a1 - a0 - sum) / all.length); let a = a0; for (const o of all) { o.p = a + o.r; a += o.r * 2 + gap; } }
    for (const { p, r, h, k, n } of all) {
      const x = axis === "x" ? p : c, z = axis === "x" ? c : p;
      lathe(cols[k], [[0, 0], [r * 0.92, 0], [r, 0.006], [r, h * 0.62], [r * 0.85, h * 0.7], [r * n, h * 0.78], [r * n, h * 0.86], [0, h * 0.86]], x, y, z, 18); cyl(k % 3 ? M.black : M.yellow, r * n * 1.15, r * n * 1.15, h * 0.12, x, y + h * 0.92, z, 0, 0, 0, 14);
      if (k !== 5) cyl(M.paper, r * 1.015, r * 1.015, h * 0.28, x, y + h * 0.34, z, 0, 0, 0, 18);
    }
  };

  // nhãn chữ in trên hộp, túi
  const sign = (text, bg, fg, w, h, x, y, z, ry = Math.PI, font = "bold") => {
    const c = document.createElement("canvas"); c.width = 512; c.height = Math.round((512 * h) / w); const g = c.getContext("2d");
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle"; let q = c.height * 0.7; g.font = `${font} ${q}px Georgia, serif`; q *= Math.min(1, 460 / g.measureText(text).width); g.font = `${font} ${q}px Georgia, serif`; g.fillText(text, 256, c.height / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.mimeType = "image/jpeg";
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); m.name = "nhan_" + text.replace(/\W+/g, "_"); m.userData = { fit: true }; put(new THREE.PlaneGeometry(w, h), m, x, y, z, 0, ry);
  };

  /* ===== PHÒNG KHÁCH ===== */
  item("Sofa", () => {
    box(M.darkwood, 0.12, 0.9, 0.19, 0.24, 1.7, 3.8); cushion(M.navy, 0.86, 0.17, 2.12, 0.5, 0.3, 2.75, { r: 0.05, puff: 0.004, amp: 0.002 });
    cushion(M.navy, 0.2, 0.6, 2.18, 0.17, 0.55, 2.75, { r: 0.085, puff: 0.012, amp: 0.004 });
    for (const z of [1.73, 3.77]) cushion(M.navy, 0.86, 0.44, 0.19, 0.5, 0.43, z, { r: 0.075, puff: 0.012, amp: 0.004 });
    for (const z of [2.285, 3.215]) { cushion(M.navy, 0.68, 0.16, 0.915, 0.59, 0.45, z, { r: 0.055, puff: 0.03, amp: 0.012, f: 5 }); cushion(M.navy, 0.2, 0.44, 0.9, 0.34, 0.7, z, { r: 0.085, puff: 0.03, amp: 0.014, f: 6, rz: 0.2 }); for (const k of [-0.22, 0.22]) ball(M.navyDark, 0.014, 0.462, 0.735, z + k); }
    if (tidy) { pillow(M.navyDark, 0.46, 0.46, 0.19, 0.58, 0.75, 2.05, 0, Math.PI / 2, 0.22); pillow(M.khaki, 0.44, 0.44, 0.17, 0.58, 0.74, 3.45, 0, Math.PI / 2, 0.22); }
    else { pillow(M.navyDark, 0.46, 0.46, 0.2, 0.6, 0.74, 2.02, 0, Math.PI / 2 - 0.35, 0.1); pillow(M.khaki, 0.44, 0.44, 0.17, 0.16, 1.06, 1.98, 0.1, Math.PI / 2, 0.08); }
    for (const x of [0.16, 0.84]) for (const z of [1.75, 3.75]) cyl(M.ash, 0.026, 0.016, 0.2, x, 0.1, z);
    solid(0.05, 0.95, 1.65, 3.85);
  }, [0, -0.15]);
  item("GheThuGian", () => {
    for (let i = 0; i < 3; i++) cushion(M.grey, 0.2, 0.1, 0.56, -0.19 + i * 0.19, 0.38 + i * 0.022, 0, { r: 0.045, puff: 0.016, amp: 0.006, rz: 0.12 });
    for (let i = 0; i < 4; i++) cushion(M.grey, 0.1, 0.2, 0.56, -0.31 - i * 0.075, 0.5 + i * 0.165, 0, { r: 0.045, puff: 0.016, amp: 0.006, rz: 0.42 });
    for (const s of [-0.33, 0.33]) { tube(M.ash, [[-0.42, 0.01, s], [0, 0.3, s], [0.32, 0.5, s]], 0.018, 10); tube(M.ash, [[0.4, 0.01, s], [0, 0.26, s], [-0.32, 0.5, s]], 0.018, 10); tube(M.ash, [[-0.28, 0.42, s * 0.92], [-0.64, 1.13, s * 0.92]], 0.016, 4); soft(M.ash, 0.62, 0.025, 0.07, 0.02, 0.53, s, 0.012); }
    pillow(M.leafCloth, 0.44, 0.44, 0.12, 0.06, 0.49, 0, -Math.PI / 2, 0, 0.1);
  }, or([0.8, 0.56, 0], [0.6, 1.0, -0.35])); // sát cửa ban công, lưng vào tường, nhìn sang tivi
  item("GacAoGo", () => tube(M.walnut, or([[0.1, 0, 1.2], [0.1, 0.7, 1.2], [0.09, 1.35, 1.2]], [[0.2, 0, 0.42], [0.2, 0.7, 0.4], [0.19, 1.35, 0.36]]), 0.013, 8));
  item("ThamTrai", () => { put(new THREE.PlaneGeometry(1.6, 2.3), M.rug, 1.85, 0.013, 2.75, -Math.PI / 2); box(M.grey, 1.05, 2.65, 0.001, 0.012, 1.6, 3.9); });
  item("GoiTrenSan", () => (tidy ? pillow(M.linen, 0.44, 0.44, 0.17, 0.58, 0.74, 2.9, 0, Math.PI / 2, 0.22) : pillow(M.linen, 0.48, 0.48, 0.17, 2.32, 0.09, 3.38, -Math.PI / 2, 0, 0.45)));
  item("Don", () => { cushion(M.navy, 0.5, 0.25, 0.42, 1.33, 0.34, 0.62, { r: 0.035, puff: 0.012, amp: 0.003 }); for (const x of [1.24, 1.42]) for (const z of [0.55, 0.69]) ball(M.navyDark, 0.013, x, 0.478, z); for (const x of [1.13, 1.53]) for (const z of [0.47, 0.77]) cyl(M.ash, 0.024, 0.016, 0.22, x, 0.11, z); solid(1.1, 1.56, 0.42, 0.82); }, or([-0.7, 0.58], undefined)); // nép giữa ghế xám và sofa, chừa lối ra ban công
  item("BanLamViecKhach", () => {
    box(M.walnut, 1.6, 2.8, 0.72, 0.75, 0.06, 0.66); box(M.navyDark, 1.85, 2.6, 0.75, 0.753, 0.3, 0.62);
    for (const x of [1.7, 2.72]) for (const z of [0.15, 0.58]) rod(M.black, 0.02, [x + (x < 2 ? -0.03 : 0.03), 0, z], [x, 0.72, z]);
    monitor(2.17, 0.75, 0.24, 0.66); soft(M.steel, 0.32, 0.014, 0.22, 2.21, 0.762, 0.49, 0.006); box(M.black, 2.08, 2.34, 0.768, 0.7705, 0.41, 0.52); cbox(M.steel, 0.32, 0.21, 0.006, 2.21, 0.872, 0.352, -0.22); put(new THREE.PlaneGeometry(0.3, 0.19), M.laptop, 2.21, 0.873, 0.3565, -0.22); tube(M.rubber, [[1.95, 0.76, 0.2], [1.82, 0.77, 0.26], [1.76, 0.77, 0.16], [1.7, 0.5, 0.08], [1.75, 0.2, 0.09]], 0.004); tube(M.white, or([[2.42, 0.757, 0.12], [2.55, 0.757, 0.12], [2.7, 0.757, 0.12], [2.76, 0.757, 0.12]], [[2.5, 0.757, 0.5], [2.6, 0.757, 0.55], [2.72, 0.757, 0.5], [2.7, 0.757, 0.4]]), 0.003);
    cbox(M.steel, 0.32, 0.018, 0.22, 1.82, 0.77, 0.42, 0, or(0, 0.25)); cyl(M.black, 0.06, 0.07, 0.02, 2.63, 0.76, 0.35); rod(M.black, 0.012, [2.63, 0.76, 0.33], [2.63, 0.95, 0.33]); bowlFan(M.black, 2.63, 0.98, 0.37, 0.1);
    solid(1.6, 2.82, 0.05, 0.6);
  });
  officeChair("GheXoayPhongKhach", ...or([2.2, 0.88, 0], [2.35, 1.05, 0.5]));
  item("DieuHoaKhach", () => acUnit(2.0, 2.33, 0.15));
  item("DongHo", () => { lathe(M.walnut, [[0, 0], [0.155, 0], [0.16, 0.02], [0.15, 0.04], [0.135, 0.036], [0.13, 0.02], [0, 0.02]], 0, 0, 0, 48); put(new THREE.CircleGeometry(0.132, 48), M.clock, 0, 0.022, 0, -Math.PI / 2); cbox(M.cream, 0.012, 0.004, 0.075, 0.018, 0.027, 0.032, 0, 0.5); cbox(M.cream, 0.007, 0.004, 0.11, -0.05, 0.03, -0.01, 0, 1.4); }).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(2.2, 1.93, 0.05));
  item("GuongDung", () => { cbox(M.oak, 0.03, 1.6, 0.5, 3.8, 0.8, 0.42, 0, 0, -0.07); cbox(M.mirror, 0.03, 1.52, 0.43, 3.795, 0.8, 0.42, 0, 0, -0.07); });
  item("VachTV", () => { // theo ảnh IMG_9208: vách dày 30 cm, mặt vách phẳng với khung gỗ bên phải (at dời cả cụm 20 cm)
    const W = 3.8, Y = 1.9, face = -Math.PI / 2;
    box(M.wall, W, W + 0.1, 0, H, 0.8, 2.8); for (const z of [0.8, 2.75]) box(M.wall, W + 0.1, 4.1, 0, H, z, z + 0.05); // sau vách là hốc kệ âm tường của phòng ngủ
    box(M.white, 3.55, W + 0.01, 1.85, Y, 0.8, 2.8); soft(M.white, 0.55, 0.05, 1.42, 3.825, 1.875, 3.45, 0.024); // kệ dài chạy xuyên khung gỗ, đầu bo tròn
    box(M.rail, 3.755, W, 1.03, 1.77, 1.37, 2.67); box(M.screen, 3.752, 3.757, 1.05, 1.762, 1.378, 2.662); sign("LG", "#3a3b3d", "#d8dadc", 0.05, 0.014, 3.7535, 1.04, 2.1, face);
    box(M.white, 3.42, W, 0.3, 0.57, 0.9, 2.75); box(M.oak, 3.4, W, 0.57, 0.6, 0.88, 2.77); box(M.oak, 3.4, W, 0.28, 0.6, 2.75, 2.78);
    for (const z of [1.52, 2.14]) box(M.black, 3.417, 3.421, 0.31, 0.56, z - 0.003, z + 0.003);
    solid(3.4, 4.1, 0.8, 2.8);
    box(M.white, 3.775, W, 2.44, 2.48, 1.3, 2.45); cyl(M.ceramic, 0.014, 0.014, 1.1, 3.765, 2.46, 1.87, Math.PI / 2); // đèn tuýp
    const bow = (x, y, z, k = 1) => { for (const q of [-1, 1]) ball(M.bow, 0.02 * k, x, y + 0.004, z + q * 0.021 * k, 0.75, 0.45, 1.1); ball(M.bow, 0.009 * k, x - 0.004, y, z); for (const q of [-1, 1]) cbox(M.bow, 0.003, 0.04 * k, 0.011 * k, x, y - 0.024 * k, z + q * 0.012 * k, q * 0.35); };
    { // cây thông phủ tuyết, nơ đỏ đô, bi vàng bạc
      const x = 3.665, z = 1.55; box(M.yellowwood, x - 0.05, x + 0.05, Y, Y + 0.05, z - 0.06, z + 0.06); rod(M.twig, 0.007, [x, Y + 0.04, z], [x, Y + 0.6, z]);
      for (let k = 0; k < 18; k++) for (let i = 0; i < 17; i++) { const t = k / 18, a = (i / 17) * 6.283 + k * 0.9, l = 0.165 * (1 - t * 0.86) * (0.75 + R() * 0.4); blade(i % 5 ? M.fir : M.leafCloth, [x, Y + 0.09 + k * 0.029, z], a, 0.15 + R() * 0.4, 0.7, Math.cos(a) > 0 ? Math.min(l, 0.13) : l, 0.017, 3); }
      for (const [y, dz, q] of [[0.57, 0, 1.2], [0.4, 0.05, 1], [0.38, -0.045, 0.9], [0.27, -0.1, 1.1], [0.29, 0.085, 1], [0.18, 0.02, 1.2], [0.1, 0.13, 1]]) bow(x - Math.max(0.03, 0.125 * (1 - y / 0.62)), Y + y, z + dz * 0.6, q * 0.8);
      for (const [y, dz, m] of [[0.48, -0.02, "gold"], [0.44, 0.055, "chrome"], [0.33, -0.07, "chrome"], [0.21, 0.09, "gold"], [0.15, -0.1, "gold"], [0.08, 0.1, "chrome"], [0.42, -0.06, "gold"]]) ball(M[m], 0.017, x - Math.max(0.035, 0.13 * (1 - y / 0.62)), Y + y, z + dz * 0.6);
    }
    const statue = (z, man) => { // tượng thạch cao: áo choàng, đầu, tay
      const x = 3.69; lathe(M.ivory, [[0, 0], [0.045, 0], [0.047, 0.012], [0.036, 0.03], [0.04, 0.09], [0.037, 0.15], [0.043, 0.19], [0.036, 0.225], [0.016, 0.24], [0, 0.242]], x, Y, z, 26, 0.8, 1);
      ball(M.skin, 0.019, x - 0.004, Y + 0.262, z, 1.2, 0.95, 0.9); ball(man ? M.walnut : M.ivory, 0.023, x + 0.007, Y + (man ? 0.27 : 0.264), z, 1.15, 0.9, 1); if (man) ball(M.walnut, 0.012, x - 0.016, Y + 0.247, z, 1, 0.7, 1); else lathe(M.ivory, [[0.045, 0], [0.036, 0.06], [0.022, 0.1]], x + 0.008, Y + 0.17, z, 20, 0.7, 1);
      for (const q of [-1, 1]) { const e = man ? [x - 0.035, Y + 0.175, z + q * 0.012] : [x - 0.035, Y + 0.12, z + q * 0.062]; tube(M.ivory, [[x, Y + 0.215, z + q * 0.035], [x - 0.014, Y + 0.165, z + q * 0.05], e], 0.0115, 12); ball(M.skin, 0.0085, ...e); }
      for (let i = 0; i < 5; i++) tube(M.ivory, [[x - 0.03, Y + 0.17, z - 0.024 + i * 0.012], [x - 0.034, Y + 0.09, z - 0.026 + i * 0.013], [x - 0.035, Y + 0.012, z - 0.028 + i * 0.014]], 0.003, 10);
      if (man) { tube(M.leafLight, [[x - 0.037, Y + 0.13, z + 0.03], [x - 0.037, Y + 0.24, z + 0.05]], 0.002, 6); for (let i = 0; i < 4; i++) ball(M.white, 0.008, x - 0.037, Y + 0.21 + i * 0.012, z + 0.042 + (i % 2) * 0.014); }
    };
    statue(1.76, false); statue(2.12, true);
    { // thánh giá gỗ
      const z = 1.93, y = Y + 0.04, x = 3.772; box(M.white, 3.7, W, Y, Y + 0.04, z - 0.06, z + 0.03); box(M.redwood, x - 0.01, x + 0.01, y, y + 0.44, z - 0.015, z + 0.015); box(M.redwood, x - 0.01, x + 0.01, y + 0.335, y + 0.365, z - 0.125, z + 0.125); box(M.yellowwood, x - 0.016, x - 0.01, y + 0.39, y + 0.41, z - 0.024, z + 0.024);
      const c = x - 0.024; for (const q of [-1, 1]) { tube(M.oak, [[c, y + 0.31, z + q * 0.018], [c, y + 0.325, z + q * 0.06], [c, y + 0.352, z + q * 0.108]], 0.0062, 12); tube(M.oak, [[c, y + 0.225, z + q * 0.01], [c - 0.012, y + 0.165, z + q * 0.012], [c, y + 0.1, z + q * 0.004]], 0.0085, 12); } ball(M.oak, 0.02, c, y + 0.285, z, 1.7, 0.75, 1.05); ball(M.linen, 0.019, c, y + 0.232, z, 0.9, 0.85, 1.1); ball(M.oak, 0.0145, c - 0.006, y + 0.34, z + 0.004, 1.25, 0.95, 0.95); ball(M.walnut, 0.015, c + 0.002, y + 0.347, z + 0.004, 1.1, 0.9, 1);
    }
    lathe(M.ivory, [[0, 0], [0.036, 0], [0.04, 0.01], [0.04, 0.07], [0.034, 0.08], [0.014, 0.09], [0, 0.092]], 3.655, Y, 2.0, 28); cyl(M.gold, 0.042, 0.042, 0.007, 3.655, Y + 0.012, 2.0); // chân nến
    box(M.leafLight, 3.62, 3.75, Y, Y + 0.018, 2.2, 2.42); box(M.paper, 3.619, 3.62, Y + 0.004, Y + 0.014, 2.2, 2.42);
    { // bình gốm vẽ hoạ tiết sẫm, hoa cẩm chướng hồng tím
      const x = 3.655, z = 2.42, y = Y + 0.018; lathe(M.linen, [[0, 0], [0.042, 0], [0.047, 0.01], [0.063, 0.08], [0.064, 0.11], [0.05, 0.155], [0.043, 0.165], [0.046, 0.175], [0.04, 0.175], [0.037, 0.16], [0, 0.15]], x, y, z, 40);
      for (const [h, q] of [[0.012, 0.0482], [0.15, 0.0525]]) cyl(M.black, q, q, 0.006, x, y + h, z, 0, 0, 0, 40); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; ball(M.black, 0.016, x + Math.cos(a) * 0.059, y + 0.075 + (i % 3) * 0.018, z + Math.sin(a) * 0.059, 1.3, 0.5, 0.5); }
      for (let i = 0; i < 30; i++) { const a = R() * 6.283, q = 0.05 + R() * 0.17, h = 0.36 - q * 0.75 + R() * 0.09, e = [Math.min(3.785, x + Math.cos(a) * q * 0.75), y + 0.13 + h, z + Math.sin(a) * q]; tube(M.leafLight, [[x, y + 0.13, z], [x + (e[0] - x) * 0.4, y + 0.13 + h * 0.65, z + (e[2] - z) * 0.4], e], 0.0022, 6); const m = [M.pinkBox, M.violet, M.bow, M.violet, M.pinkBox, M.cream][i % 6]; for (let k = 0; k < 4; k++) ball(m, 0.012, e[0] + (R() - 0.5) * 0.012, e[1] + (R() - 0.5) * 0.01, e[2] + (R() - 0.5) * 0.016, 0.75, 1, 1); }
      for (let i = 0; i < 16; i++) blade(M.leaf, [x, y + 0.16, z], i * 0.9, 1.25 - (i % 3) * 0.3, 1.0, 0.15 + R() * 0.07, 0.009, 4);
    }
    // bảng ghim bằng bần dựng trên tủ, dưới tivi
    box(M.yellowwood, 3.768, 3.79, 0.6, 1.02, 0.86, 1.53); box(M.kraft, 3.765, 3.768, 0.615, 1.005, 0.875, 1.515); tube(M.twig, [[3.762, 0.98, 1.0], [3.76, 0.94, 1.25], [3.762, 0.965, 1.5]], 0.0018, 16);
    sign("thank you", "#f4f1ea", "#26282c", 0.13, 0.1, 3.7625, 0.9, 1.28, face); box(M.paper, 3.761, 3.764, 0.74, 0.84, 1.21, 1.35); for (let i = 0; i < 5; i++) ball(M.leafLight, 0.018, 3.7625, 0.748, 1.225 + i * 0.027, 0.6, 0.06, 1); cbox(M.paper, 0.003, 0.085, 0.1, 3.7625, 0.88, 1.13, 0.2); cbox(M.navyDark, 0.003, 0.06, 0.08, 3.7605, 0.885, 1.13, 0.2); box(M.paper, 3.761, 3.764, 0.78, 0.98, 1.38, 1.49); sign("CHÚC", "#f3f1ec", "#4d9ca8", 0.09, 0.04, 3.7605, 0.95, 1.435, face);
    box(M.red, 3.755, 3.763, 0.81, 0.87, 1.03, 1.06); put(new THREE.TorusGeometry(0.013, 0.0015, 6, 20), M.steel, 3.758, 0.885, 1.045, 0, Math.PI / 2); for (const [y, z, m] of [[0.91, 1.045, M.yellow], [0.945, 1.28, M.red], [0.93, 1.16, M.blue], [0.835, 1.215, M.leafLight], [0.97, 1.44, M.leafLight]]) ball(m, 0.006, 3.756, y, z);
    { const x = 3.73, z = 1.44; rod(M.white, 0.0025, [x, 1.0, z], [x, 0.88, z]); ball(M.pinkFur, 0.032, x, 0.85, z, 1, 0.9, 1); for (const q of [-1, 1]) { ball(M.pinkFur, 0.012, x, 0.9, z + q * 0.015, 2.4, 0.7, 1); ball(M.black, 0.005, x - 0.029, 0.853, z + q * 0.012); } lathe(M.yellowwood, [[0.02, 0], [0.035, 0.02], [0.03, 0.05], [0.02, 0.058]], x, 0.765, z, 14); ball(M.white, 0.036, x, 0.752, z, 0.6, 1, 1.1); } // thỏ bông móc khoá
    // đồ trên mặt tủ
    put(new THREE.TorusGeometry(0.035, 0.016, 10, 30), M.blackCloth, 3.62, 0.617, 1.16, Math.PI / 2); put(new THREE.TorusGeometry(0.035, 0.016, 10, 30), M.blackCloth, 3.62, 0.64, 1.16, Math.PI / 2); box(M.steel, 3.575, 3.58, 0.61, 0.645, 1.14, 1.18);
    soft(M.black, 0.12, 0.05, 0.13, 3.66, 0.625, 1.76, 0.008); soft(M.black, 0.1, 0.07, 0.11, 3.66, 0.69, 1.76, 0.012);
    for (const q of [-1, 1]) cbox(M.paper, 0.003, 0.13, 0.2, 3.63 + q * 0.027, 0.66, 1.97, 0, 0, q * 0.4); box(M.red, 3.585, 3.588, 0.655, 0.66, 1.9, 2.04); for (let i = 0; i < 10; i++) put(new THREE.TorusGeometry(0.006, 0.001, 5, 12), M.black, 3.63, 0.722, 1.89 + i * 0.018);
    box(M.white, 3.66, 3.76, 0.6, 0.93, 2.2, 2.48); for (const k of [3.665, 3.755]) tube(M.white, [[k, 0.93, 2.28], [k - 0.004, 0.875, 2.3], [k - 0.006, 0.86, 2.34], [k - 0.004, 0.875, 2.38], [k, 0.93, 2.4]], 0.004, 18); put(new THREE.TorusGeometry(0.019, 0.004, 8, 28), M.blue, 3.658, 0.76, 2.34, 0, Math.PI / 2); ball(M.blue, 0.008, 3.658, 0.76, 2.34, 1, 0.3, 1);
    put(new THREE.TorusGeometry(0.085, 0.036, 12, 26, 5), M.blackCloth, 3.53, 0.638, 2.36, Math.PI / 2, 0, 0.6); cyl(M.black, 0.03, 0.036, 0.17, 3.62, 0.637, 2.62, Math.PI / 2, 0, or(0, 0.4)); cyl(M.violet, 0.037, 0.037, 0.012, 3.62, 0.637, 2.7, Math.PI / 2); rod(M.black, 0.016, [3.62, 0.632, 2.6], [3.51, 0.62, 2.6]);
    tube(M.rubber, [[3.79, 1.04, 1.6], [3.785, 0.92, 1.57], [3.78, 0.8, 1.66], [3.75, 0.7, 1.72], [3.7, 0.63, 1.76]], 0.004, 24); tube(M.rubber, [[3.79, 1.04, 2.33], [3.788, 0.98, 2.34], [3.785, 0.9, 2.35], [3.785, 0.62, 2.36]], 0.004, 20);
    lathe(M.white, [[0, 0], [0.17, 0], [0.175, 0.02], [0.17, 0.08], [0, 0.085]], or(3.62, 3.58), 0.004, or(1.83, 1.35), 40); // robot hút bụi
  }, [-0.2, 0]);
  item("KeKhungGo", () => { // khung gỗ âm, mặt trước phẳng với vách tivi; chỉ kệ và ngăn kéo nhô ra
    const P = 3.6, Y = 1.9, T1 = 1.23;
    for (const z of [2.8, 4.0]) box(M.oak, P, 3.9, 0, 2.5, z, z + 0.05); box(M.oak, P, 3.9, 2.45, 2.5, 2.8, 4.05);
    box(M.oak, 3.49, 3.9, 1.03, 1.2, 2.85, 4.0); box(M.white, 3.475, 3.49, 1.025, 1.2, 2.86, 4.04); box(M.oak, 3.47, 3.9, 1.2, T1, 2.85, 4.0);
    // tầng trên: bình xanh đen, hộp, cuộn dây, nến, lọ nơ đỏ
    box(M.white, 3.66, 3.78, Y, Y + 0.035, 2.98, 3.12); cbox(M.black, 0.1, 0.008, 0.13, 3.72, Y + 0.05, 3.05, 0.16);
    lathe(M.navyGlaze, [[0, 0], [0.062, 0], [0.068, 0.01], [0.068, 0.12], [0.06, 0.138], [0.034, 0.148], [0.032, 0.185], [0.036, 0.19], [0.028, 0.19], [0, 0.17]], 3.71, Y, 3.28, 40); for (let i = 0; i < 6; i++) put(new THREE.TorusGeometry(0.0685, 0.0018, 6, 44), M.navyGlaze, 3.71, Y + 0.02 + i * 0.019, 3.28, Math.PI / 2);
    box(M.violet, 3.75, 3.85, Y, Y + 0.15, 3.38, 3.47); ball(M.paper, 0.042, 3.68, Y + 0.042, 3.43); for (let i = 0; i < 6; i++) put(new THREE.TorusGeometry(0.042, 0.002, 5, 26), M.linen, 3.68, Y + 0.042, 3.43, i * 0.6, i * 0.9);
    for (const [z, h] of [[3.53, 0.13], [3.6, 0.15]]) { cyl(M.ivory, 0.03, 0.03, h, 3.72, Y + h / 2, z); rod(M.black, 0.0015, [3.72, Y + h, z], [3.72, Y + h + 0.01, z]); }
    lathe(M.glass, [[0, 0], [0.032, 0], [0.034, 0.05], [0.024, 0.065], [0.026, 0.075]], 3.68, Y, 3.74, 24); cyl(M.linen, 0.028, 0.028, 0.035, 3.68, Y + 0.02, 3.74); for (const q of [-1, 1]) ball(M.red, 0.014, 3.655, Y + 0.068, 3.74 + q * 0.015, 0.8, 0.5, 1.2); lathe(M.white, [[0, 0], [0.025, 0], [0.028, 0.04], [0.018, 0.075], [0.022, 0.09], [0, 0.085]], 3.72, Y, 3.86, 24);
    // tầng ngăn kéo: máy đo, khung ảnh, chai lọ, túi đựng
    soft(M.white, 0.14, 0.1, 0.12, 3.75, T1 + 0.05, 2.94, 0.02); box(M.screen, 3.678, 3.681, T1 + 0.05, T1 + 0.08, 2.92, 2.96); cushion(M.greyBlue, 0.12, 0.045, 0.16, 3.58, T1 + 0.023, 2.98, { r: 0.02, puff: 0.008, amp: or(0.006, 0.02), f: 12, seg: 0.016 }); tube(M.rail, [[3.62, T1 + 0.05, 2.98], [3.57, T1 + 0.02, 3.08], [3.62, T1 + 0.01, 3.12], [3.68, T1 + 0.03, 2.98]], 0.0045, 24);
    box(M.black, 3.74, 3.76, T1, T1 + 0.09, 3.08, 3.36); box(M.paper, 3.737, 3.74, T1 + 0.012, T1 + 0.078, 3.095, 3.345); box(M.black, 3.55, 3.66, T1, T1 + 0.025, 3.18, 3.34);
    cbox(M.steel, 0.014, 0.17, 0.19, 3.84, T1 + 0.085, 3.46, 0, 0, -0.12); cbox(M.screen, 0.004, 0.09, 0.11, 3.831, T1 + 0.09, 3.46, 0, 0, -0.12);
    bottles(3.42, 3.86, T1, 3.72, 0.08, 0.17); bottles(3.5, 3.84, T1, 3.63, 0.05, 0.12); box(M.glass, 3.72, 3.86, T1, T1 + 0.13, 3.87, 3.98); box(M.navy, 3.73, 3.85, T1 + 0.002, T1 + 0.1, 3.88, 3.97); soft(M.sheet, 0.09, 0.03, 0.16, 3.55, T1 + 0.015, 3.88, 0.012);
    // dưới sàn: ba lô đen, túi vàng
    cushion(M.blackCloth, 0.22, 0.46, 0.31, 3.75, 0.24, 3.15, { r: 0.09, puff: 0.03, amp: 0.02, rz: or(0, -0.08) }); cushion(M.blackCloth, 0.09, 0.24, 0.24, 3.615, 0.17, 3.15, { r: 0.04, puff: 0.02, amp: 0.01 }); tube(M.blackCloth, [[3.77, 0.46, 3.1], [3.77, 0.54, 3.13], [3.77, 0.54, 3.17], [3.77, 0.46, 3.2]], 0.009, 12);
    cushion(M.yellow, 0.24, 0.32, 0.34, 3.74, 0.17, 3.62, { r: 0.1, puff: 0.03, amp: or(0.02, 0.05), f: 11, seg: 0.022 }); for (const k of [-0.07, 0.07]) tube(M.yellow, [[3.74 + k, 0.3, 3.54], [3.74 + k * 0.6, 0.46, 3.58], [3.74 + k * 0.6, 0.47, 3.65], [3.74 + k, 0.3, 3.7]], 0.012, 14);
    solid(3.47, 3.9, 2.8, 4.05);
  });
  item("KeBinhHoa", () => {
    for (const x of [0.09, 0.43]) for (const z of [3.97, 4.6]) box(M.white, x - 0.012, x + 0.012, 0, 1.04, z - 0.012, z + 0.012);
    for (const y of [0.2, 0.62, 1.04]) box(M.ash, 0.07, 0.45, y, y + 0.02, 3.95, 4.62);
    bottles(4.0, 4.55, 0.22, 0.34, 0.1, 0.26); bottles(4.0, 4.55, 0.64, 0.34, 0.1, 0.26); row(4.0, 4.55, 0.22, 0.16, 0.12, 0.24, "z", 0.12); bottles(4.36, 4.58, 1.06, 0.2, 0.08, 0.14);
    lathe(M.clay, [[0, 0], [0.06, 0], [0.085, 0.04], [0.108, 0.13], [0.106, 0.18], [0.075, 0.28], [0.068, 0.31], [0.078, 0.34], [0.07, 0.34], [0.06, 0.3], [0, 0.29]], 0.27, 1.06, 4.2, 36); twigs(0.27, 1.29, 4.2, 40, 0.85, 0.36, M.blossom);
    cyl(M.blue, 0.045, 0.045, 0.16, 0.3, 1.14, 4.48); solid(0.05, 0.46, 3.94, 4.63);
  }, [0, -0.25]);
  item("BanAn", () => {
    box(M.oak, 0.08, 1.3, 0.72, 0.76, 4.98, 5.78); box(M.yellowwood, 0.14, 1.24, 0.63, 0.72, 5.04, 5.72);
    for (const x of [0.16, 1.22]) for (const z of [5.06, 5.7]) box(M.yellowwood, x - 0.036, x + 0.036, 0, 0.72, z - 0.036, z + 0.036);
    { const g = new THREE.CylinderGeometry(0.075, 0.1, 0.28, 4, 6); g.rotateY(Math.PI / 4); g.scale(1.1, 1, 0.65); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (noise3(p.getX(i) * 22, p.getY(i) * 22, 3) - 0.5) * 0.02); g.computeVertexNormals(); put(g, M.kraft, 0.62, 0.9, 5.55, 0, or(0, 0.2), or(0, -0.12)); } put(new THREE.IcosahedronGeometry(0.06, 0), M.black, 0.46, 0.83, or(5.55, 5.45)); { const z = or(5.55, 5.45); box(M.black, 0.42, 0.5, 0.76, 0.768, z - 0.04, z + 0.04); } // túi giấy, loa đen
    lathe(M.glass, [[0, 0], [0.04, 0], [0.042, 0.08], [0, 0.08]], 0.76, 0.762, or(5.55, 5.42), 24); lathe(M.pinkBox, [[0, 0], [0.036, 0], [0.036, 0.05], [0, 0.055]], 0.76, 0.766, or(5.55, 5.42), 20); cyl(M.white, 0.042, 0.042, 0.016, 0.76, 0.85, or(5.55, 5.42)); for (const [x, z, m] of [[or(0.47, 0.5), 5.28, M.yellow], [or(0.47, 0.46), 5.2, M.white], [0.47, 5.12, M.leafLight]]) { ball(m === M.leafLight ? M.cream : m, 0.022, x, 0.782, z); ball(m === M.leafLight ? M.cream : m, 0.017, x, 0.814, z); ball(M.red, 0.006, x + 0.012, 0.812, z - 0.012); }
    box(M.black, 0.12, 0.4, 0.76, 0.785, 5.02, 5.44); box(M.soil, 0.13, 0.39, 0.785, 0.82, 5.03, 5.43); box(M.glass, 0.125, 0.395, 0.785, 0.98, 5.025, 5.435); box(M.rail, 0.12, 0.4, 0.975, 0.985, 5.02, 5.44); // bể cá
    plant(0.2, 0.82, 5.13, 0.12, 14, M.leaf, 1.2, 0.2); plant(0.3, 0.82, 5.3, 0.1, 16, M.leafLight, 1.2, 0.2); tube(M.black, [[0.14, 0.98, 5.23], [0.14, 1.12, 5.23], [0.2, 1.13, 5.23], [0.34, 1.13, 5.23]], 0.008, 12); box(M.lamp, 0.2, 0.36, 1.118, 1.124, 5.2, 5.26); cbox(M.black, 0.045, 0.018, 0.15, or(0.95, 1.12), 0.769, or(5.55, 5.62), 0, or(0, 1.1));
    solid(0.05, 1.3, 4.98, 5.78);
  });
  woodChair("GheAn1", or(0.95, 1.0), 5.92, 0); woodChair("GheAn2", or(0.95, 0.72), or(4.84, 4.76), Math.PI); woodChair("GheAn3", or(0.43, 0.52), or(5.92, 5.9), 0);
  woodChair("GheAn4", or(0.43, 0.28), or(4.84, 4.78), Math.PI + or(0, 0.08)); woodChair("GheAn5", or(1.46, 1.6), or(5.38, 5.2), Math.PI / 2 + or(0, 0.1), () => { cushion(M.blackCloth, 0.33, 0.36, 0.07, 0, 0.66, 0.19, { r: 0.033, puff: 0.02, amp: 0.006, rx: 0.12 }); });
  item("QuatTreoTuong", () => { bowlFan(M.leafPlastic, 0.36, 2.14, 5.42, 0.21, Math.PI / 2 + 0.5, M.black, M.bottleGreen); rod(M.leafPlastic, 0.022, [0.05, 2.06, 5.35], [0.3, 2.14, 5.4]); cyl(M.leafPlastic, 0.075, 0.075, 0.03, 0.065, 2.06, 5.35, 0, 0, Math.PI / 2); soft(M.leafPlastic, 0.05, 0.26, 0.12, 0.08, 2.04, 5.35, 0.024); tube(M.rubber, [[0.06, 1.98, 5.36], [0.056, 1.7, 5.37], [0.056, 1.42, 5.4]], 0.004); box(M.white, 0.05, 0.09, 1.52, 1.64, 5.0, 5.2); for (const z of [5.02, 5.1, 5.18]) rod(M.white, 0.004, [0.07, 1.64, z], [0.07, 1.8, z]); box(M.steel, 0.05, 0.07, 1.24, 1.44, 5.42, 5.64); });
  item("VongXep", () => {
    const a = [0.56, 3.98], b = [2.74, 3.96], L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, at = (t, h, k = 0) => [a[0] + dx * t - dz * k, h, a[1] + dz * t + dx * k];
    for (const [t, s] of [[0, 1], [L, -1]]) { for (const k of [-1, 1]) { rod(M.teal, 0.017, at(t + s * 0.62, 0.02, k * 0.4), at(t, 0.93)); cyl(M.black, 0.021, 0.021, 0.04, ...at(t + s * 0.62, 0.02, k * 0.4)); } rod(M.teal, 0.014, at(t + s * 0.3, 0.48, -0.19), at(t + s * 0.3, 0.48, 0.19)); tube(M.tealCloth, [at(t, 0.9), at(t + s * 0.03, 0.95), at(t + s * 0.07, 0.9)], 0.012, 10); }
    for (const k of [-0.4, 0.4]) rod(M.teal, 0.016, at(0.6, 0.03, k), at(L - 0.6, 0.03, k));
    const g = new THREE.PlaneGeometry(1, 1, 48, 26), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) + 0.5, v = p.getY(i) * 2, c = 1 - (2 * t - 1) ** 2, w = 0.03 + 0.2 * Math.pow(c, 0.7), f = Math.sin(v * 16 + Math.sin(t * 5) * 1.5) * 0.016 * (1.2 - c * 0.6); const q = at(0.05 + t * (L - 0.1), 0.91 - 0.68 * Math.pow(c, 0.9) + v * v * 0.13 * c + f, v * w); p.setXYZ(i, ...q); }
    g.computeVertexNormals(); put(g, M.hammock);
  });
  item("QuatTran", () => { cyl(M.black, 0.07, 0.13, 0.25, 1.9, 2.52, 2.9); cyl(M.lamp, 0.09, 0.09, 0.01, 1.9, 2.39, 2.9); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(0.6, 0.012, 0.13); g.translate(0.4, 0, 0); put(g, M.black, 1.9, 2.43, 2.9, 0.12, (i * Math.PI) / 2 + 0.3); } });

  /* ===== BẾP ===== */
  item("TuBepDuoi", () => {
    // dãy thẳng x 1.69–3.89 theo IMG_9190; nhánh bồn rửa ba cánh, chạy tới góc tường z 5.22 theo IMG_9204
    const X0 = 1.69, Z0 = 5.22;
    box(M.ashV, X0 + 0.01, 3.88, 0.09, 0.82, 6.9, 7.44); box(M.ashV, 3.34, 3.88, 0, 0.82, Z0 + 0.01, 7.44); box(M.ash, X0 + 0.01, 3.4, 0, 0.09, 6.93, 7.44);
    box(M.stone, X0 - 0.01, 3.89, 0.82, 0.86, 6.86, 7.44); box(M.stone, 3.3, 3.89, 0.82, 0.86, Z0, 6.86);
    for (const x of [2.1, 2.48, 2.85]) box(M.black, x - 0.002, x + 0.002, 0.1, 0.8, 6.897, 6.901); for (const z of [5.79, 6.34]) box(M.black, 3.336, 3.341, 0.1, 0.8, z - 0.002, z + 0.002); box(M.black, 3.336, 3.341, 0.092, 0.096, Z0 + 0.02, 6.9);
    box(M.alu, X0 + 0.02, 3.33, 0.79, 0.812, 6.884, 6.9); for (const y of [0.655, 0.41]) { box(M.alu, X0 + 0.02, 2.095, y, y + 0.02, 6.884, 6.9); box(M.black, X0 + 0.02, 2.095, y + 0.02, y + 0.026, 6.896, 6.901); } box(M.alu, 3.324, 3.34, 0.79, 0.812, Z0 + 0.02, 6.88);
    box(M.blue, X0, 3.89, 0.86, 1.53, 7.435, 7.45); box(M.blue, 3.885, 3.9, 0.86, 1.53, Z0, 7.45);
    // bếp từ dưới máy hút mùi, nồi, giá nắp vung, ấm
    box(M.screen, 2.16, 2.84, 0.86, 0.867, 6.96, 7.36); for (const x of [2.33, 2.66]) put(new THREE.TorusGeometry(0.09, 0.001, 4, 40), M.steel, x, 0.8675, 7.17, Math.PI / 2);
    lathe(M.chrome, [[0, 0], [0.092, 0], [0.096, 0.006], [0.096, 0.115], [0.101, 0.118], [0.094, 0.118], [0.09, 0.01], [0, 0.008]], 2.29, 0.868, 7.14, 40); for (const k of [-1, 1]) tube(M.chrome, [[2.29 + k * 0.095, 0.965, 7.12], [2.29 + k * 0.135, 0.975, 7.125], [2.29 + k * 0.135, 0.975, 7.155], [2.29 + k * 0.095, 0.965, 7.16]], 0.004, 12);
    const lid = (x, z, q) => { put(new THREE.CircleGeometry(q, 36), M.glass, x, 0.88 + q, z, 0.15, Math.PI); put(new THREE.TorusGeometry(q, 0.005, 8, 40), M.steel, x, 0.88 + q, z, -0.15); ball(M.black, 0.018, x, 0.88 + q, z - 0.02); }; lid(1.98, 7.2, 0.095); lathe(M.black, [[0, 0], [0.075, 0], [0.085, 0.09], [0.08, 0.09], [0.07, 0.01], [0, 0.01]], 2.03, 0.86, 7.32);
    for (const [x, z] of [[1.97, 7.08], [1.77, 7.05]]) { box(M.alu, x - 0.075, x + 0.075, 0.86, 0.872, z - 0.04, z + 0.04); for (let i = 0; i < 6; i++) box(M.alu, x - 0.07 + i * 0.026, x - 0.062 + i * 0.026, 0.872, 0.93, z - 0.035, z + 0.035); } ball(M.leafLight, 0.028, 1.77, 0.93, 7.05, 0.9);
    lathe(M.rail, [[0, 0], [0.062, 0], [0.066, 0.01], [0.06, 0.2], [0.064, 0.21], [0.05, 0.235], [0.014, 0.245], [0.014, 0.27], [0, 0.272]], 1.79, 0.862, 7.3); tube(M.rail, [[1.73, 1.04, 7.29], [1.69, 1.03, 7.29], [1.69, 0.93, 7.29], [1.73, 0.91, 7.29]], 0.008, 14);
    // nồi cơm điện, nước mắm, chén nhỏ
    soft(M.white, 0.25, 0.2, 0.25, 3.13, 0.965, 7.2, 0.05); soft(M.steel, 0.252, 0.07, 0.2, 3.13, 1.045, 7.18, 0.03); soft(M.grey, 0.16, 0.08, 0.012, 3.13, 1.0, 7.072, 0.005, -0.12); box(M.screen, 3.09, 3.17, 1.005, 1.03, 7.06, 7.068); soft(M.white, 0.12, 0.015, 0.05, 3.13, 1.084, 7.15, 0.006);
    lathe(M.bottle, [[0, 0], [0.034, 0], [0.036, 0.01], [0.036, 0.13], [0.012, 0.2], [0.012, 0.235], [0, 0.235]], 2.94, 0.86, 7.28); cyl(M.yellow, 0.015, 0.015, 0.04, 2.94, 1.11, 7.28); cyl(M.red, 0.0368, 0.0368, 0.05, 2.94, 0.935, 7.28); cyl(M.yellow, 0.037, 0.037, 0.03, 2.94, 0.975, 7.28);
    lathe(M.ceramic, [[0, 0.003], [0.025, 0], [0.045, 0.025], [0.042, 0.025], [0, 0.008]], 2.86, 0.86, 7.14);
    // góc trong: lò vi sóng quay mặt ra phòng, nồi chiên không dầu và ấm inox đặt trên
    soft(M.black, 0.36, 0.27, 0.46, 3.68, 1.0, 7.04, 0.012); box(M.screen, 3.494, 3.501, 0.9, 1.1, 6.85, 7.13); box(M.steel, 3.492, 3.5, 1.07, 1.085, 7.17, 7.24); cyl(M.steel, 0.02, 0.02, 0.012, 3.496, 0.95, 7.205, 0, 0, Math.PI / 2);
    lathe(M.plastic, [[0, 0], [0.12, 0], [0.135, 0.04], [0.14, 0.16], [0.125, 0.25], [0.07, 0.285], [0, 0.29]], 3.69, 1.135, 6.95, 36); soft(M.black, 0.13, 0.055, 0.05, 3.51, 1.2, 6.95, 0.02); cyl(M.steel, 0.028, 0.028, 0.01, 3.556, 1.34, 6.95, 0, 0, Math.PI / 2);
    lathe(M.steel, [[0, 0], [0.062, 0], [0.062, 0.03], [0.055, 0.035], [0.055, 0.2], [0.05, 0.225], [0, 0.23]], 3.66, 1.135, 7.18, 30); tube(M.black, [[3.66, 1.33, 7.12], [3.66, 1.33, 7.075], [3.66, 1.2, 7.075], [3.66, 1.18, 7.12]], 0.009, 14);
    // chậu rửa đen + vòi cổ cong có đầu rút
    box(M.black, 3.37, 3.76, 0.86, 0.868, 5.62, 6.28); box(M.screen, 3.4, 3.73, 0.868, 0.87, 5.65, 6.25);
    cyl(M.chrome, 0.026, 0.026, 0.03, 3.82, 0.875, 5.93); tube(M.chrome, [[3.82, 0.88, 5.93], [3.82, 1.08, 5.93], [3.79, 1.17, 5.94], [3.72, 1.2, 5.96], [3.64, 1.15, 5.98], [3.6, 1.08, 5.99]], 0.011, 30); rod(M.black, 0.016, [3.605, 1.09, 5.99], [3.58, 1.01, 5.995]);
    lathe(M.chrome, [[0, 0], [0.11, 0], [0.115, 0.05], [0.11, 0.05], [0.105, 0.006], [0, 0.006]], 3.55, 0.871, 5.98, 36); lathe(M.white, [[0, 0.003], [0.05, 0], [0.08, 0.05], [0.076, 0.05], [0, 0.01]], 3.56, 0.871, 6.17, 30);
    for (let i = 0; i < 4; i++) lathe(M.sheet, [[0, 0.003], [0.05, 0], [0.11, 0.02], [0.108, 0.024], [0, 0.01]], 3.62, 0.871 + i * 0.012, 5.77, 32);
    lathe(M.glass, [[0, 0], [0.05, 0], [0.065, 0.15], [0.06, 0.15], [0.048, 0.006], [0, 0.006]], 3.45, 0.871, 5.72, 28);
    // chồng thau: inox, hồng, trắng, rổ đỏ úp trên cùng
    const bowl = (m, q, h, x, y, z, rx = 0, rz = 0) => { const g = new THREE.LatheGeometry([[0, 0.004], [q * 0.55, 0], [q * 0.85, h * 0.5], [q, h], [q * 1.05, h], [q * 0.97, h * 0.96], [q * 0.8, h * 0.5], [0, 0.012]].map((p) => new THREE.Vector2(...p)), 40); put(g, m, x, y, z, rx, 0, rz); }, ZB = 5.42;
    bowl(M.alu, 0.17, 0.075, 3.6, 0.861, ZB); bowl(M.shell, 0.17, 0.09, 3.6, 0.9, ZB, or(0, 0.05), or(0, -0.12)); bowl(M.shell, 0.165, 0.09, or(3.6, 3.61), 0.945, ZB, or(0, 0.02), or(0, -0.16)); bowl(M.white, 0.175, 0.11, or(3.6, 3.63), 0.985, ZB, 0, or(0, 0.14));
    { const g = new THREE.LatheGeometry([[0, 0.12], [0.1, 0.12], [0.125, 0.09], [0.15, 0.01], [0.162, 0.008], [0.162, 0]].map((p) => new THREE.Vector2(...p)).reverse(), 44); put(g, M.basket, or(3.6, 3.63), or(1.08, 1.06), ZB); put(new THREE.TorusGeometry(0.16, 0.007, 8, 44), M.red, or(3.6, 3.63), or(1.086, 1.066), ZB, Math.PI / 2); }
    for (const [m, y] of [[M.linen, 0.874], [M.aqua, 0.892]]) cushion(m, 0.1, 0.018, 0.15, 3.365, y, 5.56, { r: 0.008, puff: 0.003, amp: or(0.003, 0.02), f: 16, seg: 0.014 });
    // nước rửa chén, giá úp chén, cốc, giá dao
    for (const [z, m] of [[6.03, M.sheet], [6.22, M.white]]) { lathe(m, [[0, 0], [0.032, 0], [0.035, 0.01], [0.035, 0.12], [0.014, 0.145], [0.012, 0.165], [0, 0.165]], 3.82, 0.86, z, 24); rod(M.white, 0.005, [3.82, 1.02, z], [3.82, 1.055, z]); rod(M.white, 0.006, [3.825, 1.055, z], [3.785, 1.05, z]); }
    const wire = (mat, x0, x1, y0, y1, z0, z1, step = 0.022) => { for (const y of [y0, y1]) tube(mat, [[x0, y, z0], [(x0 + x1) / 2, y, z0], [x1, y, z0], [x1, y, (z0 + z1) / 2], [x1, y, z1], [(x0 + x1) / 2, y, z1], [x0, y, z1], [x0, y, (z0 + z1) / 2]], 0.003, 48, true); for (let z = z0; z <= z1 + 1e-6; z += step) { for (const x of [x0, x1]) rod(mat, 0.0015, [x, y0, z], [x, y1, z]); rod(mat, 0.0015, [x0, y0, z], [x1, y0, z]); } for (let x = x0; x <= x1 + 1e-6; x += step) for (const z of [z0, z1]) rod(mat, 0.0015, [x, y0, z], [x, y1, z]); };
    wire(M.white, 3.56, 3.84, 0.875, 0.965, 6.33, 6.62); for (const [x, z] of [[3.63, 6.39], [3.63, 6.49], [3.74, 6.39]]) mug(x, 0.88, z, M.white); lathe(M.steel, [[0, 0], [0.036, 0], [0.036, 0.11], [0.033, 0.11], [0.033, 0.006], [0, 0.006]], 3.75, 0.88, 6.5, 24); cbox(M.white, 0.24, 0.025, 0.1, 3.7, 0.98, 6.565, 0, 0, 0.1);
    mug(3.42, 0.86, 6.44, M.white); ball(M.red, 0.012, 3.383, 0.91, 6.44, 1, 0.3, 1);
    wire(M.steel, 3.72, 3.84, 0.865, 1.04, 6.66, 6.78, 0.02); for (let i = 0; i < 6; i++) { const x = 3.745 + (i % 3) * 0.035, z = 6.69 + (i > 2 ? 0.055 : 0), h = 1.1 + (i % 3) * 0.02; rod(M.steel, 0.004, [x, 0.88, z], [x, h - 0.08, z]); rod(i % 2 ? M.black : M.yellowwood, 0.009, [x, h - 0.08, z], [x, h + 0.02, z]); }
    // dụng cụ treo trên vách xanh, đúng thứ tự trong ảnh từ trái sang
    const hang = (mat, z, y, rad, deep, len) => { const g = new THREE.LatheGeometry([[0, deep], [rad * 0.6, deep * 0.9], [rad * 0.92, deep * 0.3], [rad, 0], [rad * 1.03, 0], [rad * 0.95, deep * 0.35], [rad * 0.62, deep], [0, deep * 1.1]].map((q) => new THREE.Vector2(...q)), 36); put(g, mat, 3.875, y, z, 0, 0, Math.PI / 2); if (len) box(M.steel, 3.862, 3.87, y + rad, y + rad + len, z - 0.007, z + 0.007); };
    rod(M.chrome, 0.005, [3.86, 1.5, 5.5], [3.86, 1.5, 6.25]);
    hang(M.steel, 5.43, 1.25, 0.15, 0.09); hang(M.steel, 5.84, 1.18, 0.09, 0.05, 0.2); hang(M.steel, 6.03, 1.22, 0.05, 0.05, 0.2);
    for (const z of [5.575, 5.76]) cushion(M.aqua, 0.012, 0.13, 0.09, 3.862, 1.44, z, { r: 0.005, puff: 0.004, amp: or(0.004, 0.02), f: 18, seg: 0.012 });
    cyl(M.yellowwood, 0.105, 0.105, 0.014, 3.868, 1.27, 5.745, 0, 0, Math.PI / 2, 36);
    { const f = new THREE.Shape(); f.moveTo(-0.095, 0); f.lineTo(0.095, 0); f.lineTo(0.095, 0.24); f.quadraticCurveTo(0.09, 0.27, 0.05, 0.3); f.lineTo(-0.05, 0.3); f.quadraticCurveTo(-0.09, 0.27, -0.095, 0.24); f.closePath(); const o = new THREE.Path(); o.absellipse(0, 0.265, 0.035, 0.014, 0, Math.PI * 2); f.holes.push(o); put(new THREE.ExtrudeGeometry(f, { depth: 0.014, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1, curveSegments: 14 }), M.ash, 3.85, 1.13, 5.65, 0, -Math.PI / 2); }
    rod(M.ash, 0.014, [3.865, 1.12, 5.95], [3.865, 1.36, 5.95]); rod(M.steel, 0.002, [3.865, 1.36, 5.95], [3.86, 1.5, 5.95]);
    for (const z of [6.09, 6.195]) { wire(M.white, 3.78, 3.87, 1.34, 1.43, z - 0.045, z + 0.045, 0.018); for (const k of [-0.03, 0.03]) rod(M.white, 0.002, [3.865, 1.43, z + k], [3.86, 1.5, z + k]); for (let i = 0; i < 5; i++) ball(z < 6.1 ? M.linen : M.redwood, 0.017, 3.805 + (i % 2) * 0.035, 1.36, z - 0.028 + (i >> 1) * 0.026); }
    for (const [z0, n] of [[6.32, 6], [6.57, 4]]) { soft(M.black, 0.012, 0.05, 0.035, 3.877, 1.47, z0, 0.005); for (let i = 0; i < n; i++) { const z = z0 + (i - (n - 1) / 2) * 0.026, l = 0.17 + (i % 3) * 0.035, m = i % 4 === 1 ? M.black : M.steel; rod(m, 0.0045, [3.862, 1.45, z0 + (z - z0) * 0.4], [3.858, 1.45 - l, z]); ball(m, 0.023, 3.857, 1.44 - l, z, 1.5, 0.3, 1); } }
    hang(M.steel, 6.52, 1.17, 0.055, 0.045, 0.22);
    solid(X0 - 0.02, 3.9, 6.86, 7.45); solid(3.3, 3.9, Z0, 7.45);
  });
  item("ThungRacTreo", () => { // thùng rác trắng móc trên cánh tủ
    soft(M.white, 0.27, 0.26, 0.17, 3.15, 0.64, 6.79, 0.025); soft(M.white, 0.28, 0.035, 0.18, 3.15, 0.795, 6.79, 0.015); cushion(M.sheer, 0.34, 0.06, 0.22, 3.15, 0.755, 6.79, { r: 0.025, puff: 0.01, amp: 0.05, f: 16, seg: 0.016 }); box(M.black, 3.12, 3.18, 0.66, 0.72, 6.7, 6.704);
  });
  item("TuBepTren", () => {
    const Y0 = 1.53, Y1 = 2.2, F = 7.1, B = 7.44, YM = 1.87; // cao 67 cm
    const door = (x0, x1, y0, y1) => { box(M.white, x0, x1, y0, y1, F + 0.018, B); box(M.gloss, x0 + 0.002, x1 - 0.002, y0, y1, F, F + 0.018); };
    door(2.85, 3.31, Y0, Y1); door(2.48, 2.85, 1.65, Y1); door(2.1, 2.48, 1.65, Y1); door(1.69, 2.1, Y0, Y1); door(1.31, 1.688, 1.84, Y1);
    // máy hút mùi: ống inox + chụp kính đen cong
    box(M.steel, 2.31, 2.61, 1.51, 1.66, 7.12, 7.42); { const f = new THREE.Shape(); f.moveTo(-0.32, 0); f.quadraticCurveTo(0, 0.075, 0.32, 0); f.lineTo(0.32, -0.012); f.quadraticCurveTo(0, 0.02, -0.32, -0.012); f.closePath(); put(new THREE.ExtrudeGeometry(f, { depth: 0.42, bevelEnabled: false, curveSegments: 24 }), M.screen, 2.46, 1.485, 6.99); } for (let i = 0; i < 5; i++) cyl(M.steel, 0.008, 0.008, 0.006, 2.38 + i * 0.04, 1.507, 6.987, Math.PI / 2);
    // góc mở: kệ chai lọ, rổ trắng
    for (const y of [Y0, YM, Y1 - 0.018]) box(M.white, 3.31, 3.89, y, y + 0.018, F, B); box(M.white, 3.31, 3.89, Y0, Y1, B - 0.015, B); box(M.white, 3.31, 3.328, Y0, Y1, F, B);
    bottles(3.35, 3.56, Y0 + 0.018, 7.18, 0.13, 0.24, "x"); bottles(3.35, 3.56, Y0 + 0.018, 7.3, 0.13, 0.24, "x"); for (const y of [1.9, 1.93, 1.96]) tube(M.white, [[3.34, y, 7.14], [3.54, y, 7.14], [3.54, y, 7.34], [3.34, y, 7.34]], 0.006, 40, true); box(M.white, 3.34, 3.54, 1.888, 1.898, 7.14, 7.34);
    // nhánh bồn rửa (IMG_9204): cánh đóng | hai cánh lật đang mở | cánh đóng | góc mở để gia vị
    const Z = [5.22, 5.51, 6.23, 6.72], P = 3.57;
    for (const [a, b] of [[Z[0], Z[1]], [Z[2], Z[3]]]) { box(M.white, P, 3.89, Y0, Y1, a, b); box(M.gloss, P - 0.018, P, Y0, Y1, a + 0.002, b - 0.002); }
    for (const y of [Y0, YM, Y1 - 0.018]) { box(M.white, P, 3.89, y, y + 0.018, Z[1], Z[2]); box(M.white, P, 3.89, y, y + 0.018, Z[3], F); } box(M.white, 3.875, 3.89, Y0, Y1, Z[1], F);
    const m = (Z[1] + Z[2]) / 2, w = Z[2] - Z[1];
    for (const y of [Y1, YM + 0.01]) { cbox(M.gloss, 0.32, 0.018, w - 0.006, P - 0.16, y + 0.004, m, 0, 0, -0.05); for (const z of [Z[1] + 0.02, Z[2] - 0.02]) { rod(M.alu, 0.008, [P + 0.02, y - 0.17, z], [P - 0.03, y - 0.08, z]); rod(M.steel, 0.004, [P - 0.03, y - 0.08, z], [P - 0.08, y - 0.01, z]); } rod(M.steel, 0.006, [P - 0.29, y + 0.055, m - 0.09], [P - 0.29, y + 0.055, m + 0.09]); for (const k of [-0.06, 0.06]) rod(M.steel, 0.004, [P - 0.29, y + 0.015, m + k], [P - 0.29, y + 0.055, m + k]); }
    const dish = (mat, q, h, z, y, flip) => { const p = [[0, 0.004], [q * 0.45, 0], [q * 0.8, h * 0.4], [q, h], [q * 0.97, h], [q * 0.76, h * 0.45], [0, 0.01]].map(([a, b]) => [a, flip ? h - b : b]); lathe(mat, flip ? p.reverse() : p, 3.73, y, z, 32); };
    const u = YM + 0.018; for (let i = 0; i < 4; i++) dish(M.white, 0.1, 0.025, 5.65, u + i * 0.012); dish(M.white, 0.1, 0.06, 5.87, u); dish(M.mint, 0.1, 0.045, 5.87, u + 0.06, true); for (let i = 0; i < 3; i++) dish(i % 2 ? M.navy : M.ceramic, 0.095 - i * 0.006, 0.07, 6.09, u + i * 0.045, true);
    rod(M.steel, 0.003, [P + 0.015, u + 0.045, Z[1] + 0.03], [P + 0.015, u + 0.045, Z[2] - 0.03]);
    const l = Y0 + 0.018; lathe(M.steel, [[0, 0], [0.04, 0], [0.04, 0.11], [0.037, 0.11], [0.037, 0.005], [0, 0.005]], 3.7, l, 5.57, 20); for (let i = 0; i < 6; i++) rod(i % 3 ? M.steel : M.leaf, 0.004, [3.7, l + 0.02, 5.57], [3.7 + Math.cos(i) * 0.035, l + 0.2, 5.57 + Math.sin(i) * 0.03]);
    lathe(M.chrome, [[0, 0], [0.085, 0], [0.09, 0.01], [0.09, 0.06], [0.08, 0.075], [0, 0.08]], 3.72, l, 5.72, 36); lathe(M.glass, [[0, 0], [0.055, 0], [0.065, 0.13], [0.061, 0.13], [0.052, 0.005], [0, 0.005]], 3.72, l, 5.91, 26);
    for (let i = 0; i < 4; i++) { const g = new THREE.LatheGeometry([[0, 0], [0.05, 0.002], [0.1, 0.014], [0.05, 0.007], [0, 0.004]].map((p) => new THREE.Vector2(...p)), 32); put(g, i % 2 ? M.sheet : M.ceramic, 3.74, l + 0.1, 6.06 + i * 0.03, Math.PI / 2 - 0.12); }
    for (const x of [3.65, 3.78]) bottles(Z[3] + 0.03, F - 0.02, l, x, 0.13, 0.25); bottles(Z[3] + 0.03, F - 0.02, u, 3.7, 0.12, 0.22);
  });
  item("TuLanh", () => {
    // Hitachi 2 cánh trên + ngăn đá dưới, rộng 67 cm
    const x0 = 0.92, x1 = 1.59, m = (x0 + x1) / 2, w = (x1 - x0) / 2 - 0.004;
    box(M.skirt, x0 + 0.005, x1 - 0.005, 0.03, 1.79, 6.86, 7.42); for (const k of [-1, 1]) soft(M.fridge, w, 1.085, 0.06, m + k * (w / 2 + 0.003), 1.255, 6.825, 0.014); soft(M.fridge, x1 - x0, 0.655, 0.06, m, 0.375, 6.825, 0.014);
    for (const k of [-1, 1]) { box(M.alu, m + k * 0.017 - 0.009, m + k * 0.017 + 0.009, 0.725, 1.79, 6.788, 6.797); box(M.alu, m + k * 0.02 - 0.007, m + k * 0.02 + 0.007, 0.95, 1.45, 6.77, 6.79); }
    box(M.alu, x0 + 0.01, x1 - 0.01, 0.685, 0.7, 6.785, 6.8); tube(M.alu, [[m - 0.2, 0.68, 6.792], [m - 0.12, 0.66, 6.772], [m + 0.12, 0.66, 6.772], [m + 0.2, 0.68, 6.792]], 0.009, 20);
    box(M.tealCloth, 0.97, 1.02, 1.62, 1.7, 6.7925, 6.794); sign("HITACHI", "#d3d5d7", "#55585c", 0.09, 0.018, 0.995, 1.75, 6.793); box(M.skirt, m + 0.07, m + 0.24, 1.44, 1.443, 6.7925, 6.794);
    // hộp trên nóc
    cbox(M.white, 0.3, 0.16, 0.22, 1.42, 1.875, 6.95, 0, or(0, 0.12)); sign("GREEN FARM", "#f2efe9", "#3f6b4a", 0.17, 0.09, or(1.42, 1.428), 1.875, 6.836, Math.PI + or(0, 0.12)); if (tidy) cbox(M.white, 0.304, 0.012, 0.224, 1.42, 1.96, 6.95); else cbox(M.white, 0.2, 0.01, 0.12, 1.44, 1.99, 6.98, -0.9, 0.12);
    box(M.kraft, or(0.89, 0.85), or(1.26, 1.22), 1.795, 1.93, or(6.84, 6.8), 7.06); sign("ACECOOK", "#c2702c", "#7c1f18", 0.35, 0.115, or(1.075, 1.035), 1.862, or(6.838, 6.798)); box(M.kraft, or(0.905, 0.93), or(1.245, 1.27), 1.795, 2.08, 7.08, 7.4); sign("ACECOOK", "#b9662a", "#7c1f18", 0.32, 0.13, or(1.075, 1.1), 2.005, 7.078); ball(M.yellow, 0.025, 0.95, 1.95, 6.86);
    // hông trái: cuộn giấy, khăn, túi treo; khe tủ có bìa các-tông
    cyl(M.paper, 0.055, 0.055, 0.22, 1.65, 1.62, 6.95, Math.PI / 2, 0, 0, 24); cyl(M.kraft, 0.02, 0.02, 0.222, 1.65, 1.62, 6.95, Math.PI / 2); cushion(M.yellow, 0.03, 0.1, 0.12, 1.62, 1.47, 6.9, { r: 0.013, puff: 0.01, amp: 0.04, f: 16, seg: 0.014 }); cushion(M.red, 0.035, 0.17, 0.09, 1.62, 1.33, 6.93, { r: 0.015, puff: 0.02, amp: 0.03, f: 14, seg: 0.016 }); cushion(M.sheer, 0.05, 0.2, 0.09, 1.625, 1.3, 6.85, { r: 0.02, puff: 0.02, amp: 0.05, f: 14, seg: 0.016 }); soft(M.ash, 0.012, 0.15, 0.08, 1.62, 1.13, 6.88, 0.005); cushion(M.navyDark, 0.03, 0.6, 0.16, 1.625, 0.75, 7.0, { r: 0.013, puff: 0.01, amp: 0.03, f: 9, seg: 0.024 }); cbox(M.kraft, 0.05, 0.42, 0.3, 1.64, 0.21, 7.05);
    solid(x0, x1, 6.78, 7.45);
  });
  item("KeGiay", () => {
    const x0 = 0.055, x1 = 0.43, z0 = 6.86, z1 = 7.445;
    for (const z of [z0, z1 - 0.022]) box(M.white, x0, x1, 0, 2.12, z, z + 0.022); box(M.white, x0, x0 + 0.01, 0, 2.12, z0, z1); box(M.white, x0, x1, 2.1, 2.12, z0, z1); box(M.white, x0, x1 - 0.02, 0, 0.42, z0, z1);
    for (let i = 0; i < 7; i++) {
      const y = 0.6 + i * 0.21; cbox(M.oak, 0.36, 0.018, z1 - z0 - 0.05, 0.245, y, (z0 + z1) / 2, 0, 0, -0.14);
      for (let k = 0; k < 4; k++) { if (R() < 0.08) continue; const m = [M.black, M.walnut, M.white, M.grey, M.blackCloth, M.kraft, M.navyDark][Math.floor(R() * 7)], z = 6.955 + k * 0.13, j = R() * 0.03, e = or(0.015, j); for (const q of [-0.028, 0.028]) { ball(m, 0.05, 0.33 + e, y + 0.028, z + q, 0.5, 1.35, 0.52); ball(m, 0.05, 0.23 + e, y + 0.052, z + q, 0.75, 1.15, 0.5); cbox(M.white, 0.19, 0.01, 0.046, 0.285 + e, y + 0.014, z + q, 0, 0, -0.14); } }
    }
    for (let i = 0; i < 5; i++) cbox([M.paper, M.kraft, M.white][i % 3], 0.3, 0.012, 0.22, 0.26, 0.43 + i * 0.014, or(7.15, 7.1 + R() * 0.1), 0, or(0, R() * 0.6));
    // hộp giày chồng tới gần trần
    const b = (m, a, c, y, h, d, e) => { if (tidy) { a += 0.43 - c; c = 0.43; } box(m, a, c, y, y + h, d, e); box(m, a - 0.004, c + 0.004, y + h - 0.03, y + h, d - 0.004, e + 0.004); };
    b(M.white, 0.1, 0.43, 2.12, 0.085, 6.87, 7.1); b(M.blue, 0.08, 0.43, 2.205, 0.12, 6.86, 7.1); for (const q of [0, 1, 2]) cbox(M.white, 0.016, 0.11, 0.002, 0.12 + q * 0.032, 2.265, 6.853, 0, 0, 0.35); sign("adidas", "#1583c2", "#ffffff", 0.09, 0.03, 0.34, 2.25, 6.8545);
    b(M.navyDark, 0.1, 0.42, 2.325, 0.09, 6.87, 7.09); b(M.kraft, 0.06, 0.45, 2.415, 0.1, 6.85, 7.12); b(M.white, 0.1, 0.42, 2.515, 0.08, 6.88, 7.12);
    b(M.leafLight, 0.12, 0.43, 2.12, 0.1, 7.12, 7.27); b(M.red, 0.12, 0.42, 2.12, 0.09, 7.29, 7.43); b(M.kraft, 0.1, 0.42, 2.22, 0.12, 7.13, 7.3); b(M.black, 0.1, 0.42, 2.21, 0.1, 7.31, 7.43);
    solid(0.05, 0.44, 6.84, 7.45);
  });
  item("ThamCua", () => soft(M.khaki, 0.42, 0.014, 0.66, 0.4, 0.008, 6.42, 0.006));
  item("CayNuocNong", () => { // cây nước nóng đen, lưng tựa tường, mặt nhìn về phòng ngủ
    const x = 4.13, z = 5.02, h = 1.1; soft(M.black, 0.3, h, 0.34, x, h / 2, z, 0.015); box(M.screen, x - 0.135, x + 0.135, 0.46, h - 0.05, z - 0.173, z - 0.169); box(M.screen, x - 0.135, x + 0.135, 0.05, 0.425, z - 0.173, z - 0.169); box(M.alu, x - 0.15, x + 0.15, 0.435, 0.45, z - 0.175, z - 0.165); sign("TOSHIBA", "#141518", "#c9ccd0", 0.05, 0.01, x + 0.08, h - 0.1, z - 0.1745);
    rod(M.rail, 0.014, [x, h, z + 0.11], [x, h + 0.26, z + 0.11]); cbox(M.steel, 0.045, 0.018, 0.17, x, h + 0.265, z + 0.04); cyl(M.blue, 0.07, 0.07, 0.01, x, h + 0.006, z - 0.04); mug(x, h + 0.012, z - 0.04);
    put(new THREE.PlaneGeometry(0.18, 0.09), M.paper, x - 0.1515, h - 0.13, z - 0.01, 0, -Math.PI / 2); for (const k of [-0.07, 0.04]) for (let i = 0; i < 9; i++) box(M.rail, x - 0.152, x - 0.149, 0.58 + i * 0.018, 0.586 + i * 0.018, z + k - 0.035, z + k + 0.035);
    tube(M.rubber, [[x - 0.1, 0.75, z + 0.17], [x - 0.15, 0.5, z + 0.175], [x - 0.13, 0.25, z + 0.175], [x - 0.16, 0.06, z + 0.17]], 0.005, 24); solid(x - 0.15, x + 0.15, z - 0.17, 5.2);
  });
  item("DoTrenTuBep", () => {
    const y = 2.2;
    // hộp nồi lẩu ở góc
    box(M.white, 3.46, 3.82, y, y + 0.29, 7.1, 7.38); for (const [w, x, z, a] of [[0.36, 3.64, 7.098, Math.PI], [0.28, 3.458, 7.24, -Math.PI / 2]]) { const k = a === Math.PI ? 1 : 0; sign("Kangaroo", "#f4f4f2", "#2f8a3c", w * 0.6, 0.05, x, y + 0.24, z, a); sign("NỒI LẨU ĐIỆN", "#f4f4f2", "#6d7276", w * 0.7, 0.04, x, y + 0.185, z, a); box(M.leafLight, k ? 3.46 : 3.4575, k ? 3.82 : 3.46, y + 0.01, y + 0.035, k ? 7.0975 : 7.1, k ? 7.1 : 7.38); }
    
    cushion(M.mustard, 0.33, 0.17, 0.25, 3.1, y + 0.085, 7.25, { r: 0.075, puff: 0.03, amp: or(0.025, 0.05), f: 9, seg: 0.022 }); cushion(M.yellow, 0.07, 0.08, 0.05, 2.98, y + 0.21, 7.22, { r: 0.022, puff: 0.01, amp: 0.05, f: 18, seg: 0.012 });
    const hat = (x, z, q, band, rz) => { const g = (p) => { const l = new THREE.LatheGeometry(p.map((v) => new THREE.Vector2(...v)), 40); return l; }; put(g([[q, 0], [q * 1.02, 0.006], [q * 0.58, 0.022], [q * 0.54, 0.09], [q * 0.4, 0.115], [0, 0.12]]), M.straw, x, y + or(0.002, 0.02), z, 0, 0, rz); if (band) put(g([[q * 0.592, 0.024], [q * 0.57, 0.055]]), M.red, x, y + or(0.002, 0.02), z, 0, 0, rz); };
    if (tidy) { hat(2.77, 7.25, 0.13, false, 0); hat(2.46, 7.25, 0.15, true, 0); } else { hat(2.83, 7.26, 0.13, false, 0.12); hat(2.68, 7.22, 0.15, true, -0.12); }
    put(new THREE.ConeGeometry(0.19, 0.19, 40, 1, true), M.straw, 2.1, y + 0.1, 7.25, 0, 0, or(0, 0.05)); cushion(M.blackCloth, 0.16, 0.05, 0.12, 1.97, y + 0.03, 7.3, { r: 0.02, amp: 0.03, seg: 0.016 }); ball(M.red, 0.03, 1.92, y + 0.035, 7.22);
    lathe(M.bottleGreen, [[0, 0], [0.042, 0], [0.044, 0.01], [0.044, 0.14], [0.03, 0.185], [0.015, 0.215], [0, 0.215]], 1.82, y, 7.22); lathe(M.red, [[0.017, 0], [0.018, 0.085], [0, 0.09]], 1.82, y + 0.2, 7.22); box(M.paper, 1.79, 1.85, y + 0.04, y + 0.1, 7.172, 7.176);
    cyl(M.white, 0.035, 0.04, 0.045, 1.6, y + 0.022, 7.2); ball(M.white, 0.042, 1.6, y + 0.075, 7.2); cyl(M.black, 0.022, 0.022, 0.01, 1.6, y + 0.075, 7.158, Math.PI / 2);
    box(M.blue, 1.04, 1.42, y, y + 0.175, 7.16, 7.4); sign("trust", "#1a5fa8", "#f4f4f4", 0.37, 0.165, 1.23, y + 0.088, 7.158); cbox(M.black, 0.28, 0.13, 0.13, 1.2, y + 0.24, 7.27, 0, 0, or(0, 0.05)); sign("thegioididong", "#18191c", "#e8c52a", 0.2, 0.03, 1.2, y + 0.235, 7.203); cbox(M.red, 0.07, 0.1, 0.12, 1.39, y + 0.225, 7.27);
    // ghế nhựa thấp màu xanh xám
    lathe(M.stool, [[0, 0.215], [0.02, 0.215], [0.026, 0.225], [0.1, 0.225], [0.125, 0.215], [0.14, 0.17], [0.132, 0.17], [0.115, 0.205], [0, 0.205]].reverse(), 2.92, 0, 6.52, 40); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; cbox(M.stool, 0.018, 0.2, 0.11, 2.92 + Math.cos(a) * 0.142, 0.1, 6.52 + Math.sin(a) * 0.142, 0, -a, 0.12); }
  });
  item("DenOpTran", () => {
    box(M.black, 0.62, 0.85, HK - 0.004, HK - 0.001, 7.1, 7.33); lathe(M.cream, [[0.155, 0], [0.16, -0.03], [0.14, -0.045]].reverse(), 1.69, HK, 6.1, 40); lathe(M.white, [[0, -0.075], [0.09, -0.068], [0.14, -0.045]], 1.69, HK, 6.1, 40); lathe(M.white, [[0, -0.035], [0.045, -0.03], [0.055, 0]], 2.16, HK, 6.1, 28);
    for (const [x, z] of [[1.59, 4.55], [0.76, 6.05], [2.6, 3.4]]) { const h = ceilAt(x, z); cyl(M.white, 0.035, 0.035, 0.008, x, h - 0.004, z); cyl(M.chrome, 0.008, 0.012, 0.045, x, h - 0.028, z); cyl(M.chrome, 0.018, 0.018, 0.003, x, h - 0.052, z); }
  });
  item("ThamBep", () => { // hai tấm thảm tam giác
    for (const [x, z, w, d] of [[3.0, 6.18, 0.48, 0.7], [2.36, 6.6, 0.7, 0.44]]) { box(M.black, x - w / 2, x + w / 2, 0.001, 0.009, z - d / 2, z + d / 2); const g = new THREE.PlaneGeometry(w - 0.01, d - 0.01), v = g.attributes.uv; for (let i = 0; i < 4; i++) v.setXY(i, v.getX(i) * Math.round(w / 0.117) / 2, v.getY(i) * Math.round(d / 0.117) / 2); put(g, M.triRug, x, 0.0105, z, -Math.PI / 2); }
  });

  item("OCamCongTac", () => {
    for (const [x, y, z, a, sw] of [[1.52, 1.05, 0.05, 0, 0], [0.05, 1.32, 5.42, 1.5708, 1], [0.05, 1.18, 5.42, 1.5708, 1], [4.04, 1.2, 5.2, 3.1416, 1], [3.59, 0.45, 0.6, -1.5708, 0], [6.43, 0.72, 1.12, -1.5708, 0], [6.43, 0.6, 3.03, -1.5708, 0], [4.93, 1.16, 4.05, 3.1416, 1], [4.93, 1.1, 4.05, 3.1416, 1], [3.6, 1.25, -0.05, 3.1416, 1], [VX - 0.05, 0.35, -0.85, -1.5708, 0], [6.2, 1.3, 4.3, -1.5708, 1]]) socket(x, y, z, a, sw);
  });

  /* ===== PHÒNG NGỦ CHÍNH ===== */
  item("GiuongNgu", () => {
box(M.oak, 7.28, 7.35, 0, 1.08, 0.065, 3.95); for (const z of [1.02, 2.0, 2.98]) box(M.darkwood, 7.278, 7.281, 0, 1.08, z - 0.0015, z + 0.0015); box(M.oak, 5.33, 7.28, 0.08, 0.3, 1.25, 3.0);
    cushion(M.sheet, 1.96, 0.27, 1.77, 6.3, 0.425, 2.125, { r: 0.075, puff: 0.012, amp: 0.012, f: 5, seg: 0.045 });
    if (tidy) { // đủ 5 gối dựng thành hai chồng; chăn và áo gấp vuông ở cuối giường
      for (const [z, back, front] of [[1.68, M.navyDark, M.navy], [2.57, M.linen, M.floral]]) { pillow(back, 0.66, 0.46, 0.18, 7.13, 0.79, z, -0.28, -Math.PI / 2, 0, "YXZ"); pillow(front, 0.64, 0.44, 0.18, 6.93, 0.76, z, -0.42, -Math.PI / 2, 0, "YXZ"); }
      pillow(M.floral, 0.42, 0.42, 0.14, 6.74, 0.73, 2.125, -0.5, -Math.PI / 2, 0, "YXZ");
      cushion(M.floral, 0.6, 0.14, 0.95, 5.74, 0.64, 2.42, { r: 0.06, puff: 0.02, amp: 0.012, f: 5, seg: 0.03 }); cushion(M.floral, 0.52, 0.11, 0.85, 5.74, 0.76, 2.42, { r: 0.05, puff: 0.02, amp: 0.012, f: 6, seg: 0.03 });
      cushion(M.sheet, 0.46, 0.06, 0.42, 5.74, 0.595, 1.58, { r: 0.028, puff: 0.006, amp: 0.006, f: 7, seg: 0.03 }); cushion(M.navyDark, 0.38, 0.04, 0.34, 5.74, 0.645, 1.58, { r: 0.018, puff: 0.004, amp: 0.005, f: 9, seg: 0.03 });
    } else {
    pillow(M.navyDark, 0.62, 0.46, 0.18, 7.08, 0.76, 1.62, -0.55, -1.5708, 0); pillow(M.navy, 0.66, 0.46, 0.18, 6.93, 0.66, 1.98, -1.3, 0, 1.5);
    for (const [y, z, q, m] of [[0.65, 2.6, 0.05, M.floral], [0.8, 2.58, -0.06, M.linen]]) pillow(m, 0.66, 0.44, 0.2, 6.98, y, z, -1.5708, 0, 1.5708 + q); pillow(M.floral, 0.46, 0.46, 0.14, 6.58, 0.64, 2.66, -1.5, 0, 0.7);
    cushion(M.floral, 0.95, 0.16, 0.8, 6.15, 0.62, 2.3, { r: 0.075, puff: 0.03, amp: 0.06, f: 5, seg: 0.028, ry: 0.25 }); cushion(M.floral, 0.55, 0.13, 0.5, 6.2, 0.74, 2.3, { r: 0.06, puff: 0.03, amp: 0.055, f: 6, seg: 0.026, ry: -0.5 });
    cushion(M.sheet, 0.62, 0.05, 0.5, 6.25, 0.59, 1.52, { r: 0.023, puff: 0.02, amp: 0.035, f: 7, seg: 0.024, ry: 0.3 }); cushion(M.navyDark, 0.4, 0.035, 0.2, 5.85, 0.578, 1.42, { r: 0.016, puff: 0.01, amp: 0.02, f: 9, seg: 0.024, ry: 0.15 });
    }
    bottles(2.5, 3.2, 1.08, 7.315, 0.09, 0.19); box(M.pinkBox, 7.3, 7.33, 1.08, 1.25, 3.22, 3.31); bottles(3.36, 3.85, 1.08, 7.315, 0.06, 0.16); solid(5.33, 7.35, 1.25, 3.0);
  });
  item("TabDauGiuong", () => {
    // bên cửa ban công: tủ hai ngăn, tay nắm khoét
    box(M.white, 6.86, 7.27, 0.05, 0.47, 0.68, 1.17); box(M.oak, 6.85, 7.28, 0.47, 0.495, 0.67, 1.18); box(M.oak, 6.9, 7.27, 0, 0.05, 0.7, 1.15); box(M.skirt, 6.857, 6.861, 0.258, 0.261, 0.68, 1.17);
    for (const y of [0.45, 0.243]) { box(M.black, 6.856, 6.862, y, y + 0.014, 0.8, 1.05); for (const z of [0.8, 1.05]) cyl(M.black, 0.014, 0.014, 0.006, 6.859, y + 0.014, z, 0, 0, Math.PI / 2, 16); }
    solid(6.85, 7.35, 0.67, 1.18);
    // bàn ủi dựng đứng, dây điện, củ sạc
    { const f = new THREE.Shape(); f.moveTo(-0.055, 0); f.lineTo(0.055, 0); f.bezierCurveTo(0.06, 0.12, 0.03, 0.2, 0, 0.25); f.bezierCurveTo(-0.03, 0.2, -0.06, 0.12, -0.055, 0); const g = (d, k, x, m) => { const e = new THREE.ExtrudeGeometry(f, { depth: d, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 12 }); e.scale(k, k, 1); put(e, m, x, 0.5, 0.84, 0, -Math.PI / 2); }; g(0.012, 1, 7.12, M.steel); g(0.035, 0.96, 7.1, M.white); g(0.03, 0.82, 7.06, M.ironBlue); }
    tube(M.white, [[7.02, 0.51, 0.84], [6.99, 0.56, 0.84], [6.985, 0.65, 0.84], [7.03, 0.7, 0.84]], 0.013, 16);
    if (tidy) { for (const y of [0.5, 0.507, 0.514]) put(new THREE.TorusGeometry(0.045, 0.0035, 6, 28), M.white, 6.95, y, 1.06, Math.PI / 2); tube(M.white, [[7.25, 0.66, 1.12], [7.24, 0.55, 1.12], [7.2, 0.5, 1.12], [7.17, 0.5, 1.0]], 0.003, 20); }
    else { tube(M.white, [[7.0, 0.5, 0.86], [6.9, 0.5, 0.93], [6.83, 0.44, 0.95], [6.82, 0.2, 0.98], [6.78, 0.01, 1.05], [6.85, 0.008, 1.2]], 0.0045, 40); tube(M.white, [[7.22, 0.66, 1.12], [7.18, 0.52, 1.1], [7.05, 0.5, 1.06], [6.98, 0.5, 0.98], [7.08, 0.5, 0.95], [7.15, 0.5, 1.02]], 0.003, 40); }
    soft(M.white, 0.05, 0.025, 0.03, 7.17, 0.51, 0.97, 0.006); soft(M.black, 0.03, 0.018, 0.05, 7.05, 0.505, 1.06, 0.005);
    lathe(M.sheet, [[0, 0], [0.034, 0], [0.036, 0.01], [0.036, 0.1], [0.014, 0.14], [0.013, 0.16], [0, 0.16]], 7.315, 1.08, 0.85, 24); cyl(M.ironBlue, 0.016, 0.016, 0.02, 7.315, 1.25, 0.85); cbox(M.white, 0.026, 0.035, 0.07, 7.315, 1.275, 0.862);
    // bên cửa WC: hộc treo tường dài, mặt gỗ
    box(M.white, 6.9, 7.275, 0.53, 0.69, 3.06, 3.93); box(M.oak, 6.89, 7.28, 0.69, 0.715, 3.05, 3.94); solid(6.89, 7.35, 3.05, 3.95);
    const t = 0.715; box(M.oak, 7.0, 7.16, t, t + 0.05, 3.09, 3.24); lathe(M.leafLight, [[0, 0.004], [0.03, 0], [0.07, 0.03], [0.075, 0.045], [0.065, 0.035], [0, 0.012]], 7.13, t + 0.05, 3.18); // đèn ngủ cổ cong
    tube(M.steel, [[7.2, t, 3.13], [7.2, t + 0.3, 3.13], [7.19, t + 0.36, 3.14], [7.15, t + 0.38, 3.16], [7.11, t + 0.35, 3.18], [7.1, t + 0.3, 3.19]], 0.007, 30); lathe(M.black, [[0.075, 0], [0.028, 0.11], [0.02, 0.125], [0, 0.128]], 7.1, t + 0.18, 3.19, 28); lathe(M.lamp, [[0, 0], [0.02, 0.01], [0.022, 0.03], [0, 0.05]], 7.1, t + 0.2, 3.19, 14);
    box(M.paper, 6.92, 7.06, t, t + 0.02, 3.08, 3.22); soft(M.black, 0.04, 0.018, 0.13, 7.02, t + 0.06, 3.15, 0.006);
    soft(M.white, 0.14, 0.09, 0.24, 7.08, t + 0.045, 3.42, 0.015); box(M.ash, 7.01, 7.15, t + 0.09, t + 0.105, 3.3, 3.54); cushion(M.paper, 0.05, 0.05, 0.09, 7.08, t + 0.12, 3.42, { r: 0.02, puff: 0.01, amp: 0.02, f: 20, seg: 0.012 });
    for (let i = 0; i < 5; i++) for (const x of [7.03, 7.23]) box(M.black, x - 0.003, x + 0.003, t + i * 0.022, t + i * 0.022 + 0.01, 3.56, 3.72); for (let i = 0; i < 6; i++) for (const x of [7.03, 7.23]) box(M.black, x - 0.003, x + 0.003, t, t + 0.1, 3.56 + i * 0.031, 3.565 + i * 0.031); box(M.black, 7.03, 7.23, t, t + 0.006, 3.56, 3.72); bottles(3.57, 3.7, t, 7.13, 0.12, 0.2);
    box(M.black, 7.03, 7.25, t, t + 0.11, 3.74, 3.92); cushion(M.navyDark, 0.11, 0.2, 0.1, 7.14, t + 0.21, 3.78, { r: 0.045, puff: 0.012, amp: 0.012 }); bottles(3.84, 3.92, t + 0.11, 7.12, 0.14, 0.2);
    if (tidy) tube(M.rubber, [[7.265, 0.58, 3.03], [7.265, 0.4, 3.03], [7.265, 0.2, 3.03], [7.265, 0.01, 3.03]], 0.0035, 12);
    else { tube(M.white, [[7.27, 0.58, 3.03], [7.2, 0.45, 3.04], [7.15, 0.2, 3.1], [7.0, 0.006, 3.2], [6.85, 0.006, 3.3]], 0.0035, 30); tube(M.rubber, [[7.2, t, 3.3], [7.27, 0.45, 3.35], [7.1, 0.02, 3.45], [6.8, 0.006, 3.42], [6.62, 0.03, 3.35]], 0.0035, 30); }
  });
  item("QuatDung", () => { // quạt cây trắng, lồng đen
    lathe(M.white, [[0, 0], [0.15, 0], [0.155, 0.008], [0.15, 0.022], [0.03, 0.026], [0, 0.026]], 0, 0, 0, 44); cyl(M.white, 0.018, 0.02, 0.5, 0, 0.27, 0); cyl(M.white, 0.024, 0.024, 0.28, 0, 0.62, 0); box(M.black, -0.01, 0.01, 0.52, 0.66, 0.022, 0.026);
    soft(M.white, 0.08, 0.16, 0.1, 0, 0.82, -0.05, 0.035);
    const add = (g, m) => { g.rotateX(-0.12); put(g, m, 0, 0.98, 0); }, L = (p, m) => { const g = new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 44); g.rotateX(Math.PI / 2); add(g, m); };
    L([[0, -0.09], [0.09, -0.085], [0.145, -0.05], [0.165, 0.01], [0.168, 0.05], [0.155, 0.055]], M.white); L([[0.155, 0.045], [0.08, 0.058], [0, 0.06]].reverse(), M.black); const back = new THREE.CircleGeometry(0.155, 44); back.translate(0, 0, 0.05); add(back, M.black);
    for (const q of [0.03, 0.055, 0.08, 0.105, 0.13]) { const g = new THREE.TorusGeometry(q, 0.0022, 5, 40); g.translate(0, 0, 0.064 - q * 0.08); add(g, M.plastic); } for (let i = 0; i < 40; i++) { const g = new THREE.BoxGeometry(0.004, 0.05, 0.004); g.translate(0, 0, 0.169); g.rotateX(Math.PI / 2); g.rotateZ((i / 40) * 6.283); g.translate(0, 0, 0.0); add(g, M.skirt); }
    solid(-0.13, 0.13, -0.13, 0.13);
  }, or([6.7, 3.3, Math.PI + 0.35], [6.6, 3.36, Math.PI + 0.5]));
  item("TuQuanAo", () => {
    box(M.oak, 4.02, 6.02, 0, 2.55, 0.06, 0.62);
    for (let i = 0; i < 3; i++) { // 3 cánh lùa kem + sọc gỗ, 3 cánh trắng trên
      const x0 = 4.07 + i * 0.637, x1 = x0 + 0.625, z = 0.62 + (i % 2) * 0.012;
      box(M.cream, x0, x1, 0.08, 1.86, z, z + 0.02); box(M.oak, x0, x1, 0.62, 0.85, z + 0.02, z + 0.024); box(M.oak, x0, x1, 0.97, 1.1, z + 0.02, z + 0.024); box(M.white, x0, x1, 1.93, 2.5, z, z + 0.02);
      box(M.steel, x0 + 0.04, x0 + 0.07, 0.66, 0.8, z + 0.024, z + 0.032); box(M.steel, x0 + 0.04, x0 + 0.07, 2.0, 2.12, z + 0.02, z + 0.028);
    }
    solid(4.0, 6.03, 0.05, 0.66);
  });
  item("HocTuongPhongNgu", () => {
    box(M.wood, 4.0, 4.3, 0, 0.004, 0.95, 2.95); box(M.white, 4.0, 4.3, 1.47, 1.55, 0.95, 2.95);
    cyl(M.white, 0.02, 0.02, 1.2, 4.03, 2.3, 1.95, Math.PI / 2);
    box(M.black, 4.05, 4.08, 1.55, 1.87, 2.2, 2.7); box(M.navy, 4.08, 4.085, 1.59, 1.83, 2.25, 2.65);
    box(M.paper, 4.086, 4.089, 1.7, 1.8, 2.28, 2.62); for (let i = 0; i < 8; i++) ball([M.red, M.leaf, M.yellow][i % 3], 0.011, 4.09, 1.735 + (i % 2) * 0.035, 2.31 + i * 0.039, 1, 0.2, 1); // khung ảnh, hộp gỗ, cuộn giấy
    box(M.redwood, 4.1, 4.2, 1.55, 1.68, 2.3, 2.6); rod(M.white, 0.028, [4.15, 1.71, 2.36], [4.15, 1.71, 2.6]);
    cbox(M.redwood, 0.03, 0.4, 0.04, 4.08, 1.78, 1.9); cbox(M.redwood, 0.03, 0.04, 0.26, 4.08, 1.87, 1.9); pot(M.white, 4.15, 1.55, 2.0, 0.06, 0.12); fern(4.15, 1.66, 2.0, 8, 0.13, M.leaf); for (let i = 0; i < 14; i++) { const c = [4.15 + (R() - 0.5) * 0.13, 1.74 + R() * 0.09, 2 + (R() - 0.5) * 0.18]; for (let k = 0; k < 7; k++) blade(M.red, c, k * 0.9, 1.2 - (k % 2) * 0.5, -0.9, 0.032, 0.03, 3); }
    box(M.leafLight, 4.08, 4.2, 1.55, 1.75, 1.3, 1.52); box(M.ash, 4.08, 4.22, 1.55, 1.72, 1.05, 1.25);
    box(M.white, 4.0, 4.29, 0.25, 0.52, 0.97, 2.93); box(M.oak, 4.0, 4.3, 0.52, 0.55, 0.95, 2.95);
    for (let i = 0; i < 6; i++) cushion(i % 2 ? M.navyDark : M.navy, 0.28, 0.03, 0.34, 4.15 + or(0, 1) * R() * 0.02, 0.57 + i * 0.03, 2.62, { r: 0.014, puff: 0.004, amp: 0.006, f: 14 }); cushion(M.white, 0.2, 0.3, 0.3, 4.16, 0.7, or(2.15, 2.2), { r: 0.03, puff: 0.02, amp: or(0.015, 0.05), f: 10, seg: 0.022 }); cushion(M.blackCloth, 0.22, 0.38, 0.3, 4.16, 0.74, 1.62, { r: 0.09, puff: 0.03, amp: 0.02 });
    solid(4.0, 4.3, 0.95, 2.95);
  });
  item("DieuHoaPhongNgu", () => { acUnit(0, 2.38, 0); box(M.leafLight, 0.2, 0.27, 2.4, 2.46, 0.1, 0.1125); box(M.tealCloth, 0.3, 0.345, 2.4, 2.46, 0.1, 0.1125); }, [4.85, 3.94, Math.PI]); // trên cửa ra vào
  item("DoTreoSauCua", () => { rod(M.steel, 0.006, [4.02, 1.78, 3.35], [4.02, 1.78, 3.85]); cushion(M.blackCloth, 0.12, 1.15, 0.24, 4.09, 1.18, 3.5, { r: 0.05, puff: 0.02, amp: 0.02, f: 7, seg: 0.04 }); cushion(M.navyDark, 0.09, 0.85, 0.2, 4.08, 1.33, 3.74, { r: 0.04, puff: 0.02, amp: 0.02, f: 8, seg: 0.04 }); }); // áo khoác, túi đen sau cánh cửa
  item("ThamPhongNgu", () => cushion(M.grey, 0.42, 0.018, 0.62, 6.78, 0.01, 0.36, { r: 0.008, puff: 0, amp: 0.003 }));

  /* ===== PHÒNG LÀM VIỆC ===== */
  item("BanPhongLamViec", () => {
    box(M.darkwood, 4.65, 5.24, 0.62, 0.76, -1.5 - DESK, -1.5); for (const x of [4.69, 5.2]) for (const z of [-1.46 - DESK, -1.54]) box(M.darkwood, x - 0.025, x + 0.025, 0, 0.62, z - 0.025, z + 0.025); box(M.darkwood, 5.18, 5.21, 0.15, 0.19, -1.45 - DESK, -1.55);
    box(M.screen, 5.0, 5.03, 0.88, 1.22, -2.68, -2.1); box(M.black, 5.03, 5.06, 0.76, 1.0, -2.42, -2.36); box(M.black, 4.95, 5.12, 0.76, 0.77, -2.52, -2.26);
    // hang đá
    for (const z of [-1.98, -1.6]) box(M.white, 4.95, 5.18, 0.76, 1.16, z, z + 0.05); box(M.stone, 5.16, 5.19, 0.76, 1.2, -1.96, -1.56); { const a = new THREE.TorusGeometry(0.17, 0.035, 10, 24, Math.PI); put(a, M.quilt, 5.0, 1.0, -1.765, 0, Math.PI / 2); } cushion(M.quilt, 0.2, 0.04, 0.32, 5.06, 0.775, -1.765, { r: 0.018, amp: 0.02, f: 20, seg: 0.02 }); box(M.white, 4.95, 5.19, 1.16, 1.22, -2.0, -1.53);
    for (const z of [-1.87, -1.78, -1.69]) { cyl(M.red, 0.012, 0.025, 0.12, 5.05, 0.82, z); ball(M.cream, 0.014, 5.05, 0.895, z); }
    fern(5.05, 1.2, -1.76, 9, 0.3, M.leaf); for (const y of [0.9, 1.05]) for (const z of [-1.95, -1.58]) ball(M.twig, 0.022, 4.95, y, z);
    solid(4.62, 5.25, -1.5 - DESK, -1.5);
  }, [SR + 1.5, 2.2, Math.PI / 2]); // lưng bàn áp tường cửa sổ, đầu bàn sát tường phải
  officeChair("GheLuoiPhongLamViec", VX - 0.52, -1.45, or(Math.PI / 2, 1.45), M.rubber);
  item("KeSach", () => {
    const x0 = 4.18, x1 = 4.98, z0 = -0.33, z1 = -0.06;
    for (const x of [x0, x0 + 0.42, x1 - 0.025]) box(M.walnut, x, x + 0.025, 0, 1.8, z0, z1); box(M.walnut, x0, x1, 0, 1.8, z1 - 0.012, z1);
    for (let i = 0; i <= 5; i++) { const y = 0.06 + i * 0.343; box(M.walnut, x0, x1, y, y + 0.025, z0, z1); if (i < 5) for (const a of [x0 + 0.04, x0 + 0.46]) row(a, a + 0.32, y + 0.025, z0 + 0.13, 0.17, 0.28, "x", 0.18); }
    cbox(M.blue, 0.12, 0.26, 0.03, 4.5, 1.94, -0.2); cbox(M.navyDark, 0.2, 0.15, 0.02, 4.33, 1.88, -0.16, 0.2); cbox(M.black, 0.13, 0.13, 0.03, 4.72, 1.9, -0.2, 0, 0, 0.78); cyl(M.glass, 0.085, 0.085, 0.015, 4.87, 1.9, -0.18, Math.PI / 2, 0, 0, 32); solid(x0, x1, z0, z1);
  });
  item("QuatBan", () => { box(M.yellowwood, 3.83, 4.15, 0.3, 0.34, -0.4, -0.08); for (const x of [3.86, 4.12]) for (const z of [-0.37, -0.11]) rod(M.yellowwood, 0.015, [x, 0, z], [x, 0.3, z]); cyl(M.white, 0.11, 0.13, 0.05, 3.99, 0.365, -0.24); rod(M.white, 0.02, [3.99, 0.37, -0.22], [3.99, 0.7, -0.22]); bowlFan(M.white, 3.99, 0.75, -0.28, 0.17); solid(3.83, 4.15, -0.4, -0.08); });
  item("GheLuoi", () => {
    const g = new THREE.SphereGeometry(1, 48, 32), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const v = 1 - Math.abs(noise3(x * 2.6 + 5, y * 2.6, z * 2.6) * 2 - 1), k = 1 + (v - 0.6) * 0.09, seat = Math.max(0, y) * Math.max(0, -x) * 0.35; y = y < 0 ? Math.max(y, -0.62) : y * (1 - seat); p.setXYZ(i, x * 0.44 * k * (y < 0 ? 1.04 : 1), (y + 0.62) * 0.36 * k, z * 0.42 * k); }
    let q = mergeVertices(g.deleteAttribute("uv").deleteAttribute("normal")); q.computeVertexNormals(); put(q, M.bean, 4.05, 0, -1.7, 0, -0.6); solid(3.75, 4.35, -2.0, -1.4);
  }, [0.1, 0.1]);
  woodChair("GheQuatHop", 3.2, -2.5, Math.PI + 0.7, () => { soft(M.cream, 0.42, 0.48, 0.12, 0, 0.72, 0.05, 0.055); tube(M.cream, [[-0.08, 0.95, 0.05], [-0.06, 1.01, 0.05], [0.06, 1.01, 0.05], [0.08, 0.95, 0.05]], 0.012, 16); bowlFan(M.grey, 0, 0.73, -0.06, 0.17); });
  item("TuPhongLamViec", () => { // tủ âm tường ngay sau cửa ra vào: vách dày ra tới F, cánh tủ phẳng với mặt vách
    const F = SL, a = -1.12, b = -0.1, m = (a + b) / 2;
    box(M.wall, ST + 0.04, F, 0, H, NB + 0.05, a); box(M.wall, ST + 0.04, F, 0, H, b, -0.05); box(M.wall, ST + 0.04, F, 2.5, H, a, b); // vách quanh tủ
    box(M.redwood, ST + 0.04, F - 0.022, 0, 2.5, a, b); // lòng tủ, thấy qua khe cánh
    for (const [y0, y1, mat] of [[0.02, 0.8, M.cream], [0.806, 1.94, M.cream], [1.946, 2.49, M.white]]) for (const [z0, z1, k] of [[a + 0.006, m - 0.002, -1], [m + 0.002, b - 0.006, 1]]) {
      box(mat, F - 0.02, F, y0, y1, z0, z1); const hy = y0 > 1.9 ? y0 + 0.09 : y0 > 0.5 ? 1.05 : y1 - 0.09, hz = m + k * 0.045; box(M.black, F - 0.002, F + 0.0008, hy - 0.05, hy + 0.05, hz - 0.012, hz + 0.012); // tay nắm khoét chìm
    }
    solid(ST, F, NB + 0.05, -0.05);
  });
  item("DieuHoaPhongLamViec", () => acUnit(0, 2.3, 0), [2.93, -2.45, Math.PI / 2]);
  item("DenTuypPhongLamViec", () => { box(M.white, VX - 0.1, VX - 0.05, 2.3, 2.345, -2.05, -0.85); cyl(M.ceramic, 0.014, 0.014, 1.14, VX - 0.11, 2.32, -1.45, Math.PI / 2); });
  item("MocTreo", () => { box(M.steel, 3.76, 4.1, 1.88, 1.9, -0.056, -0.05); for (let i = 0; i < 6; i++) tube(M.steel, [[3.79 + i * 0.056, 1.89, -0.056], [3.79 + i * 0.056, 1.86, -0.085], [3.79 + i * 0.056, 1.885, -0.1]], 0.004, 8); });
  item("LenGo", () => { // len chân tường gỗ hai phòng ngủ
    const h = 0.085, t = 0.018; for (const [a, b, c, d] of [[SL, VX - 0.05, NB + 0.05, NB + 0.05 + t], [SL, SL + t, NB + 0.05, -1.12], [VX - 0.05 - t, VX - 0.05, NB + 0.05, -0.05], [3.55, VX - 0.05, -0.05 - t, -0.05], [3.7, 3.84, 4.05 - t, 4.05], [4.78, 5.14, 4.05 - t, 4.05], [5.96, 6.5, 4.05 - t, 4.05], [6.5 - t, 6.5, 0.05, 4.05]]) box(M.ash, a, b, 0, h, c, d);
  });
  item("MayHutBui", () => { soft(M.black, 0.24, 0.16, 0.26, 5.11, 0.08, -0.24, 0.05); cyl(M.white, 0.05, 0.05, 0.4, 5.12, 0.38, -0.22); tube(M.white, [[5.12, 0.5, -0.22], [5.12, 0.95, -0.16], [5.12, 1.08, -0.2], [5.12, 1.06, -0.3], [5.12, 0.96, -0.3]], 0.014, 20); }, [VX - 5.3, 0]);

  /* ===== WC ===== */
  const toilet = () => { // lưng ở z=0, mặt về -z
    soft(M.ceramic, 0.4, 0.34, 0.18, 0, 0.6, -0.1, 0.035); soft(M.ceramic, 0.42, 0.035, 0.2, 0, 0.785, -0.1, 0.015); cyl(M.chrome, 0.022, 0.022, 0.012, 0, 0.806, -0.1);
    lathe(M.ceramic, [[0, 0], [0.115, 0], [0.12, 0.02], [0.1, 0.1], [0.105, 0.2], [0.15, 0.3], [0.185, 0.38], [0.19, 0.4], [0.15, 0.405], [0.12, 0.34], [0.05, 0.24], [0, 0.22]], 0, 0, -0.4, 40, 1, 1.32); soft(M.ceramic, 0.26, 0.4, 0.26, 0, 0.21, -0.15, 0.05);
    const ring = new THREE.TorusGeometry(0.155, 0.028, 10, 40); ring.scale(1, 1.32, 0.45); put(ring, M.white, 0, 0.415, -0.4, Math.PI / 2);
    const lid = new THREE.SphereGeometry(1, 32, 16); lid.scale(0.185, 0.24, 0.016); put(lid, M.white, 0, 0.67, -0.235, -0.12); tube(M.steel, [[0.3, 0.75, -0.02], [0.32, 0.4, -0.07], [0.28, 0.18, -0.05], [0.22, 0.3, -0.02]], 0.007, 24); solid(-0.2, 0.2, -0.68, 0);
  };
  const basin = () => { lathe(M.ceramic, [[0, 0.74], [0.08, 0.73], [0.17, 0.78], [0.245, 0.87], [0.255, 0.895], [0.235, 0.9], [0.21, 0.88], [0.14, 0.8], [0.03, 0.775], [0, 0.775]], 0, 0, -0.24, 44, 1, 0.88); lathe(M.ceramic, [[0.11, 0], [0.105, 0.03], [0.075, 0.3], [0.085, 0.6], [0.12, 0.76]], 0, 0, -0.18, 28); cyl(M.chrome, 0.02, 0.02, 0.006, 0, 0.782, -0.24); soft(M.ceramic, 0.34, 0.05, 0.1, 0, 0.88, -0.05, 0.02); cyl(M.chrome, 0.018, 0.022, 0.09, 0, 0.94, -0.06); tube(M.chrome, [[0, 0.96, -0.06], [0, 0.985, -0.1], [0, 0.965, -0.17]], 0.01, 12); box(M.steel, -0.265, 0.265, 1.235, 1.915, -0.02, -0.012); box(M.mirror, -0.25, 0.25, 1.25, 1.9, -0.024, -0.018); box(M.glass, -0.25, 0.25, 1.15, 1.158, -0.13, -0.012); solid(-0.24, 0.24, -0.46, 0); };
  item("BonCauChung", toilet, [4.75, 7.42, 0]); item("LavaboChung", basin, [4.02, 6.15, -Math.PI / 2]);
  item("KeWCChung", () => { for (const y of [1.45, 1.75, 2.0]) box(M.walnut, 4.45, 5.05, y, y + 0.02, 7.3, 7.43); for (const x of [4.45, 5.03]) box(M.walnut, x, x + 0.02, 1.45, 2.02, 7.3, 7.43); bottles(4.5, 4.98, 1.47, 7.36, 0.12, 0.22, "x"); bottles(4.5, 4.98, 1.77, 7.36, 0.1, 0.2, "x"); cushion(M.yellow, 0.34, 0.11, 0.12, 4.75, 2.075, 7.36, { r: 0.04, puff: 0.02, amp: 0.03, f: 12, seg: 0.018 }); });
  item("BonCauNgu", toilet, [5.58, 5.95, -Math.PI / 2]); item("LavaboNgu", basin, [5.58, 5.15, -Math.PI / 2]);
  item("PhongTamKinh", () => {
    box(M.glass, 5.55, 6.4, 0.02, 1.95, 6.44, 6.45); box(M.glass, 6.45, 7.35, 0.02, 1.95, 6.44, 6.45); box(M.steel, 5.55, 7.35, 1.95, 1.98, 6.43, 6.46); rod(M.chrome, 0.012, [6.52, 0.9, 6.4], [6.52, 1.15, 6.4]);
    rod(M.chrome, 0.012, [6.4, 1.0, 7.41], [6.4, 2.1, 7.41]); rod(M.chrome, 0.012, [6.4, 2.1, 7.41], [6.4, 2.1, 7.15]); cyl(M.chrome, 0.1, 0.1, 0.02, 6.4, 2.08, 7.12);
    box(M.red, 6.95, 7.2, 0.18, 0.2, 7.05, 7.3); for (const x of [6.98, 7.17]) for (const z of [7.08, 7.27]) box(M.red, x - 0.015, x + 0.015, 0, 0.18, z - 0.015, z + 0.015);
    cyl(M.white, 0.16, 0.13, 0.5, 7.12, 0.25, 6.2); box(M.black, 6.95, 6.98, 1.7, 1.73, 4.75, 5.35); solid(5.55, 7.35, 6.4, 6.5);
  });

  /* ===== BAN CÔNG & GÓC GIẶT ===== */
  item("CayBanCong", () => {
    const pots = tidy ? [[0.25, -0.75, 0.13, M.clay], [0.25, -1.15, 0.15, M.white], [0.25, -1.55, 0.14, M.yellow], [0.25, -1.96, 0.15, M.clay], [0.62, -1.96, 0.13, M.white], [0.98, -1.96, 0.12, M.clay], [0.62, -1.24, 0.12, M.white]] : [[0.25, -0.75, 0.13, M.clay], [0.3, -1.15, 0.15, M.white], [0.28, -1.6, 0.14, M.yellow], [0.35, -1.95, 0.15, M.clay], [0.72, -1.95, 0.13, M.white], [1.05, -1.95, 0.12, M.clay], [0.65, -1.5, 0.12, M.white]];
    pots.forEach(([x, z, q, m], i) => { pot(m, x, 0, z, q, 0.28); if (i === 3 || i === 5) broad(x, 0.26, z, 9, 0.7, 0.3); else if (i % 2) plant(x, 0.26, z, 0.4, 34, M.leaf, 1.1, 0.2); else fern(x, 0.26, z, 13, 0.42, i ? M.leafLight : M.leaf); });
    lathe(M.ceramic, [[0, 0], [0.12, 0], [0.15, 0.05], [0.155, 0.3], [0.14, 0.31], [0.135, 0.26], [0, 0.26]], 0.98, 0, or(-1.58, -1.52), 36); cyl(M.screen, 0.137, 0.137, 0.004, 0.98, 0.262, or(-1.58, -1.52));
    const zy = or(-1.58, -1.72); soft(M.yellow, 0.36, 0.24, 0.26, 0.62, 0.12, zy, 0.015); box(M.soil, 0.47, 0.77, 0.24, 0.246, zy - 0.1, zy + 0.1); plant(0.62, 0.24, zy, 0.1, 40, M.leafLight, 0.8, 0.5); broad(0.25, 0.3, -0.55, 11, 0.85, 0.42); fern(0.42, 0.24, -0.85, 13, 0.34, M.leaf);
    for (const [x, z, a] of or([[0.96, -0.6, 0], [1.08, -0.6, 0]], [[0.95, -0.95, 0.5], [0.85, -0.6, 0.15]])) { const g = new THREE.SphereGeometry(1, 20, 10); g.scale(0.047, 0.016, 0.13); put(g, M.navyDark, x, 0.017, z, 0, a); const b = new THREE.TorusGeometry(0.046, 0.014, 8, 16, Math.PI); b.scale(1, 0.9, 3); put(b, M.navyDark, x, 0.015, z, 0, a); }
    for (const x of [0.4, 1.1]) { soft(M.white, 0.56, 0.16, 0.18, x, 1.08, -2.07, 0.02); box(M.soil, x - 0.25, x + 0.25, 1.15, 1.163, -2.14, -2.0); for (const k of [-0.2, -0.07, 0.07, 0.2]) plant(x + k, 1.15, -2.07, 0.24, 14, k > 0 ? M.leaf : M.leafLight, 0.9, 0.09); }
    for (let i = 0; i < 9; i++) { const a = R() * 6.283, q = 0.1 + R() * 0.2, h = 1.0 + R() * 0.7, pts = [0, 0.33, 0.66, 1].map((t) => [1.3 + Math.cos(a) * q * t * t, 0.27 + h * t, -1.98 + Math.sin(a) * q * t]); tube(M.twig, pts, 0.005, 10); for (let k = 0; k < 13; k++) { const t = 0.35 + k * 0.05; blade(R() > 0.5 ? M.leaf : M.leafLight, [1.3 + Math.cos(a) * q * t * t, 0.27 + h * t, -1.98 + Math.sin(a) * q * t], R() * 6.283, 0.6, 1.1, 0.1 + R() * 0.05, 0.055, 4); } }
    solid(0.05, 0.5, -2.15, -0.6); solid(0.5, 1.5, -2.15, -1.75);
  });
  item("GianPhoiTuong", () => { for (let i = 0; i < 5; i++) rod(M.white, 0.01, [0.12 + i * 0.07, 2.15, -1.9], [0.12 + i * 0.07, 2.15, -0.5]); for (const z of [-1.6, -0.8]) for (const s of [0, 1]) rod(M.white, 0.012, [0.07, s ? 2.1 : 1.8, z], [0.4, s ? 1.8 : 2.12, z]); });
  item("MayGiat", () => {
    soft(M.white, 0.54, 0.84, 0.56, 2.27, 0.47, -1.84, 0.02); box(M.black, 2.0, 2.54, 0.0, 0.05, -2.12, -1.56);
    lathe(M.steel, [[0.155, 0], [0.205, 0], [0.21, 0.012], [0.19, 0.035], [0.16, 0.03]], 0, 0, 0, 44); const q = parts.get(M.steel).at(-1); q.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(2.26, 0.45, -1.562));
    const d = new THREE.SphereGeometry(0.16, 32, 12, 0, 6.2832, 0, 1.5708); d.scale(1, 0.22, 1); put(d, M.screen, 2.26, 0.45, -1.555, Math.PI / 2);
    box(M.skirt, 2.005, 2.535, 0.725, 0.728, -1.562, -1.557); box(M.screen, 2.24, 2.38, 0.765, 0.845, -1.565, -1.557); cyl(M.chrome, 0.03, 0.034, 0.03, 2.46, 0.805, -1.545, Math.PI / 2); box(M.paper, 2.03, 2.15, 0.77, 0.85, -1.563, -1.557);
    for (const [x0, x1, z0, z1] of [[2.02, 2.3, -1.98, -1.965], [2.02, 2.3, -1.745, -1.73], [2.02, 2.035, -1.98, -1.73], [2.285, 2.3, -1.98, -1.73]]) box(M.white, x0, x1, 0.89, 1.0, z0, z1); cushion(M.blackCloth, 0.23, 0.08, 0.21, 2.16, 0.96, -1.855, { r: 0.035, puff: 0.01, amp: 0.04, f: 16, seg: 0.02 });
    box(M.kraft, 2.32, 2.53, 0.89, 1.03, -2.02, -1.78); cushion(M.sheet, 0.13, 0.19, 0.04, 2.42, 1.1, -1.9, { r: 0.018, puff: 0.01, amp: 0.01, rz: or(0, 0.15) });
    lathe(M.white, [[0, 0.004], [0.15, 0], [0.19, 0.14], [0.2, 0.145], [0.185, 0.14], [0.145, 0.012], [0, 0.012]], 2.33, 0, -1.3, 36); cbox(M.red, 0.2, 0.012, 0.22, 2.35, 0.08, -1.29, 0.5); rod(M.red, 0.013, [2.36, 0.14, -1.37], [2.47, 0.85, -1.48]);
    tube(M.white, [[2.5, 2.52, -0.9], [2.5, 2.52, -1.9], [2.46, 2.52, -2.03], [2.3, 2.52, -2.05], [1.7, 2.52, -2.05]], 0.045, 30);
    solid(1.99, 2.55, -2.12, -1.54);
  });
  item("KeGocGiat", () => {
    // cục nóng trên giá, nan hướng ra cửa
    box(M.white, 1.92, 2.5, 2.0, 2.6, -0.42, -0.1); box(M.screen, 1.96, 2.46, 2.05, 2.56, -0.424, -0.42); for (let i = 0; i <= 7; i++) box(M.white, 1.95, 2.47, 2.045 + i * 0.073, 2.057 + i * 0.073, -0.432, -0.42); for (const x of [2.12, 2.3]) box(M.white, x - 0.008, x + 0.008, 2.05, 2.56, -0.432, -0.42); box(M.trim, 1.88, 2.54, 1.96, 2.0, -0.47, -0.43);
    rod(M.white, 0.012, [1.65, 1.68, -0.55], [2.55, 1.68, -0.55]);
    for (let i = 0; i < 26; i++) { const x = 1.78 + i * 0.026, a = (R() - 0.5) * or(0.02, 0.25); tube(M.chrome, [[x, 1.7, -0.55], [x, 1.665, -0.53], [x, 1.64, -0.55]], 0.0018, 6); tube(M.chrome, [[x, 1.64, -0.55], [x + a * 0.2, 1.55, -0.36], [x + a * 0.2, 1.53, -0.55], [x - a * 0.2, 1.55, -0.74]], 0.0018, 12, true); }
    for (const x of [1.98, 2.5]) for (const z of [-0.42, -0.08]) box(M.white, x - 0.011, x + 0.011, 0, 1.3, z - 0.011, z + 0.011); for (const y of [0.12, 0.42, 0.8, 1.26]) box(M.ash, 1.97, 2.51, y, y + 0.018, -0.43, -0.07);
    const k = []; for (let i = 0; i <= 26; i++) k.push([0.13 + Math.sin((i / 26) * 2.7 + 0.25) * 0.045 + (i % 2) * 0.004, i * 0.0115]); lathe(M.kraft, [[0, 0], ...k, [0.13, 0.29], [0, 0.05]], 2.3, 0.82, -0.25, 40); for (const y of [0.9, 0.97, 1.04]) put(new THREE.TorusGeometry(0.17, 0.008, 6, 40), M.walnut, 2.3, y, -0.25, Math.PI / 2);
    cushion(M.yellow, 0.14, 0.26, 0.07, 2.07, 0.95, -0.36, { r: 0.03, puff: 0.02, amp: 0.015 }); bottles(2.0, 2.24, 1.28, -0.28, 0.15, 0.22, "x"); box(M.blue, 2.3, 2.48, 1.28, 1.42, -0.35, -0.15); box(M.sheet, 2.02, 2.24, 0.44, 0.62, -0.38, -0.12); box(M.white, 2.28, 2.47, 0.44, 0.7, -0.38, -0.12); bottles(2.0, 2.45, 0.14, -0.3, 0.14, 0.24, "x");
    cbox(M.kraft, 0.1, 0.8, 0.45, 1.75, 1.35, -0.5, or(0, 0.05), 0, or(0, -0.08)); for (let i = 0; i < 21; i++) cbox(M.trim, 0.075, 0.006, 0.65, 1.6, 0.98 + i * 0.06, -0.525, 0, 0, 0.7);
    solid(1.95, 2.55, -0.46, -0.05);
  });
  item("BanCongPhoi", () => {
    // tường vàng, dầm trên, lưới an toàn: dây dọc + 4 thanh ngang + lưới xanh
    box(M.balconyWall, VX + 0.05, VX + 0.06, 0, H, -2, -0.05); box(M.balconyWall, 6.79, 6.8, 0, H, -1.95, -0.05); box(M.balconyWall, VX + 0.05, 6.8, 2.42, H, -2.01, -1.91);
    put(new THREE.PlaneGeometry(6.79 - VX - 0.06, 2.36), M.net, (VX + 6.85) / 2, 1.24, -2.015); for (let x = VX + 0.12; x < 6.78; x += 0.085) rod(M.steel, 0.0018, [x, 0.06, -1.99], [x, 2.42, -1.99]); for (const y of [0.75, 1.2, 1.62, 2.05]) rod(M.steel, 0.003, [VX + 0.06, y, -1.985], [6.79, y, -1.985]);
    // giàn phơi chữ X, khớp nhựa kem
    const cx = 6.17, w = 0.32;
    for (const z of [-1.5, -0.95]) { for (const s of [-1, 1]) { rod(M.steel, 0.012, [cx - s * w, 0.03, z], [cx + s * w * 0.95, 1.25, z]); cyl(M.cream, 0.016, 0.018, 0.05, cx - s * w, 0.025, z); cbox(M.cream, 0.035, 0.14, 0.035, cx - s * 0.03, 0.56, z, 0, 0, -s * 0.53); cbox(M.cream, 0.035, 0.14, 0.035, cx + s * 0.04, 0.68, z, 0, 0, -s * 0.53); ball(M.cream, 0.026, cx + s * w * 0.95, 1.25, z); } ball(M.cream, 0.042, cx, 0.62, z, 1, 1, 0.6); }
    for (const s of [-1, 1]) rod(M.steel, 0.011, [cx + s * w * 0.95, 1.25, -1.5], [cx + s * w * 0.95, 1.25, -0.95]); rod(M.steel, 0.009, [cx, 0.62, -1.5], [cx, 0.62, -0.95]);
    tube(M.white, [[cx + 0.05, 0.66, -1.42], [cx + 0.26, 0.68, -1.42], [cx + 0.26, 0.68, -1.07], [cx + 0.05, 0.66, -1.07]], 0.004, 40, true); for (let i = 1; i < 5; i++) rod(M.white, 0.0025, [cx + 0.05, 0.66, -1.42 + i * 0.07], [cx + 0.26, 0.68, -1.42 + i * 0.07]);
    // thùng xốp vàng, bình xịt, xô, bìa các-tông, dép
    soft(M.yellow, 0.33, 0.27, 0.45, 6.615, 0.135, -0.625, 0.02); soft(M.yellow, 0.345, 0.085, 0.465, 6.615, 0.32, -0.625, 0.02); box(M.leafLight, 6.44, 6.79, 0.262, 0.28, -0.856, -0.394); box(M.red, 6.44, 6.79, 0.1, 0.13, -0.856, -0.394);
    cyl(M.white, 0.034, 0.034, 0.18, 6.65, 0.453, -0.5); cyl(M.white, 0.026, 0.026, 0.045, 6.65, 0.565, -0.5); cyl(M.blue, 0.0346, 0.0346, 0.07, 6.65, 0.44, -0.5); if (tidy) { cyl(M.black, 0.032, 0.032, 0.17, 6.65, 0.448, -0.6); cyl(M.white, 0.03, 0.03, 0.05, 6.65, 0.558, -0.6); } else { cyl(M.black, 0.032, 0.032, 0.17, 6.55, 0.395, -0.66, Math.PI / 2, 0, 0.5); cyl(M.white, 0.03, 0.03, 0.05, 6.5, 0.395, -0.76, Math.PI / 2, 0, 0.5); }
    lathe(M.white, [[0, 0], [0.1, 0], [0.14, 0.3], [0.145, 0.3], [0.13, 0.29], [0.095, 0.02], [0, 0.02]], 6.6, 0, -1.15, 6); for (let i = 0; i < 3; i++) (tidy ? cbox(M.kraft, 0.16, 0.05, 0.05, 6.6, 0.27, -1.21 + i * 0.06) : cbox(M.kraft, 0.16, 0.04, 0.06, 6.57 + i * 0.03, 0.29 + i * 0.02, -1.17 + i * 0.04, 0.3, i, 0.4));
    lathe(M.tealCloth, [[0.1, 0], [0.13, 0.24], [0.135, 0.24]], 6.63, 0, -1.5); cbox(M.kraft, 0.02, 0.62, 0.45, VX + 0.17, 0.31, -1.225, 0, 0, 0.12); cbox(M.rail, 0.02, 0.6, 0.4, VX + 0.14, 0.3, -1.225, 0, 0, 0.12);
    for (const [x, z, a] of or([[6.1, -0.34, 0], [6.22, -0.34, 0]], [[6.2, -0.36, 1.35], [6.26, -0.24, 1.45]])) { const g = new THREE.SphereGeometry(1, 20, 10); g.scale(0.047, 0.016, 0.13); put(g, M.black, x, 0.017, z, 0, a); const b = new THREE.TorusGeometry(0.046, 0.014, 8, 16, Math.PI); b.scale(1, 0.9, 4); put(b, M.black, x, 0.015, z, 0, a); }
    solid(5.83, 6.51, -1.52, -0.93); solid(6.44, 6.8, -0.86, -0.39);
  });
  item("CucNongPhoi", () => { // hai cục nóng chồng nhau, gắn tường đông, quạt thổi về tây
    for (const y of [1.45, 2.1]) {
      outdoorAC(0, y, 0); box(M.trim, -0.45, 0.45, y - 0.045, y - 0.01, 0.12, 0.18); box(M.trim, 0.4, 0.44, y - 0.045, y - 0.01, -0.2, 0.18);
      soft(M.white, 0.05, 0.26, 0.12, 0.41, y + 0.19, -0.04, 0.02); box(M.black, 0.4, 0.403, y + 0.43, y + 0.46, -0.05, 0.05); box(M.paper, 0.4, 0.402, y + 0.36, y + 0.5, -0.12, -0.07); box(M.yellow, 0.4, 0.402, y + 0.05, y + 0.08, -0.02, 0.01);
      tube(M.linen, [[0.43, y + 0.14, -0.07], [0.48, y + 0.15, -0.12], [0.47, y + 0.22, -0.18], [0.45, y + 0.3, -0.2]], 0.026, 16); tube(M.rubber, [[0.44, y + 0.2, -0.08], [0.5, y + 0.36, -0.14], [0.46, y + 0.5, -0.19]], 0.005, 14);
    }
    sign("TOSHIBA", "#f2efe9", "#b03a34", 0.16, 0.035, 0.27, 1.92, 0.1515, 0);
  }, [7.13, -1.08, -Math.PI / 2]);

  /* đèn trần (phần nhìn thấy) */
  const lampSpots = [[1.1, 1.2], [2.5, 1.2], [0.93, 4.6], [2.56, 4.6], [4.3, 4.65], [5.1, 2.2], [4.05, -1.4], [4.3, 6.1], [5.65, 5.3], [0.75, -1], [1.93, -1]];
  const lamps = item("DenTran", () => lampSpots.forEach(([x, z]) => { cyl(M.lamp, 0.048, 0.048, 0.008, x, ceilAt(x, z) - 0.006, z, 0, 0, 0, 28); put(new THREE.TorusGeometry(0.056, 0.007, 8, 32), M.white, x, ceilAt(x, z) - 0.004, z, Math.PI / 2); }));

  return { root, ceiling, lamps, lampSpots, colliders, materials: M };
}
