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

/* ---------- أساليب كاملة: لكل واحد توزيعه الخاص ---------- */
const SAND = "#EFE6DB", MN = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"], CL = "Amiri";
function at(x, s, X, y, size, wt, col, fam, al) { x.font = wt + " " + size + "px '" + (fam || BD) + "'"; x.fillStyle = col; x.textAlign = al || "center"; x.textBaseline = "alphabetic"; x.direction = "rtl"; x.fillText(s, X, y); return x.measureText(s).width; }
function parts(x, ps, X, y, size, fam, al) { const ws = ps.map(p => { x.font = p[1] + " " + size + "px '" + (fam || BD) + "'"; return x.measureText(p[0]).width; }); let r = al === "right" ? X : X + ws.reduce((a, b) => a + b, 0) / 2; ps.forEach((p, i) => { at(x, p[0], r, y, size, p[1], p[2] || INK, fam, "right"); r -= ws[i]; }); }
// نص الشهادة نفسه في كل الأساليب. o: X محور النص، al محاذاته، y أسطره، z مقياسه، f خطه
function body(x, d, o) {
  const X = o.X, al = o.al || "center", z = o.z || 1, f = o.f, [a, b, c, e] = o.y, h = o.lh || 25, w = 78;
  at(x, "تتقدم جمعية العوامية الخيرية بوافر الشكر وعظيم الامتنان إلى", X, a, 6.1 * z, f ? 400 : 500, INK, f, al);
  if (d.logo) { const iw = d.logo.naturalWidth || d.logo.width, ih = d.logo.naturalHeight || d.logo.height, k = Math.min(w / iw, h / ih); fit(x, d.logo, al === "right" ? X - iw * k / 2 : X, b, w, h, "multiply"); } else at(x, d.org || "", X, b + 3, 10, 600, G, HD, al);
  parts(x, [["نظير رعايتهم الكريمة لـ ", 400], ["\"تقويم الجمعية لعام " + d.year + "م\"", 700, G], ["، تقديراً لمبادرتهم السخية", 400]], X, c, 5.7 * z, f, al);
  at(x, "ودورهم الرائد في دعم مسيرة العمل الخيري، وتعزيز روح التكافل الاجتماعي", X, c + 9.2, 5.7 * z, 400, INK, f, al);
  const l = f ? 400 : 300; at(x, "سائلين المولى عز وجل أن يبارك في جهودهم،", X, e, 5 * z, l, "#66726F", f, al); at(x, "ويجعل ما قدموه في ميزان أعمالهم، وأن يجزيهم خير الجزاء", X, e + 7.4, 5 * z, l, "#66726F", f, al);
}
function slotAt(x, cx, cy, w, h, t) { x.save(); x.setLineDash([1.2, 1]); x.lineWidth = .25; x.strokeStyle = T; x.strokeRect(cx - w / 2, cy - h / 2, w, h); x.restore(); at(x, t, cx, cy + 1.2, 3.6, 400, T); }
// date/sign: [محور، سطر] · seal: [محور، منتصف، ارتفاع]
function foot(x, d, o) {
  const two = (p, a, b) => { at(x, a, p[0], p[1], 4.3, 700, "#3C4745", o.f); at(x, b, p[0], p[1] + 7, 4.5, 400, G, o.f); }; two(o.date, "حرر بتاريخ", d.date || ""); two(o.sign, d.title || "", d.name || "");
  const [cx, cy, h] = o.seal, sy = o.sign[1] + 17.5; if (d.seal) fit(x, d.seal, cx, cy, 38, h, "multiply"); else if (d.ghost) slotAt(x, cx, cy, h, h - 2, "مكان الختم");
  if (d.sign) fit(x, d.sign, o.sign[0], sy, 40, 16, "multiply"); else if (d.ghost) slotAt(x, o.sign[0], sy, 38, 14, "مكان التوقيع");
}
const logo = (x, d, cx, cy, w, h, m) => { if (d.brand) fit(x, d.brand, cx, cy, w, h, m); };
const box = (x, l, t, w, h, col) => { x.fillStyle = col; x.fillRect(l, t, w, h); };
function dots(x, cx, y, m, g, on, off) { for (let i = 0; i < 12; i++) { const s = i + 1 === m, z = s ? 3.5 : 2.4; put(x, "l", 0, cx + g * 5.5 - i * g - z / 2, y - z / 2, z, s ? on : off, s ? 0 : .22); } }

