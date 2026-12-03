// يجمع الأرقام مرة باليوم (أول ما يشتغل المتصفح + كل 6 ساعات يتأكد) في نافذة مصغّرة، ويحفظها
// لين تنفتح بوابة زارة فتسلّمها لإحصائيات الإعلام (الحفظ يتم بحساب الموظف في البوابة — الإضافة ما تحمل أي مفاتيح)
importScripts("grab.js");
const ACC = [
  { k: "tiktok", url: "https://www.tiktok.com/@awamiacharity" },
  { k: "x", url: "https://x.com/Awamiacharity" },
  { k: "linkedin", url: "https://www.linkedin.com/company/awamiacharity/" },
  { k: "snapchat", url: "https://profile.snapchat.com/a2bd50fb-ecec-418d-ad42-fdb7c1e2bff4/profiles/e2a75bc6-dbd6-4eff-a3bf-f0e83d487811/insights?tab=subscriber-details" },
  { k: "telegram", url: "https://t.me/AwamiaCharity" },
  { k: "whatsapp", url: "https://whatsapp.com/channel/0029VaCuht25Ui2aHQgTSk3c" }
];
const ksaDay = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let running = null;

function waitLoad(tabId, ms) {
  return new Promise((res) => {
    let done = false; const fin = () => { if (!done) { done = true; chrome.tabs.onUpdated.removeListener(l); res(); } };
    const l = (id, info) => { if (id === tabId && info.status === "complete") fin(); };
    chrome.tabs.onUpdated.addListener(l); setTimeout(fin, ms);
  });
}
async function readOne(tabId, a) {
  let r = { k: a.k, err: "timeout" };
  // محاولتان: بعض المنصات (تيك توك) تعرض أول مرة صفحة تحقق قصيرة ثم تعيد التحميل
  for (let attempt = 0; attempt < 2 && !r.ready; attempt++) {
    await chrome.tabs.update(tabId, { url: a.url });
    await waitLoad(tabId, 25000);
    for (let i = 0; i < 12; i++) {
      await sleep(1500);
      try {
        const [x] = await chrome.scripting.executeScript({ target: { tabId }, func: zaraGrab, args: [a.k] });
        r = x.result || r; if (r.ready) break;
      } catch (e) { r = { k: a.k, err: String(e.message || e).slice(0, 100) }; }
    }
  }
  if (a.k === "snapchat" && !r.ready) r.err = "ادخل profile.snapchat.com بحساب الجمعية مرة";
  // واتساب: الرقم الدقيق = القناة + المجتمعات الثلاثة، تلتقطه الإضافة لما تفتح معلوماتها في واتساب ويب
  if (a.k === "whatsapp") {
    const { wa = {} } = await chrome.storage.local.get(["wa"]), fresh = (x) => x && Date.now() - x.t < 35 * 864e5;
    const parts = ["channel", "c1", "c2", "c3"], got = parts.filter((p) => fresh(wa[p]));
    if (got.length === 4) r = { k: "whatsapp", ready: true, followers: parts.reduce((s, p) => s + wa[p].n, 0), parts: Object.fromEntries(parts.map((p) => [p, wa[p].n])) };
    else { r.approx = true; r.ready = false; r.err = "افتح في واتساب ويب معلومات: " + parts.filter((p) => !fresh(wa[p])).map((p) => ({ channel: "القناة", c1: "مجتمع 1", c2: "مجتمع 2", c3: "مجتمع 3" })[p]).join("، "); }
  }
  return r;
}

