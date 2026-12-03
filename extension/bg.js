// يجمع الأرقام مرة باليوم (أول ما يشتغل المتصفح + كل 6 ساعات يتأكد) في نافذة مصغّرة، ويحفظها
// لين تنفتح بوابة زارة فتسلّمها لإحصائيات الإعلام (الحفظ يتم بحساب الموظف في البوابة — الإضافة ما تحمل أي مفاتيح)
importScripts("grab.js");
const ACC = [
  { k: "tiktok", url: "https://www.tiktok.com/@awamiacharity" },
  { k: "x", url: "https://x.com/Awamiacharity" },
  { k: "linkedin", url: "https://www.linkedin.com/company/awamiacharity/" },
  { k: "snapchat", url: "https://www.snapchat.com/add/awamiacharity" },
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
  await chrome.tabs.update(tabId, { url: a.url });
  await waitLoad(tabId, 25000);
  let r = { k: a.k, err: "timeout" };
  for (let i = 0; i < 10; i++) {
    await sleep(1500);
    try {
      const [x] = await chrome.scripting.executeScript({ target: { tabId }, func: zaraGrab, args: [a.k] });
      r = x.result || r; if (r.ready) break;
    } catch (e) { r = { k: a.k, err: String(e.message || e).slice(0, 100) }; }
  }
  // سناب: إذا العدد مخفي في الصفحة العامة نجرّب مدير الملف الشخصي (يحتاج دخولك مرة وحدة على profile.snapchat.com)
  if (a.k === "snapchat" && !r.ready) {
    await chrome.tabs.update(tabId, { url: "https://profile.snapchat.com/" }); await waitLoad(tabId, 25000);
    for (let i = 0; i < 8; i++) { await sleep(2000); try { const [x] = await chrome.scripting.executeScript({ target: { tabId }, func: zaraGrab, args: ["snapchat"] }); if (x.result && x.result.ready) { r = x.result; break; } } catch (e) {} }
    if (!r.ready) r.err = "العدد مخفي — فعّل «إظهار عدد المشتركين» أو ادخل profile.snapchat.com مرة";
  }
  return r;
}
async function collect(reason) {
  if (running) return running;
  running = (async () => {
    const win = await chrome.windows.create({ url: "about:blank", state: "minimized", focused: false });
    const tabId = win.tabs[0].id, results = {};
    try { for (const a of ACC) results[a.k] = await readOne(tabId, a); }
    finally { try { await chrome.windows.remove(win.id); } catch (e) {} }
    const run = { day: ksaDay(), t: Date.now(), reason, results };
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
chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create("zara-daily", { periodInMinutes: 360 }); dailyCheck("install"); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "zara-daily") dailyCheck("alarm"); });
chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg && msg.run) { collect(msg.reason || "manual").then(send, (e) => send({ err: String(e) })); return true; }
  if (msg && msg.get) { chrome.storage.local.get(["last", "pending"]).then(send); return true; }
  if (msg && msg.ack) { chrome.storage.local.get(["pending"]).then(({ pending }) => { if (pending && pending.t === msg.ack) chrome.storage.local.remove("pending"); send({ ok: true }); }); return true; }
});
