/* شهادة شكر وتقدير لرعاة التقويم: رسم الشهادة على مقاس A4 بالعرض (297×210 مم). نفس نص وترتيب شهادة 2026، بزخرفة أدق وفراغ أبيض أوسع */
(function(){
"use strict";
const MARK_D=["M139.04,66.65v48.64c0,1,.4,1.96,1.11,2.67l32.68,32.67c2.27,2.27,6.14.85,6.43-2.34,1.7-18.76,2.04-66.25-34.69-84.99-2.53-1.29-5.53.51-5.53,3.35", "M151.01,172.45l-32.68-32.68c-.71-.71-1.67-1.11-2.67-1.11h-48.64c-2.84,0-4.64,3-3.35,5.53,18.75,36.72,66.23,36.38,84.99,34.69,3.19-.29,4.61-4.16,2.34-6.43", "M104.96,56.18h-44.64c-2.09,0-3.78,1.69-3.78,3.77v44.64c0,2.08,1.69,3.77,3.78,3.77h44.64c2.08,0,3.77-1.69,3.77-3.77v-44.64c0-2.08-1.69-3.77-3.77-3.77", "M126.32,2.65C96.39-.9,60.04-.16,14.02.77l-9.36.19c-2.03.04-3.66,1.67-3.7,3.7l-.19,9.36C0,51.89-.63,83.22,1.14,109.8c.38,5.72.87,11.22,1.5,16.52,4.07,34.36,13.56,57.16,30.76,73.91,18.96,18.47,46.92,29.08,91.34,33.17,18.58,1.71,40.03,2.28,64.91,1.82,10.09-.19,20.73-.55,31.98-1.08l8.51-.4c1.95-.09,3.5-1.65,3.6-3.59l.4-8.51c.15-3.16.28-6.27.4-9.33.08-2.14-1.63-3.92-3.77-3.92h-22.35v.03c-51.57,1.93-88.64-.01-115.1-6.44-18.7-4.54-32.11-11.32-41.59-20.55-10.3-10.03-16.59-23.67-20.35-41.39-5.67-26.74-5.56-62.75-4.67-109.62.04-2.03,1.68-3.67,3.71-3.71,77.91-1.48,125.84-.82,151,25.02,19.17,19.68,27.76,56.26,27.71,122.02,0,2.08,1.69,3.78,3.77,3.78h18.69c2.09,0,3.78-1.7,3.78-3.78.02-74.21-10.64-115.19-35.14-140.34-16.75-17.2-39.54-26.68-73.91-30.76"];
const W = 297, H = 210, G = "#517771", T = "#B9916E", INK = "#4A5553", LT = "#E4E8E7", HL = "#C9D3D1", HD = "Alexandria", BD = "IBM Plex Sans Arabic";
// وحدات زخرفة شهادة السنة الماضية، بحجم أدق: q ربع دائرة · l ورقة · c دائرة
function shape(x, k, r, u) { // r اتجاه الربع/الورقة
  x.beginPath();
  if (k === "c") x.arc(u / 2, u / 2, u / 2, 0, 7);
  else { x.translate(u / 2, u / 2); x.rotate(r * Math.PI / 2); x.translate(-u / 2, -u / 2);
    if (k === "q") { x.moveTo(0, 0); x.lineTo(u, 0); x.arc(0, 0, u, 0, Math.PI / 2); x.closePath(); }
    else { x.moveTo(0, 0); x.lineTo(u * .42, 0); x.arcTo(u, 0, u, u * .58, u * .58); x.lineTo(u, u); x.lineTo(u * .58, u); x.arcTo(0, u, 0, u * .42, u * .58); x.closePath(); } }
}
// [عمود من الحافة، صف، شكل، اتجاه، لون] — الصف السالب من تحت
const U = 11.4, ORN = [
  [0, 0, "q", 1, G], [1, 0, "l", 0, T], [2, 0, "q", 1, LT], [3, 0, "l", 1, 0], [4, 0, "c", 0, 0],
  [0, 1, "l", 1, LT], [1, 1, "c", 0, 0], [0, 2, "c", 0, G], [0, 3, "l", 0, 0], [0, 4, "q", 1, 0],
  [0, -1, "l", 1, G], [1, -1, "q", 2, LT], [2, -1, "l", 0, T], [3, -1, "c", 0, 0], [4, -1, "l", 1, 0],
  [0, -2, "q", 2, T], [1, -2, "l", 1, 0], [0, -3, "c", 0, LT], [0, -4, "l", 0, 0], [0, -5, "q", 2, 0]];
function ornaments(x) {
  for (const side of [0, 1]) { x.save(); if (!side) { x.translate(W, 0); x.scale(-1, 1); }
    for (const [c, r, k, d, col] of ORN) { x.save(); x.translate(c * U, r < 0 ? H + r * U : r * U);
      const pad = col ? 0 : .25; if (pad) { x.translate(pad, pad); } shape(x, k, d, U - pad * 2);
      if (col) { x.fillStyle = col; x.fill(); } else { x.strokeStyle = HL; x.lineWidth = .22; x.stroke(); } x.restore(); }
    x.restore(); }
}
const mark = MARK_D.map(d => new Path2D(d)), PALE = "#DCE4E2", DK = "#324C4B";
function markAt(x, tx, ty, k, col, lw, rot) { x.save(); x.translate(tx, ty); if (rot) x.rotate(rot); x.scale(k, k); x.strokeStyle = col; x.lineWidth = lw / k; mark.forEach(m => x.stroke(m)); x.restore(); }
const ring = (x, cx, cy, r, col, lw) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); };
const both = (x, f, k) => { f(x); x.save(); x.translate(W, H); x.rotate(Math.PI); if (k) { x.translate(W, 0); x.scale(k, k); x.translate(-W, 0); } f(x); x.restore(); }; // زاويتان متقابلتان
const mirror = (x, f) => { f(x); x.save(); x.translate(W, 0); x.scale(-1, 1); f(x); x.restore(); };
const put = (x, k, r, px, py, u, col, lw) => { x.save(); x.translate(px, py); shape(x, k, r, u); if (lw) { x.strokeStyle = col; x.lineWidth = lw; x.stroke(); } else { x.fillStyle = col; x.fill(); } x.restore(); };
function lines(x) { markAt(x, 214, -46, .62, PALE, .3); markAt(x, -80, 112, .62, PALE, .3); x.fillStyle = T; x.fillRect(W - 1.6, 84, 1.6, 42); x.fillStyle = G; x.fillRect(0, 84, 1.6, 42); }
function frame(x) { // إطار مزدوج رفيع ينفتح عند الزوايا على ورقة الشعار
  const m = 5.5, n = 7.9, c = 13;
  x.lineCap = "round"; for (const [q, col, lw] of [[m, G, .45], [n, T, .22]]) { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); const e = m + c + 3; x.moveTo(e, q); x.lineTo(W - e, q); x.moveTo(e, H - q); x.lineTo(W - e, H - q); x.moveTo(q, e); x.lineTo(q, H - e); x.moveTo(W - q, e); x.lineTo(W - q, H - e); x.stroke(); }
  mirror(x, y => { put(y, "l", 0, m, m, c, G, .45); put(y, "l", 0, m + 3, m + 3, c - 6, T); put(y, "l", 1, m, H - m - c, c, G, .45); put(y, "l", 1, m + 3, H - m - c + 3, c - 6, T); });
}
function arcs(x) { both(x, y => { for (let i = 0; i < 9; i++) ring(y, W, 0, 20 + i * 5.2, i % 3 === 1 ? "#DCC5AF" : "#CBD8D5", .28); y.beginPath(); y.arc(W, 0, 15, 0, 7); y.fillStyle = G; y.fill(); y.beginPath(); y.arc(W - 36.2 * Math.cos(.62), 36.2 * Math.sin(.62), 1.7, 0, 7); y.fillStyle = T; y.fill(); y.beginPath(); y.arc(W - 51.4 * Math.cos(1.12), 51.4 * Math.sin(1.12), 1.1, 0, 7); y.fillStyle = G; y.fill(); }, .7); }
function bands(x) { // شريط زخرفة نحيف فوق وتحت
  const u = W / 44, K = [["l", 0, G], ["q", 1, PALE], ["c", 0, 0], ["l", 1, T], ["q", 3, 0], ["l", 0, PALE], ["c", 0, G], ["l", 1, 0]];
  both(x, y => { for (let i = 0; i < 44; i++) { const e = K[(i < 22 ? i : 43 - i) % K.length], z = e[2] ? 0 : .2; put(y, e[0], e[1], i * u + z, z, u - z * 2, e[2] || "#B9C7C4", e[2] ? 0 : .22); } });
  x.strokeStyle = T; x.lineWidth = .2; x.beginPath(); for (const q of [u + 2, H - u - 2]) { x.moveTo(14, q); x.lineTo(W - 14, q); } x.stroke();
}
function leaves(x) { // أوراق كبيرة هادئة في زاويتين
  both(x, y => { put(y, "l", 1, W - 32, -14, 46, DK); put(y, "l", 1, W - 60, -26, 46, T, .35); put(y, "l", 1, W - 17, 24, 34, "#EFE6DB"); put(y, "l", 1, W - 26, 40, 34, G, .3); put(y, "c", 0, W - 45, 25.5, 3, T); }, .7);
}
const BGS = [["corners", "زخرفة الزوايا", ornaments], ["lines", "خطوط الشعار", lines], ["frame", "إطار رفيع", frame], ["arcs", "أقواس", arcs], ["bands", "شريط علوي وسفلي", bands], ["leaves", "أوراق كبيرة", leaves]];
const back = (x, k) => { x.save(); (BGS.find(b => b[0] === k) || BGS[0])[2](x); x.restore(); };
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
// d: { year, org, month, logo, brand, sign, seal, title, name, date, ghost }
function draw(cv, d, px) {
  cv.width = px; cv.height = Math.round(px * H / W); const x = cv.getContext("2d"), k = px / W; x.scale(k, k); x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); back(x, d.bg);
  if (d.brand) fit(x, d.brand, W / 2, 23.2, 57, 19.5);
  text(x, "شهادة", 47.4, 8.4, 400, G, HD); text(x, "شكر وتقدير", 61.4, 13.2, 500, T, HD); months(x, 71.6, d.month);
  text(x, "تتقدم جمعية العوامية الخيرية بوافر الشكر وعظيم الامتنان إلى", 82.6, 6.1, 500, INK);
  if (d.logo) fit(x, d.logo, W / 2, 102, 78, 26); else text(x, d.org || "", 105, 11, 600, G, HD);
  rich(x, [["نظير رعايتهم الكريمة لـ ", 400], ["\"تقويم الجمعية لعام " + d.year + "م\"", 700, G], ["، تقديراً لمبادرتهم السخية", 400]], 127, 5.7);
  text(x, "ودورهم الرائد في دعم مسيرة العمل الخيري، وتعزيز روح التكافل الاجتماعي", 136.4, 5.7, 400, INK);
  text(x, "سائلين المولى عز وجل أن يبارك في جهودهم،", 147.6, 5, 300, "#6B7674"); text(x, "ويجعل ما قدموه في ميزان أعمالهم، وأن يجزيهم خير الجزاء", 155, 5, 300, "#6B7674");
  const RX = 224, LX = 73, y = 169.5, foot = (cx, a, b) => { text(x, a, y, 4.3, 700, "#3C4745", BD, cx); text(x, b, y + 7, 4.5, 400, G, BD, cx); };
  foot(RX, "حرر بتاريخ", d.date || ""); foot(LX, d.title || "", d.name || "");
  const slot = (cx, cy, w, h, t) => { x.save(); x.setLineDash([1.2, 1]); x.lineWidth = .25; x.strokeStyle = T; x.beginPath(); x.roundRect ? x.roundRect(cx - w / 2, cy - h / 2, w, h, 2) : x.rect(cx - w / 2, cy - h / 2, w, h); x.stroke(); x.restore(); text(x, t, cy + 1.2, 3.6, 400, T, BD, cx); };
  if (d.seal) fit(x, d.seal, W / 2, 181, 36, 33, "multiply"); else if (d.ghost) slot(W / 2, 182, 34, 32, "مكان الختم");
  if (d.sign) fit(x, d.sign, LX, 188.5, 42, 18, "multiply"); else if (d.ghost) slot(LX, 188.5, 38, 15, "مكان التوقيع");
}
const fonts = () => Promise.all([[HD, 400], [HD, 500], [HD, 600], [BD, 300], [BD, 400], [BD, 500], [BD, 700]].map(f => document.fonts.load(f[1] + " 20px '" + f[0] + "'", "شهادة 2027").then(l => { if (!l.length) throw Error("font"); })));
window.CERT = { draw, fonts, W, H, bgs: BGS.map(b => [b[0], b[1]]) };
})();
