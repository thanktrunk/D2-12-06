// Gộp dev.html + apartment.js + materials.js + light.js thành index.html mở được bằng cách bấm đúp (file://).
// Chạy lại sau khi sửa mã: node build.mjs
import { readFileSync, writeFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error(`Cần đúng một chỗ khớp: ${a}`); return s.replace(a, () => b); };
const dataUrl = (js) => "data:text/javascript;charset=utf-8;base64," + Buffer.from(js).toString("base64");

const materials = dataUrl(read("materials.js"));
const apartment = dataUrl(swap(read("apartment.js"), '"./materials.js"', '"app/materials"'));
let html = swap(swap(read("dev.html"), '"./apartment.js"', '"app/apartment"'), '"./light.js"', '"app/light"');
html = swap(html, '{ "imports": {', `{ "imports": {\n  "app/materials": "${materials}",\n  "app/apartment": "${apartment}",\n  "app/light": "${dataUrl(read("light.js"))}",`);
html = swap(html, "<head>", "<head>\n<!-- File sinh tự động bởi build.mjs; sửa dev.html, apartment.js, materials.js, light.js -->");
writeFileSync(new URL("index.html", import.meta.url), html);
console.log("Đã ghi index.html", (html.length / 1024).toFixed(0) + " KB");
