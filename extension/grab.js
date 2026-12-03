// يُحقن في صفحة المنصة ويقرأ الأرقام منها — ذاتي الاحتواء (بدون متغيرات خارجية)
function zaraGrab(k) {
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const num = (s) => {
    if (s == null) return null;
    s = String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[٬,  \s]/g, (c) => (c === "," || c === "٬" ? "" : " ")).replace(/٫/g, ".").trim();
    const m = s.match(/(\d+(?:\.\d+)?)\s*(K|M|ألف|آلاف|مليون|k|m)?/);
    if (!m) return null;
    let v = parseFloat(m[1]); const u = (m[2] || "").toLowerCase();
    if (u === "k" || u === "ألف" || u === "آلاف") v *= 1e3;
    if (u === "m" || u === "مليون") v *= 1e6;
    return { v: Math.round(v), approx: !!u };
  };
  const out = { k, url: location.href };
  const html = document.documentElement ? document.documentElement.innerHTML : "", text = (document.body ? document.body.innerText : "").replace(/[\u200e\u200f\u2066-\u2069\u061c]/g, "");
  const fromText = (re) => { const m = text.match(re); const n = m && num(m[1]); if (n) { out.followers = n.v; out.approx = n.approx; } };
  try {
    if (k === "tiktok") {
      const s = document.getElementById("__UNIVERSAL_DATA_FOR_REHYDRATION__");
      let st = null;
      if (s) { try { const j = JSON.parse(s.textContent), u = j.__DEFAULT_SCOPE__ && j.__DEFAULT_SCOPE__["webapp.user-detail"]; st = u && u.userInfo && (u.userInfo.statsV2 || u.userInfo.stats); } catch (e) {} }
      if (st && st.followerCount != null) { out.followers = +st.followerCount; out.posts = +st.videoCount; out.likes = +st.heartCount; }
      else { const e = document.querySelector('[data-e2e="followers-count"]'), n = e && num(e.textContent); if (n) { out.followers = n.v; out.approx = n.approx; } const l = document.querySelector('[data-e2e="likes-count"]'), nl = l && num(l.textContent); if (nl) out.likes = nl.v; }
    } else if (k === "x") {
      const a = [...document.querySelectorAll('a[href*="/followers"],a[href*="/verified_followers"]')].find((a) => /awamiacharity/i.test(a.getAttribute("href") || "") && !/following/.test(a.getAttribute("href")));
      const n = a && num(a.innerText); if (n) { out.followers = n.v; out.approx = n.approx; }
      const p = text.match(/([\d٠-٩.,٬]+\s*(?:K|M)?)\s*(?:posts|منشور)/i), np = p && num(p[1]);
      if (np && !np.approx) out.posts = np.v; // العدّاد التراكمي لكل النشرات (للفرق بين بداية السنة ونهايتها)
    } else if (k === "linkedin") {
      fromText(/([\d٠-٩.,٬]+\s*(?:K|M|ألف)?)\s*(?:followers|متابع)/i);
    } else if (k === "snapchat") {
      const m = html.match(/"subscriberCount":"?(\d+)/);
      if (m && +m[1] > 0) out.followers = +m[1];
      else fromText(/(?:إجمالي المتابعين|Total Subscribers)\s*\n+\s*([\d٠-٩.,٬]+\s*(?:K|M)?)/i);
    } else if (k === "telegram") {
      fromText(/([\d٠-٩\s.,٬]+)\s*(?:subscribers|members|مشترك)/i);
    } else if (k === "whatsapp") {
      fromText(/([\d٠-٩.,٬]+\s*(?:K|M|ألف)?)\s*(?:followers|متابع)/i);
    }
  } catch (e) { out.err = String(e).slice(0, 120); }
  out.ready = out.followers != null;
  return out;
}
