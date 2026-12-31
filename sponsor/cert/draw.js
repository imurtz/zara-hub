/* شهادة شكر وتقدير لرعاة التقويم: رسم الشهادة على مقاس A4 بالعرض (297×210 مم). نفس نص وترتيب شهادة 2026، بزخرفة أدق وفراغ أبيض أوسع */
(function(){
"use strict";
const W = 297, H = 210, G = "#517771", T = "#B9916E", INK = "#4A5553", LT = "#E4E8E7", HL = "#C9D3D1", HD = "Alexandria", BD = "IBM Plex Sans Arabic";
// وحدات زخرفة شهادة السنة الماضية، بحجم أدق: q ربع دائرة · l ورقة · c دائرة
function shape(x, k, r, u) { // r اتجاه الربع/الورقة
  x.beginPath();
  if (k === "c") x.arc(u / 2, u / 2, u / 2, 0, 7);
  else { x.translate(u / 2, u / 2); x.rotate(r * Math.PI / 2); x.translate(-u / 2, -u / 2);
    if (k === "q") { x.moveTo(0, 0); x.lineTo(u, 0); x.arc(0, 0, u, 0, Math.PI / 2); x.closePath(); }
    else { x.moveTo(0, 0); x.lineTo(u * .42, 0); x.arcTo(u, 0, u, u * .58, u * .58); x.lineTo(u, u); x.lineTo(u * .58, u); x.arcTo(0, u, 0, u * .42, u * .58); x.closePath(); } }
}
const PALE = "#DCE4E2", DK = "#324C4B", SAND = "#EFE6DB";
const put = (x, k, r, px, py, u, col, lw) => { x.save(); x.translate(px, py); shape(x, k, r, u); if (lw) { x.strokeStyle = col; x.lineWidth = lw; x.stroke(); } else { x.fillStyle = col; x.fill(); } x.restore(); };
// أوراق كبيرة في زاويتين متقابلتين
function leaves(x) {
  const one = () => { put(x, "l", 1, W - 32, -14, 46, DK); put(x, "l", 1, W - 60, -26, 46, T, .35); put(x, "l", 1, W - 17, 24, 34, SAND); put(x, "l", 1, W - 26, 40, 34, G, .3); put(x, "c", 0, W - 45, 25.5, 3, T); };
  one(); x.save(); x.translate(W, H); x.rotate(Math.PI); x.translate(W, 0); x.scale(.7, .7); x.translate(-W, 0); one(); x.restore();
}
// باترن الحدود: خط القص يمر في منتصف الوحدة الخارجية، ووراها صف كامل للزوائد، فانحراف القص ما يترك خطاً أو طرفاً أبيض
const NX = 55, NY = 39, UX = (W + 5.5) / NX, UY = (H + 5.5) / NY, KIT = [["l", 0, PALE], ["l", 1, 0], ["c", 0, SAND], ["l", 1, PALE], ["q", 0, 0], ["l", 0, T], ["l", 1, PALE], ["c", 0, 0], ["l", 0, SAND], ["l", 1, G], ["q", 2, 0], ["l", 0, PALE]];
function border(x) {
  for (let r = -1; r <= NY; r++) for (let c = -1; c <= NX; c++) {
    const e = Math.min(r, NY - 1 - r, c, NX - 1 - c); if (e > 1) continue; // e: 0 صف القص، 1 الصف الداخلي، -1 الزوائد
    const px = -2.75 + c * UX, py = -2.75 + r * UY; if ((px > W - 68 && py < 80) || (px < 45 && py > H - 58)) continue; // مكان الأوراق الكبيرة
    const inner = e === 1, i = (r === 1 || r === NY - 2) ? c : r, k = KIT[(((inner ? i * 5 + (c > NX / 2 || r > NY / 2 ? 3 : 0) : c + r) % 12) + 12) % 12], z = .45, u = 5.5 - z * 2, soft = (c + r) % 3 ? PALE : "#F3ECE3";
    if (inner) put(x, k[0], k[1], px + z, py + z, u, k[2] || "#A9BBB7", k[2] ? 0 : .24); else put(x, k[0], k[1], px + z, py + z, u, k[2] ? soft : "#CBD6D4", k[2] ? 0 : .2);
  }
}
function text(x, s, y, size, wt, col, fam, cx) { x.font = wt + " " + size + "px '" + (fam || BD) + "'"; x.fillStyle = col; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.direction = "rtl"; x.fillText(s, cx == null ? W / 2 : cx, y); }
// سطر فيه جزء عريض: [[نص، وزن، لون]…]
function rich(x, parts, y, size) {
  const f = w => w + " " + size + "px '" + BD + "'"; let tot = 0; const ws = parts.map(p => { x.font = f(p[1]); const w = x.measureText(p[0]).width; tot += w; return w; });
  let r = W / 2 + tot / 2; x.textAlign = "right"; x.direction = "rtl"; x.textBaseline = "alphabetic";
  parts.forEach((p, i) => { x.font = f(p[1]); x.fillStyle = p[2] || INK; x.fillText(p[0], r, y); r -= ws[i]; });
}
function fit(x, im, cx, cy, bw, bh, al) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(bw / w, bh / h); x.save(); if (al) x.globalCompositeOperation = al; x.drawImage(im, cx - w * k / 2, cy - h * k / 2, w * k, h * k); x.restore(); return [w * k, h * k]; }
function months(x, y, m) { // اثنا عشر شهراً، وشهر الراعي مميّز
  const s = 2.5, g = 6.1, x0 = W / 2 + g * 5.5; 
  for (let i = 0; i < 12; i++) { const on = i + 1 === m, z = on ? 3.5 : s; x.save(); x.translate(x0 - i * g - z / 2, y - z / 2); shape(x, "l", 0, z); if (on) { x.fillStyle = T; x.fill(); } else { x.strokeStyle = "#9FB3AF"; x.lineWidth = .2; x.stroke(); } x.restore(); }
}

// bleed: زوائد القص بالمليمتر حول المقاس النهائي
// d: { year, org, month, logo, brand, sign, seal, title, name, date, ghost }
function draw(cv, d, px, bleed) {
  const b = bleed || 0, k = px / (W + b * 2); cv.width = px; cv.height = Math.round(k * (H + b * 2)); const x = cv.getContext("2d"); x.scale(k, k); x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff"; x.fillRect(0, 0, W + b * 2, H + b * 2); x.translate(b, b); x.save(); x.globalAlpha = .42; border(x); x.restore(); leaves(x);
  if (d.brand) fit(x, d.brand, W / 2, 23.2, 57, 19.5);
  text(x, "شهادة", 47.4, 8.4, 400, G, HD); text(x, "شكر وتقدير", 61.4, 13.2, 500, T, HD); months(x, 71.6, d.month);
  text(x, "تتقدم جمعية العوامية الخيرية بوافر الشكر وعظيم الامتنان إلى", 82.6, 6.1, 500, INK);
  const [lw, lh] = d.box || [78, 26]; if (d.logo) fit(x, d.logo, W / 2, 102, lw, lh); else text(x, d.org || "", 105, 11, 600, G, HD);
  rich(x, [["نظير رعايتهم الكريمة لـ ", 400], ["\"تقويم الجمعية لعام " + d.year + "م\"", 700, G], ["، تقديراً لمبادرتهم السخية", 400]], 127, 5.7);
  text(x, "ودورهم الرائد في دعم مسيرة العمل الخيري، وتعزيز روح التكافل الاجتماعي", 136.4, 5.7, 400, INK);
  text(x, "سائلين المولى عز وجل أن يبارك في جهودهم،", 147.6, 5, 300, "#6B7674"); text(x, "ويجعل ما قدموه في ميزان أعمالهم، وأن يجزيهم خير الجزاء", 155, 5, 300, "#6B7674");
  const RX = 224, LX = 73, y = 169.5, foot = (cx, a, b) => { text(x, a, y, 4.3, 700, "#3C4745", BD, cx); text(x, b, y + 7, 4.5, 400, G, BD, cx); };
  foot(RX, "حرر بتاريخ", d.date || ""); foot(LX, d.title || "", d.name || "");
  const slot = (cx, cy, w, h, t) => { x.save(); x.setLineDash([1.2, 1]); x.lineWidth = .25; x.strokeStyle = T; x.beginPath(); x.roundRect ? x.roundRect(cx - w / 2, cy - h / 2, w, h, 2) : x.rect(cx - w / 2, cy - h / 2, w, h); x.stroke(); x.restore(); text(x, t, cy + 1.2, 3.6, 400, T, BD, cx); };
  if (d.seal) fit(x, d.seal, W / 2, 181, 36, 33, "multiply"); else if (d.ghost) slot(W / 2, 182, 34, 32, "مكان الختم");
  if (d.sign) fit(x, d.sign, LX, 188.5, 42, 18, "multiply"); else if (d.ghost) slot(LX, 188.5, 38, 15, "مكان التوقيع");
}
// الملف يجيب خطوطه بنفسه، فما يتعطل لو كانت الصفحة نسخة قديمة محفوظة في المتصفح
const CSS = "https://fonts.googleapis.com/css2?family=Alexandria:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap";
const sheet = () => new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; l.onload = l.onerror = ok; document.head.appendChild(l); });
const need = () => Promise.all([[HD, 400], [HD, 500], [HD, 600], [BD, 300], [BD, 400], [BD, 500], [BD, 700]].map(f => document.fonts.load(f[1] + " 20px '" + f[0] + "'", "شهادة 2027").then(l => { if (!l.length) throw Error("font"); })));
const fonts = () => need().catch(() => sheet().then(need));
window.CERT = { draw, fonts, W, H, bgs: [] }; // bgs فاضية لأجل نسخة الصفحة السابقة إذا كانت محفوظة في المتصفح
})();
