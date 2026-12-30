"use strict";
/* إخراج الورقة بثلاث صيغ من نفس الشبكة (48 عمود). كل القياسات بالنقاط (pt). */
const FN = '"IBM Plex Sans Arabic"', ORG = ["جمعية العوامية الخيرية للخدمات الاجتماعية", "مسجلة بالمركز الوطني لتنمية القطاع غير الربحي برقم 11"], ORGE = ["Awamia Social Services Charity Association", "Registered with the National Center for", "Non-Profit Sector Development, No. 11"];
const CL = { s: ["B8906E", "FFFFFF"], h: ["517771", "FFFFFF"], l: ["E3EDEA", "1F3A36"], v: ["FFFFFF", "1F2E2D"], n: ["FFFFFF", "1F2E2D"], t: ["F8EFE6", "6B4322"] }, LINE = "9DB3AE", bold = k => k === "s" || k === "h" || k === "l" || k === "t";
const mc = document.createElement("canvas").getContext("2d");
const FS = 9.2, LH = 13.6, PX = 4, PY = 3.2;
const font = (k, z) => (bold(k) ? 600 : 400) + " " + (z || FS) + "px " + FN;
function wrap(t, w, ft) {
  mc.font = ft; const out = [];
  String(t).split("\n").forEach(par => {
    let ln = ""; par.split(/( +)/).forEach(x => {
      if (mc.measureText(ln + x).width <= w) { ln += x; return; }
      if (ln.trim()) out.push(ln.trim()); ln = x.trimStart();
      while (ln && mc.measureText(ln).width > w) { let i = ln.length; while (i > 1 && mc.measureText(ln.slice(0, i)).width > w) i--; out.push(ln.slice(0, i)); ln = ln.slice(i); }
    }); out.push(ln.trim());
  }); return out;
}
function measure(row, W) { // أسطر كل خلية وارتفاع السطر
  let h = 0; row.forEach(c => { const o = c[3]; o.lines = wrap(c[0], W * c[1] / 48 - 2 * PX, font(c[2])); h = Math.max(h, o.lines.length * LH + 2 * PY, o.min || 0); }); return Math.max(h, 20);
}
const geo = doc => doc.portrait ? { PW: 595.28, PH: 841.89, W: 595.28 - 56 } : { PW: 841.89, PH: 595.28, W: 841.89 - 56 };
const M = 28, HEAD = 74, FOOT = 24;
let logoP; const logo = () => logoP = logoP || new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { logoP = null; ok(null); }; i.src = "/labels/logo.png"; });
const ready = () => Promise.all([400, 600, 700].map(w => document.fonts.load(w + " 20px " + FN, "ابجد 123 ABC")));

