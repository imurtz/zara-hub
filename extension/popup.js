const N = { tiktok: "TikTok", x: "X", linkedin: "LinkedIn", snapchat: "SnapChat", telegram: "Telegram", whatsapp: "WhatsApp (القناة)" };
const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString("en-US"));
function show(run, pending) {
  const st = document.getElementById("st"), t = document.getElementById("t");
  if (!run) { st.textContent = "ما انسحبت أرقام للحين."; t.innerHTML = ""; return; }
  st.textContent = "آخر سحب: " + new Date(run.t).toLocaleString("ar-SA-u-nu-latn") + (pending && pending.t === run.t ? " · بانتظار فتح البوابة للحفظ" : " · محفوظ في البوابة");
  t.innerHTML = Object.keys(N).map((k) => { const r = (run.results || {})[k] || {}; return "<tr><td>" + N[k] + "</td><td>" + (r.ready ? fmt(r.followers) + (r.approx ? " ≈" : "") + (r.parts ? '<span class="err"> (' + [r.parts.channel, r.parts.c1, r.parts.c2, r.parts.c3].map(fmt).join(" + ") + ")</span>" : "") : '<span class="err">' + (r.err || "ما انقرى") + "</span>") + "</td></tr>"; }).join("") + (run.xYears ? Object.keys(run.xYears).map((y) => { const v = run.xYears[y]; return "<tr><td>نشرات X " + y + "</td><td>" + fmt(v.n) + (v.complete ? "" : '<span class="err"> (' + v.months + "/" + v.need + " شهر)</span>") + "</td></tr>"; }).join("") : "");
}
chrome.runtime.sendMessage({ get: 1 }, (r) => show(r && r.last, r && r.pending));
document.getElementById("go").onclick = (e) => { e.target.disabled = true; e.target.textContent = "جارٍ السحب… (دقيقة تقريباً)"; chrome.runtime.sendMessage({ run: 1, reason: "popup" }, () => chrome.runtime.sendMessage({ get: 1 }, (r) => { show(r && r.last, r && r.pending); e.target.disabled = false; e.target.textContent = "اسحب الأرقام الحين"; })); };