// ===== عدد نشرات X بالسنة: بحث X المتقدم (from: + since/until) شهر شهر، وعدّ التغريدات مع التمرير =====
// الأشهر المنتهية تُعدّ مرة وتُحفظ؛ الشهر الحالي يُعاد كل يوم. أول مرة تاخذ وقت (حتى 8 أشهر في كل تشغيل).
const X_USER = "Awamiacharity", X_FROM = "2025-01";
async function xCountPage(user) {
  const ids = new Set(); let idle = 0, last = 0;
  for (let i = 0; i < 150 && idle < 4; i++) {
    document.querySelectorAll('article a[href*="/status/"] time').forEach((t) => { const a = t.closest("a"), m = a && a.getAttribute("href").match(/\/([^/]+)\/status\/(\d+)/); if (m && m[1].toLowerCase() === user.toLowerCase()) ids.add(m[2]); });
    window.scrollBy(0, 2500); await new Promise((r) => setTimeout(r, 1300));
    if (ids.size === last) idle++; else { idle = 0; last = ids.size; }
  }
  const err = /Something went wrong|حدث خطأ|Rate limit/i.test(document.body.innerText) && !ids.size;
  return { n: ids.size, err };
}
const ym = (d) => d.toISOString().slice(0, 7);
function nextMonth(m) { const [y, mo] = m.split("-").map(Number); return mo === 12 ? (y + 1) + "-01" : y + "-" + String(mo + 1).padStart(2, "0"); }
async function xPosts(tabId, maxMonths) {
  const now = new Date(Date.now() + 3 * 3600e3), cur = ym(now);
  const { xMonths = {} } = await chrome.storage.local.get(["xMonths"]);
  let budget = maxMonths || 8;
  for (let m = X_FROM; m <= cur && budget > 0; m = nextMonth(m)) {
    const rec = xMonths[m];
    if (rec && rec.final) continue;
    if (rec && m === cur && rec.day === ksaDay()) continue;
    budget--;
    const q = encodeURIComponent("from:" + X_USER + " since:" + m + "-01 until:" + nextMonth(m) + "-01");
    await chrome.tabs.update(tabId, { url: "https://x.com/search?q=" + q + "&src=typed_query&f=live" });
    await waitLoad(tabId, 25000); await sleep(4000);
    try {
      const [x] = await chrome.scripting.executeScript({ target: { tabId }, func: xCountPage, args: [X_USER] });
      const r = x.result || {};
      if (!r.err) xMonths[m] = { n: r.n, day: ksaDay(), final: m < cur && ksaDay() >= nextMonth(m) + "-03" };
    } catch (e) {}
  }
  await chrome.storage.local.set({ xMonths });
  const years = {};
  for (let m = X_FROM; m <= cur; m = nextMonth(m)) { const y = m.slice(0, 4); years[y] = years[y] || { n: 0, months: 0, need: 0 }; years[y].need++; if (xMonths[m]) { years[y].n += xMonths[m].n; years[y].months++; } }
  Object.keys(years).forEach((y) => { years[y].complete = years[y].months === years[y].need; });
  await chrome.storage.local.set({ xYears: years });
  return { months: xMonths, years };
}
// عدّ نشرات X يشتغل لحاله بالخلفية (كل 30 دقيقة، شهرين بكل مرة) — ما يأخّر سحب المتابعين أبداً
let xRunning = false;
async function xJob() {
  if (xRunning || running) return; xRunning = true;
  try {
    const { xMonths = {} } = await chrome.storage.local.get(["xMonths"]), cur = ym(new Date(Date.now() + 3 * 3600e3));
    let need = false; for (let m = X_FROM; m <= cur; m = nextMonth(m)) { const r = xMonths[m]; if (!r || (!r.final && !(m === cur && r.day === ksaDay()))) { need = true; break; } }
    if (!need) return;
    const win = await chrome.windows.create({ url: "about:blank", state: "minimized", focused: false });
    try { await xPosts(win.tabs[0].id, 2); } finally { try { await chrome.windows.remove(win.id); } catch (e) {} }
    const { xYears, pending, last } = await chrome.storage.local.get(["xYears", "pending", "last"]);
    // نضيف الأرقام الجديدة للسحب المعلّق عشان تنحفظ في البوابة مع أول فتح
    const base = pending || last; if (base) await chrome.storage.local.set({ pending: Object.assign({}, base, { xYears, t: Date.now() }), last: Object.assign({}, last || base, { xYears }) });
  } finally { xRunning = false; }
}
async function collect(reason) {
  if (running) return running;
  running = (async () => {
    const win = await chrome.windows.create({ url: "about:blank", state: "minimized", focused: false });
    const tabId = win.tabs[0].id, results = {};
    try {
      for (const a of ACC) results[a.k] = await readOne(tabId, a);
      for (const a of ACC) if (!results[a.k].ready && a.k !== "whatsapp") { const again = await readOne(tabId, a); if (again.ready) results[a.k] = again; }
    }
    finally { try { await chrome.windows.remove(win.id); } catch (e) {} }
    const { xYears } = await chrome.storage.local.get(["xYears"]);
    const run = { day: ksaDay(), t: Date.now(), reason, results, xYears };
    await chrome.storage.local.set({ last: run, pending: run });
    return run;
  })();
  try { return await running; } finally { running = null; }
}
async function dailyCheck(reason) {
  const { last } = await chrome.storage.local.get(["last"]);
  if (!last || last.day !== ksaDay()) await collect(reason);
}
chrome.runtime.onStartup.addListener(() => dailyCheck("startup"));
chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create("zara-daily", { periodInMinutes: 360 }); chrome.alarms.create("zara-x", { delayInMinutes: 3, periodInMinutes: 30 }); dailyCheck("install"); });
chrome.runtime.onStartup.addListener(() => chrome.alarms.create("zara-x", { delayInMinutes: 5, periodInMinutes: 30 }));
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "zara-daily") dailyCheck("alarm"); if (a.name === "zara-x") xJob(); });
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg && msg.run) { collect(msg.reason || "manual").then(send, (e) => send({ err: String(e) })); return true; }
  if (msg && msg.get) { chrome.storage.local.get(["last", "pending"]).then(send); return true; }
  if (msg && msg.ack) { chrome.storage.local.get(["pending"]).then(({ pending }) => { if (pending && pending.t === msg.ack) chrome.storage.local.remove("pending"); send({ ok: true }); }); return true; }
});