/* ---------- PDF ---------- */
async function pages(F, d) {
  await ready(); const lg = await logo(), doc = F.doc(d), G = geo(doc); let z = 1;
  if (doc.fit) for (; z > .74; z -= .02) { const w = G.PW / z - 2 * M; let t = HEAD + 6; doc.blocks.forEach(b => { b.forEach(r => t += measure(r, w)); t += 8; }); if (t - 8 <= G.PH / z - 2 * M - FOOT + 8) break; } // تصغير بسيط عشان تطلع في صفحة واحدة
  const PW = G.PW / z, PH = G.PH / z, W = PW - 2 * M, K = 2480 / 595.28 * z, out = []; let c, g, y;
  const tx = (s, x, yy, ft, col, al) => { g.font = ft; g.fillStyle = "#" + col; g.textAlign = al; g.fillText(s, x, yy); };
  function page() {
    c = document.createElement("canvas"); c.width = Math.round(PW * K); c.height = Math.round(PH * K); g = c.getContext("2d"); g.scale(K, K); g.fillStyle = "#fff"; g.fillRect(0, 0, PW, PH); g.textBaseline = "middle"; g.direction = "rtl"; out.push(c); y = M;
    if (out.length === 1) {
      tx(ORG[0], PW - M, y + 12, "700 11px " + FN, "324C4B", "right"); tx(ORG[1], PW - M, y + 28, "400 8.6px " + FN, "4A5F5C", "right");
      if (lg) { const h = 50, w = h * lg.naturalWidth / lg.naturalHeight; g.drawImage(lg, PW / 2 - w / 2, y - 4, w, h); }
      g.direction = "ltr"; ORGE.forEach((s, i) => tx(s, M, y + 11 + i * 12, (i ? 400 : 600) + " " + (i ? 7.6 : 8.6) + "px " + FN, "4A5F5C", "left")); g.direction = "rtl";
      tx(F.title, PW / 2, y + 62, "700 15px " + FN, "324C4B", "center"); y += HEAD + 6;
    }
  }
  const end = PH - M - FOOT + 8;
  function row(r, h) {
    let x = PW - M; r.forEach(q => { const w = W * q[1] / 48, k = CL[q[2]], o = q[3], cx = x - w; g.fillStyle = "#" + k[0]; g.fillRect(cx, y, w, h); g.lineWidth = .6; g.strokeStyle = "#" + LINE; g.strokeRect(cx, y, w, h);
      const al = o.al === "r" ? "right" : "center", px = al === "right" ? x - PX : cx + w / 2, y0 = o.long ? y + PY + LH / 2 : y + h / 2 - (o.lines.length - 1) * LH / 2; o.lines.forEach((s, i) => tx(s, px, y0 + i * LH + .6, font(q[2]), k[1], al)); x = cx; }); y += h;
  }
  page();
  doc.blocks.forEach(b => {
    if (!Array.isArray(b)) { const l = wrap(b.text, W, "500 9px " + FN); if (y + l.length * 13 > end) page(); l.forEach(s => { tx(s, PW / 2, y + 6, "500 9px " + FN, "6B4322", "center"); y += 13; }); y += 5; return; }
    const hs = b.map(r => measure(r, W)), all = hs.reduce((a, x) => a + x, 0);
    if (b.keep && y + all > end && all < end - M) page();
    b.forEach((r, i) => {
      const o = r[0][3]; let h = hs[i];
      if (o.long) { // النص الطويل يكمل في الصفحة اللي بعدها
        let rest = o.lines; for (;;) { const fit = Math.floor((end - y - 2 * PY) / LH); if (y + h <= end) { row([[r[0][0], 48, "v", Object.assign({}, o, { lines: rest })]], h); break; } if (fit < 3 || rest.length <= 1) { page(); continue; } if (rest.length <= fit) { row([[r[0][0], 48, "v", Object.assign({}, o, { lines: rest })]], end - y); break; } row([[r[0][0], 48, "v", Object.assign({}, o, { lines: rest.slice(0, fit) })]], fit * LH + 2 * PY); rest = rest.slice(fit); h = Math.max(20, rest.length * LH + 2 * PY); page(); } return;
      }
      if (h > end - M) { const mx = Math.floor((end - M - 2 * PY) / LH), n = Math.max(...r.map(q => q[3].lines.length)); for (let a = 0; a < n; a += mx) { const part = r.map(q => [q[0], q[1], q[2], Object.assign({}, q[3], { lines: q[3].lines.slice(a, a + mx) })]), ph = Math.max(20, Math.min(mx, n - a) * LH + 2 * PY); if (y + ph > end) page(); row(part, ph); } return; }
      const nx = r[0][2] === "s" && b[i + 1] ? (b[i + 1][0][3].long ? 50 : hs[i + 1]) : 0; if (y + h + nx > end && y > M + 1) page(); row(r, h);
    }); y += 8;
  });
  out.forEach((q, i) => { g = q.getContext("2d"); tx(F.title + (F.name(d) ? " · " + F.name(d) : ""), PW - M, PH - 20, "400 7.6px " + FN, "5F6E6C", "right"); tx(`صفحة ${i + 1} من ${out.length}`, M, PH - 20, "400 7.6px " + FN, "5F6E6C", "left"); });
  return { cv: out, PW: G.PW, PH: G.PH };
}
const canvasBytes = cv => new Promise((ok, no) => cv.toBlob(b => b ? b.arrayBuffer().then(x => ok(new Uint8Array(x)), no) : no(Error("canvas")), "image/jpeg", .92));
async function toPDF(F, d) {
  const P = await pages(F, d), parts = [], off = [], en = new TextEncoder(); let len = 0; const add = x => { if (typeof x === "string") x = en.encode(x); parts.push(x); len += x.length; }, n = P.cv.length;
  const obj = (i, a, bin, z) => { off[i] = len; add(i + " 0 obj" + a); if (bin) { add("stream\n"); add(bin); add("\nendstream"); } add("endobj\n"); };
  add("%PDF-1.4\n"); obj(1, "<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</Direction/R2L>>>>"); obj(2, `<</Type/Pages/Kids[${P.cv.map((_, i) => 3 + i * 3 + " 0 R").join(" ")}]/Count ${n}>>`);
  for (let i = 0; i < n; i++) { const a = 3 + i * 3, b = await canvasBytes(P.cv[i]), q = `q ${P.PW} 0 0 ${P.PH} 0 0 cm /I Do Q`;
    obj(a, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${P.PW} ${P.PH}]/Resources<</XObject<</I ${a + 1} 0 R>>>>/Contents ${a + 2} 0 R>>`); obj(a + 1, `<</Type/XObject/Subtype/Image/Width ${P.cv[i].width}/Height ${P.cv[i].height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>`, b); obj(a + 2, `<</Length ${q.length}>>`, en.encode(q)); }
  const x = len, T = 3 + n * 3; add(`xref\n0 ${T}\n0000000000 65535 f \n` + off.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer<</Size ${T}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

/* ---------- ZIP بسيط (بدون مكتبات) ---------- */
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function zip(files, type) {
  const en = new TextEncoder(), out = [], cen = []; let off = 0;
  for (const [name, data] of files) {
    const b = typeof data === "string" ? en.encode(data) : data, nm = en.encode(name); let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
    const h = (sig, extra) => { const v = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const w2 = x => { v.setUint16(p, x, true); p += 2; }, w4 = x => { v.setUint32(p, x, true); p += 4; }; w4(sig); if (extra) w2(20); w2(20); w2(0x800); w2(0); w2(0); w2(0x5C21); w4(c); w4(b.length); w4(b.length); w2(nm.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(off); } return new Uint8Array(v.buffer); };
    const l = h(0x04034b50); cen.push(h(0x02014b50, 1), nm); out.push(l, nm, b); off += l.length + nm.length + b.length;
  }
  const cs = cen.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...out, ...cen, new Uint8Array(e.buffer)], { type });
}
const X = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NSR = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", PKR = "http://schemas.openxmlformats.org/package/2006/relationships", CT = "http://schemas.openxmlformats.org/package/2006/content-types";
const rels = l => XH + `<Relationships xmlns="${PKR}">` + l.map((r, i) => `<Relationship Id="rId${i + 1}" Type="${NSR}/${r[0]}" Target="${r[1]}"/>`).join("") + "</Relationships>";
async function logoBytes() { const r = await fetch("/labels/logo.png"); if (!r.ok) throw Error("net"); return new Uint8Array(await r.arrayBuffer()); }
const pic = (cx, cy, ns) => `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>`;

/* ---------- Word ---------- */
async function toDOCX(F, d) {
  await ready(); const lb = await logoBytes(), lg = await logo(), doc = F.doc(d), { PW, PH, W } = geo(doc), tw = x => Math.round(x * 20), col = tw(W / 48), full = col * 48;
  const run = (t, o) => o.ltr ? run1(t, o) : String(t).split(/(\d+(?:\/\d+)+)/).map((x, i) => x && run1(x, i % 2 ? Object.assign({}, o, { ltr: 1 }) : o)).join(""), zf = doc.fit ? 15 : 18, mh = doc.fit ? 14 : 20;
  const run1 = (t, o) => `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${o.b ? "<w:b/><w:bCs/>" : ""}<w:color w:val="${o.c}"/><w:sz w:val="${o.z}"/><w:szCs w:val="${o.z}"/>${o.ltr ? "" : "<w:rtl/>"}</w:rPr>` + String(t).split("\n").map((s, i) => (i ? "<w:br/>" : "") + `<w:t xml:space="preserve">${X(s)}</w:t>`).join("") + "</w:r>";
  // «start» = يمين في الفقرة العربية
  const para = (inner, al, o) => `<w:p><w:pPr>${o && o.next ? "<w:keepNext/>" : ""}${o && o.ltr ? "" : "<w:bidi/>"}<w:spacing w:before="0" w:after="${(o && o.after) || 0}"/><w:jc w:val="${al}"/></w:pPr>${inner}</w:p>`;
  const cell = (q, next) => { const k = CL[q[2]], o = q[3]; return `<w:tc><w:tcPr><w:tcW w:w="${col * q[1]}" w:type="dxa"/>${q[1] > 1 ? `<w:gridSpan w:val="${q[1]}"/>` : ""}<w:shd w:val="clear" w:color="auto" w:fill="${k[0]}"/><w:vAlign w:val="${o.long ? "top" : "center"}"/></w:tcPr>${para(q[0] === "" ? "" : run(q[0], { b: bold(q[2]), c: k[1], z: zf }), o.al === "r" ? "left" : "center", { next })}</w:tc>`; };
  const grid = "<w:tblGrid>" + `<w:gridCol w:w="${col}"/>`.repeat(48) + "</w:tblGrid>", side = (n, v) => `<w:${n} w:val="${v}" w:sz="4" w:space="0" w:color="${LINE}"/>`;
  const table = (rows, v) => `<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="${full}" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(n => side(n, v)).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr>${grid}${rows}</w:tbl>`;
  const h = 50 * 12700, w = Math.round(h * (lg ? lg.naturalWidth / lg.naturalHeight : 2.4));
  const img = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="1" name="logo" descr="شعار الجمعية"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">${pic(w, h)}</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  const hc = (n, inner) => `<w:tc><w:tcPr><w:tcW w:w="${col * n}" w:type="dxa"/><w:gridSpan w:val="${n}"/><w:vAlign w:val="center"/></w:tcPr>${inner}</w:tc>`;
  let body = table("<w:tr>" + hc(18, para(run(ORG[0], { b: 1, c: "324C4B", z: 20 }), "left") + para(run(ORG[1], { c: "4A5F5C", z: 15 }), "left")) + hc(13, para(img, "center")) + hc(17, ORGE.map((s, i) => para(run(s, { b: !i, c: "4A5F5C", z: i ? 14 : 16, ltr: 1 }), "left", { ltr: 1 })).join("")) + "</w:tr>", "nil") + para(run(F.title, { b: 1, c: "324C4B", z: 30 }), "center", { after: 100 });
  doc.blocks.forEach(b => {
    if (!Array.isArray(b)) { body += para(run(b.text, { c: "6B4322", z: 18 }), "center", { after: 100 }); return; }
    body += table(b.map((r, i) => { const hh = measure(r, W), o = r[0][3]; return `<w:tr><w:trPr>${o.long ? "" : "<w:cantSplit/>"}<w:trHeight w:val="${tw(o.long ? o.min || mh : Math.max(mh, ...r.map(q => (q[3].min || 0) * mh / 20)))}" w:hRule="atLeast"/></w:trPr>${r.map(q => cell(q, i < b.length - 1 && (r[0][2] === "s" || b.keep))).join("")}</w:tr>`; }).join(""), "single") + `<w:p><w:pPr><w:bidi/><w:spacing w:before="0" w:after="0" w:line="${doc.fit ? 90 : 160}" w:lineRule="exact"/></w:pPr></w:p>`;
  });
  const NS = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="${NSR}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"`;
  body += `<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="${tw(PW)}" w:h="${tw(PH)}"${doc.portrait ? "" : ' w:orient="landscape"'}/><w:pgMar w:top="${doc.fit ? 380 : 560}" w:right="560" w:bottom="${doc.fit ? 480 : 620}" w:left="560" w:header="300" w:footer="300" w:gutter="0"/><w:bidi/></w:sectPr>`;
  const fld = n => `<w:r><w:rPr><w:sz w:val="15"/><w:szCs w:val="15"/><w:rtl/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="15"/><w:szCs w:val="15"/><w:rtl/></w:rPr><w:instrText xml:space="preserve"> ${n} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${run("1", { c: "5F6E6C", z: 15 })}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  return zip([["[Content_Types].xml", XH + `<Types xmlns="${CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`],
    ["_rels/.rels", rels([["officeDocument", "word/document.xml"]])], ["word/_rels/document.xml.rels", rels([["image", "media/logo.png"], ["footer", "footer1.xml"]])],
    ["word/document.xml", XH + `<w:document ${NS}><w:body>${body}</w:body></w:document>`], ["word/footer1.xml", XH + `<w:ftr ${NS}>${para(run(F.title + (F.name(d) ? " · " + F.name(d) : "") + "  ·  صفحة ", { c: "5F6E6C", z: 15 }) + fld("PAGE") + run(" من ", { c: "5F6E6C", z: 15 }) + fld("NUMPAGES"), "center")}</w:ftr>`], ["word/media/logo.png", lb]], "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
}

/* ---------- Excel (المعادلات تبقى شغالة) ---------- */
const colL = n => { let s = ""; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
async function toXLSX(F, d) {
  await ready(); const lb = await logoBytes(), lg = await logo(), doc = F.doc(d), { W } = geo(doc);
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], xfs = [], seen = {};
  const idx = (a, x) => { let i = a.indexOf(x); if (i < 0) i = a.push(x) - 1; return i; };
  const style = o => { const key = JSON.stringify(o); if (key in seen) return seen[key]; const f = idx(fonts, `<font>${o.b ? "<b/>" : ""}<sz val="${o.z || 9}"/><color rgb="FF${o.c || "1F2E2D"}"/><name val="Arial"/></font>`), l = o.bg ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${o.bg}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    xfs.push(`<xf numFmtId="${o.nf || 0}" fontId="${f}" fillId="${l}" borderId="${o.bd ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${o.al || "center"}" vertical="${o.top ? "top" : "center"}" wrapText="1" readingOrder="${o.ltr ? 1 : 2}"/></xf>`); return seen[key] = xfs.length - 1; };
  style({}); const rows = [], merges = [], ids = {}, brk = []; let R = 0, used = 0; const cap = 830, room = h => { if (!doc.fit && used + h > cap && used) { brk.push(R); used = 0; } };
  const put = (cells, h) => { room(h); used += h; R++; let c = 0, x = ""; cells.forEach(q => { const [t, n, st, o] = q, a = colL(c) + R; if (n > 1) merges.push(a + ":" + colL(c + n - 1) + R); if (o && o.id) ids[o.id] = a;
      x += o && (o.n != null || o.fx) ? `<c r="${a}" s="${st}">${o.fx ? `<f>\u0001${o.fx}\u0002</f>` : ""}<v>${o.n == null ? 0 : o.n}</v></c>` : t === "" ? `<c r="${a}" s="${st}"/>` : `<c r="${a}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${X(/[\u0600-\u06ff]/.test(t) ? "\u200f" + String(t).replace(/\n/g, "\n\u200f") : t)}</t></is></c>`; for (let i = 1; i < n; i++) x += `<c r="${colL(c + i) + R}" s="${st}"/>`; c += n; }); rows.push(`<row r="${R}" ht="${Math.min(409, h).toFixed(1)}" customHeight="1">${x}</row>`); };
  put([[ORG.join("\n"), 18, style({ b: 1, z: 8, c: "324C4B", al: "right" })], ["", 13, 0], [ORGE[0] + "\n" + ORGE[1] + " " + ORGE[2], 17, style({ z: 7, c: "4A5F5C", al: "left", ltr: 1 })]], 58);
  put([[F.title, 48, style({ b: 1, z: 15, c: "324C4B" })]], 26); put([["", 48, 0]], 5);
  doc.blocks.forEach(b => {
    if (!Array.isArray(b)) { put([[b.text, 48, style({ c: "6B4322" })]], 18); put([["", 48, 0]], 4); return; }
    const hs = b.map(r => measure(r, W) * 1.06); if (b.keep) room(Math.min(cap, hs.reduce((a, x) => a + x, 0)));
    b.forEach((r, ri) => {
      if (r[0][2] === "s" && hs[ri + 1]) room(hs[ri] + Math.min(400, hs[ri + 1]));
      const h = hs[ri], conv = (q, t) => { const k = CL[q[2]], o = q[3], v = o.fx && o.n == null ? null : o.n; return [t == null ? q[0] : t, q[1], style({ b: bold(q[2]), c: k[1], bg: k[0], bd: 1, al: o.al === "r" ? "right" : "center", top: !!o.long, nf: v != null || o.fx ? (v == null || Number.isInteger(v) ? 3 : 4) : 0 }), o]; };
      if (h <= 400) return put(r.map(q => conv(q)), h);
      const n = Math.max(...r.map(q => q[3].lines.length)); for (let a = 0; a < n; a += 26) put(r.map(q => conv(q, q[3].lines.slice(a, a + 26).join("\n"))), Math.min(26, n - a) * LH * 1.06 + 8); // حد إكسل لارتفاع السطر
    }); put([["", 48, 0]], 7);
  });
  let sd = rows.join("").replace(/\u0001(.*?)\u0002/g, (_, e) => X(e.replace(/\{(\w+)\}/g, (m, k) => { if (!ids[k]) throw Error("ref " + k); return ids[k]; })));
  const cw = doc.portrait ? 2.4 : 3.7, h = 46 * 12700, w = Math.round(h * (lg ? lg.naturalWidth / lg.naturalHeight : 2.4)), P = F.title.slice(0, 31);
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const sheet = XH + `<worksheet ${NS} xmlns:r="${NSR}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView rightToLeft="1" showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="48" width="${cw}" customWidth="1"/></cols><sheetData>${sd}</sheetData><mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join("")}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.35" right="0.35" top="0.35" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="${doc.portrait ? "portrait" : "landscape"}" fitToWidth="1" fitToHeight="${doc.fit ? 1 : 0}"/><headerFooter><oddFooter>&amp;C&amp;8صفحة &amp;P من &amp;N</oddFooter></headerFooter>${brk.length ? `<rowBreaks count="${brk.length}" manualBreakCount="${brk.length}">${brk.map(n => `<brk id="${n}" max="16383" man="1"/>`).join("")}</rowBreaks>` : ""}<drawing r:id="rId1"/></worksheet>`;
  const styles = XH + `<styleSheet ${NS}><fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${["left", "right", "top", "bottom"].map(s => `<${s} style="thin"><color rgb="FF${LINE}"/></${s}>`).join("")}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const draw = XH + `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${NSR}"><xdr:oneCellAnchor><xdr:from><xdr:col>19</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>25400</xdr:rowOff></xdr:from><xdr:ext cx="${w}" cy="${h}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
  const T = "application/vnd.openxmlformats-officedocument.";
  return zip([["[Content_Types].xml", XH + `<Types xmlns="${CT}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${T}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}spreadsheetml.styles+xml"/><Override PartName="/xl/drawings/drawing1.xml" ContentType="${T}drawing+xml"/></Types>`],
    ["_rels/.rels", rels([["officeDocument", "xl/workbook.xml"]])], ["xl/workbook.xml", XH + `<workbook ${NS} xmlns:r="${NSR}"><sheets><sheet name="${X(P)}" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
    ["xl/_rels/workbook.xml.rels", rels([["worksheet", "worksheets/sheet1.xml"], ["styles", "styles.xml"]])], ["xl/worksheets/sheet1.xml", sheet], ["xl/worksheets/_rels/sheet1.xml.rels", rels([["drawing", "../drawings/drawing1.xml"]])], ["xl/drawings/drawing1.xml", draw], ["xl/drawings/_rels/drawing1.xml.rels", rels([["image", "../media/logo.png"]])], ["xl/styles.xml", styles], ["xl/media/logo.png", lb]], T + "spreadsheetml.sheet");
}
const OUT = { pdf: toPDF, docx: toDOCX, xlsx: toXLSX };