function side(x, d) { // لوح جانبي داكن
  const L = 217, c = (L + W) / 2; box(x, L, 0, W - L, H, DK); x.save(); x.beginPath(); x.rect(L, 0, W - L, H); x.clip(); markAt(x, 198, -62, .62, "#55736F", .35); markAt(x, 226, 128, .62, "#55736F", .35); x.restore(); box(x, L - 1.4, 0, 1.4, H, T);
  at(x, "شهادة", c, 80, 9.5, 400, "#E9DCCD", HD); at(x, "شكر", c, 101, 21, 500, "#fff", HD); at(x, "وتقدير", c, 123, 21, 500, "#fff", HD); dots(x, c, 136, d.month, 4.7, "#D9B08A", "#9DB5B1");
  logo(x, d, 176, 30, 57, 19); body(x, d, { X: 204, al: "right", y: [63, 85, 112, 133] }); foot(x, d, { date: [184, 163], seal: [120, 178, 33], sign: [53, 163] });
}
function edit(x, d) { // عنوان كبير وعمود توقيع
  const R0 = 275, L0 = 22; x.translate(0, 5); logo(x, d, L0 + 30, 34, 60, 21); at(x, "شهادة", R0, 30, 9, 400, G, HD, "right"); at(x, "شكر وتقدير", R0, 59, 26, 600, T, HD, "right");
  const g = 1.6, w = (R0 - L0 - g * 11) / 12; for (let i = 0; i < 12; i++) { const on = i + 1 === d.month, l = R0 - w - i * (w + g); box(x, l, on ? 75 : 75.7, w, on ? 2 : .6, on ? G : "#CBD6D4"); if (on) at(x, MN[i], l + w / 2, 83, 4, 500, G); }
  body(x, d, { X: R0, al: "right", y: [102, 123, 151, 172] }); box(x, 97, 95, .25, 88, "#CBD6D4"); foot(x, d, { sign: [57, 101], seal: [57, 148, 33], date: [57, 175] });
}
function calendar(x, d) { // ورقة تقويم بشهر الراعي
  const bg = "#F3F6F5", c = 247, m = d.month || 1; box(x, 0, 0, W, 15, G); for (let i = 0; i < 18; i++) { const q = W / 36 + i * W / 18; x.fillStyle = "#fff"; x.beginPath(); x.arc(q, 9.6, 1.9, 0, 7); x.fill(); x.fillStyle = T; x.fillRect(q - .55, 0, 1.1, 9.8); }
  x.fillStyle = bg; x.beginPath(); x.roundRect(213, 28, 68, 168, 5); x.fill(); at(x, String(m).padStart(2, "0"), c, 57, 25, 300, T, HD); at(x, MN[m - 1], c, 71, 9.5, 500, G, HD); at(x, String(d.year), c, 79, 5.4, 400, "#66726F", HD);
  const f = new Date(Date.UTC(d.year, m - 1, 1)).getUTCDay(), n = new Date(Date.UTC(d.year, m, 0)).getUTCDate(), u = 8, X = i => c + 24 - i * u; "ح ن ث ر خ ج س".split(" ").forEach((t, i) => at(x, t, X(i), 92, 3.7, 700, T)); box(x, 219, 95, 56, .25, "#C6D2D0");
  for (let i = 1; i <= n; i++) { const q = f + i - 1; at(x, String(i), X(q % 7), 102.5 + (q / 7 | 0) * 8, 4, q % 7 === 5 ? 700 : 400, q % 7 === 5 ? G : INK); }
  logo(x, d, 109, 35, 57, 19); parts(x, [["شهادة ", 400, G], ["شكر وتقدير", 500, T]], 109, 63, 13, HD); body(x, d, { X: 109, y: [77, 96, 121, 141], lh: 24 }); foot(x, d, { date: [c, 170], seal: [146, 176, 33], sign: [66, 164] });
}
function star(x, cx, cy, r) { x.beginPath(); for (let i = 0; i < 16; i++) { const q = i * Math.PI / 8, s = i % 2 ? r * .765 : r; x[i ? "lineTo" : "moveTo"](cx + s * Math.cos(q), cy + s * Math.sin(q)); } x.closePath(); }
function classic(x, d) { // كلاسيكي بإطار نجوم ثمانية
  box(x, 0, 0, W, H, "#FCF9F3"); const m = 6, b = 11; x.fillStyle = DK; x.fillRect(m, m, W - m * 2, H - m * 2); x.fillStyle = "#FCF9F3"; x.fillRect(m + b, m + b, W - (m + b) * 2, H - (m + b) * 2);
  const w = W - m * 2 - b, h = H - m * 2 - b, nx = 26, ny = 18, sx = w / nx, sy = h / ny, o = m + b / 2; x.lineWidth = .22; x.strokeStyle = "#D2AE8C";
  const cell = (cx, cy) => { star(x, cx, cy, 4.1); x.stroke(); star(x, cx, cy, 1.7); x.fillStyle = "#D2AE8C"; x.fill(); }; for (let i = 0; i <= nx; i++) { cell(o + i * sx, o); cell(o + i * sx, H - o); } for (let i = 1; i < ny; i++) { cell(o, o + i * sy); cell(W - o, o + i * sy); }
  x.strokeStyle = T; x.lineWidth = .5; x.strokeRect(m + b + 1.6, m + b + 1.6, W - (m + b + 1.6) * 2, H - (m + b + 1.6) * 2); x.lineWidth = .18; x.strokeRect(m + b + 2.8, m + b + 2.8, W - (m + b + 2.8) * 2, H - (m + b + 2.8) * 2);
  logo(x, d, W / 2, 34, 52, 17, "multiply"); at(x, "شهادة شكر وتقدير", W / 2, 61, 18, 700, DK, CL); x.strokeStyle = T; x.lineWidth = .25; x.beginPath(); x.moveTo(W / 2 - 42, 71.5); x.lineTo(W / 2 - 6, 71.5); x.moveTo(W / 2 + 6, 71.5); x.lineTo(W / 2 + 42, 71.5); x.stroke(); star(x, W / 2, 71.5, 3); x.fillStyle = T; x.fill();
  body(x, d, { X: W / 2, y: [84, 101, 122, 141], z: 1.12, f: CL, lh: 22 }); foot(x, d, { date: [222, 158], seal: [W / 2, 170, 30], sign: [75, 158], f: CL });
}
function card(x, d) { // بطاقة بشكل ورقة الشعار على أخضر داكن
  box(x, 0, 0, W, H, DK); markAt(x, 196, -58, .7, "#4B6A66", .4); markAt(x, -78, 92, .7, "#4B6A66", .4);
  const leaf = (q, r) => { x.beginPath(); x.roundRect(q, q, W - q * 2, H - q * 2, [4, r, 4, r]); }; leaf(7.5, 59); x.strokeStyle = "#D2AE8C"; x.lineWidth = .35; x.stroke(); leaf(11, 56); x.fillStyle = "#fff"; x.fill();
  logo(x, d, W / 2, 30, 54, 18); at(x, "شهادة", W / 2, 51, 7.6, 400, G, HD); at(x, "شكر وتقدير", W / 2, 64.5, 12.6, 500, T, HD); dots(x, W / 2, 74, d.month, 6.1, T, "#9FB3AF"); body(x, d, { X: W / 2, y: [85, 103, 125, 144], lh: 23 }); foot(x, d, { date: [217, 162], seal: [W / 2, 176, 30], sign: [82, 162] });
}
function mosaic(x, d) { // فسيفساء كبيرة على اليمين
  const u = H / 8, L = W - u * 2, K = [[DK, "q", 0, G], [SAND, "l", 0, T], [T, "c", 0, SAND], [G, "l", 1, DK], [PALE, "q", 2, G], [DK, "l", 0, T], [G, "q", 1, PALE], [SAND, "c", 0, DK], [T, "l", 1, "#fff"], [PALE, "q", 3, T], [DK, "c", 0, G], [SAND, "q", 0, G], [G, "l", 0, SAND], [T, "q", 2, DK], [PALE, "l", 1, DK], [DK, "q", 1, T]];
  K.forEach((e, i) => { const l = L + i % 2 * u, t = (i / 2 | 0) * u; box(x, l, t, u + .1, u + .1, e[0]); put(x, e[1], e[2], l, t, u, e[3]); });
  const c = 122; logo(x, d, c, 27, 57, 19.5); at(x, "شهادة", c, 50, 8, 400, G, HD); at(x, "شكر وتقدير", c, 64, 13.2, 600, DK, HD); dots(x, c, 74, d.month, 6.1, T, "#9FB3AF"); body(x, d, { X: c, y: [86, 105, 130, 150] }); foot(x, d, { date: [194, 171], seal: [c, 181, 32], sign: [50, 171] });
}
const FULL = [["side", "لوح جانبي", side], ["edit", "عنوان كبير", edit], ["calendar", "ورقة تقويم", calendar], ["classic", "كلاسيكي", classic], ["card", "بطاقة خضراء", card], ["mosaic", "فسيفساء", mosaic]];
// d: { year, org, month, logo, brand, sign, seal, title, name, date, ghost }
function draw(cv, d, px) {
  cv.width = px; cv.height = Math.round(px * H / W); const x = cv.getContext("2d"), k = px / W; x.scale(k, k); x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); const full = FULL.find(b => b[0] === d.bg); if (full) { x.save(); full[2](x, d); x.restore(); return; } back(x, d.bg);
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
const bgs = BGS.concat(FULL).map(b => [b[0], b[1]]);
// الملف يجيب خطوطه بنفسه، فما يتعطل لو كانت الصفحة نسخة قديمة محفوظة في المتصفح
const CSS = "https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Alexandria:wght@400;500;600&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap";
const sheet = () => new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; l.onload = l.onerror = ok; document.head.appendChild(l); });
const face = f => document.fonts.load(f[1] + " 20px '" + f[0] + "'", "شهادة 2027").then(l => { if (!l.length) throw Error("font"); });
const need = () => Promise.all([[HD, 400], [HD, 500], [HD, 600], [BD, 300], [BD, 400], [BD, 500], [BD, 700]].map(face)), extra = () => Promise.all([[CL, 400], [CL, 700]].map(face));
async function fonts() { // خط الأميري للكلاسيكي فقط: إذا ما وصل يختفي هذا التصميم وحده
  try { await Promise.all([need(), extra()]); return; } catch (e) { await sheet(); }
  await need(); await extra().catch(() => { const i = bgs.findIndex(b => b[0] === "classic"); if (i > -1) bgs.splice(i, 1); });
}
window.CERT = { draw, fonts, W, H, bgs };
})();
