/**
 * بوابة زارة — نسخة احتياطية تلقائية لكل بيانات القاعدة (Firestore) إلى Google Drive
 * يُنشأ كسكربت مستقل في حساب قوقل المالك لمشروع فايربيس (awamia-zara) — يقرأ بصلاحية صاحب الحساب نفسه، بدون أي مفاتيح.
 *
 * الترتيب في درايف:  نسخ زارة الاحتياطية / 2026-12-03 / events.json ، wsTasks.json ، … + ملخص.txt
 * - كل مجموعة في ملف JSON بصيغة فايرستور نفسها (عشان الاسترجاع يكون مطابقاً حرفياً).
 * - المجموعات الفرعية (مثل صفحات التقاويم والمحادثات) تنحفظ مع أبوها.
 * - يحتفظ بآخر KEEP نسخ ويحذف الأقدم (للسلة، تنسترجع 30 يوم من سلة درايف).
 * - المجلد خاص بصاحب الحساب فقط — لا تشاركه.
 *
 * التشغيل: شغّل setup مرة وحدة من المحرر ووافق على الصلاحيات → ينشئ جدولة أسبوعية (فجر الجمعة) ويأخذ أول نسخة.
 * الاسترجاع (عند الحاجة فقط، وبعد مراجعة): restoreCollection("2026-12-03", "wsTasks")
 */
const PROJECT = "awamia-zara";
const BASE = "https://firestore.googleapis.com/v1/projects/" + PROJECT + "/databases/(default)/documents";
const ROOT_NAME = "نسخ زارة الاحتياطية";
const KEEP = 8;                       // عدد النسخ المحفوظة
const DEEP = ["calendars"];            // مجموعات معروف إن تحتها مجموعات فرعية (التقاويم ← صفحاتها)
const GROUPS = ["pages"];             // مجموعات فرعية ممكن أبوها ما له مستند (صفحات التقاويم) — تنقرأ كلها بالاسم من كل المستويات
const SMALL = 30;                     // وأي مجموعة صغيرة نفتش داخل مستنداتها احتياطاً — الكبيرة نتجاوزها توفيراً للقراءات والوقت
const SKIP = ["pushLog", "pushState"]; // سجلات تشغيل مؤقتة ما تحتاج نسخ

function setup() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "backup").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("backup").timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(3).inTimezone("Asia/Riyadh").create();
  backup();
}

function backup() {
  const started = Date.now(), day = Utilities.formatDate(new Date(), "Asia/Riyadh", "yyyy-MM-dd");
  const root = root_(), folder = fresh_(root, day);
  const stats = [], errors = [];
  let reads = 0;
  for (const col of listCollections_("")) {
    if (SKIP.indexOf(col) > -1) continue;
    try {
      const docs = [];
      reads += dump_("", col, docs);
      folder.createFile(Utilities.newBlob(JSON.stringify({ collection: col, at: new Date().toISOString(), count: docs.length, documents: docs }), "application/json", col + ".json"));
      stats.push(col + ": " + docs.length);
    } catch (e) { errors.push(col + ": " + (e && e.message || e)); }
  }
  for (const g of GROUPS) {
    try {
      const docs = []; reads += group_(g, docs);
      folder.createFile(Utilities.newBlob(JSON.stringify({ collectionGroup: g, at: new Date().toISOString(), count: docs.length, documents: docs }), "application/json", "group-" + g + ".json"));
      stats.push("(فرعية) " + g + ": " + docs.length);
    } catch (e) { errors.push(g + ": " + (e && e.message || e)); }
  }
  const summary = "نسخة احتياطية لبوابة زارة — " + day + "\n" +
    "المدة: " + Math.round((Date.now() - started) / 1000) + " ثانية · القراءات تقريباً: " + reads + "\n\n" + stats.join("\n") +
    (errors.length ? "\n\nأخطاء:\n" + errors.join("\n") : "\n\nبدون أخطاء ✓");
  folder.createFile("ملخص.txt", summary, MimeType.PLAIN_TEXT);
  prune_(root);
  console.log(summary);
  return summary;
}

// يقرأ مجموعة كاملة (صفحات 300) ومجموعاتها الفرعية؛ يرجع عدد القراءات
function dump_(parent, col, out) {
  let page = "", reads = 0;
  const own = [];
  do {
    const r = api_("GET", (parent ? "/" + parent : "") + "/" + col + "?pageSize=300&showMissing=false" + (page ? "&pageToken=" + encodeURIComponent(page) : ""));
    (r.documents || []).forEach(d => { own.push(d); out.push(d); });
    reads += Math.max(1, (r.documents || []).length);
    page = r.nextPageToken || "";
  } while (page);
  if (DEEP.indexOf(col) > -1 || own.length <= SMALL) {
    own.forEach(d => {
      const path = d.name.split("/documents/")[1];
      listCollections_(path).forEach(sub => { reads += dump_(path, sub, out); });
    });
  }
  return reads;
}

// كل مستندات مجموعة فرعية بالاسم من أي مستوى (مرتبة بالمسار عشان الصفحات)
function group_(id, out) {
  let reads = 0, last = null;
  for (let i = 0; i < 50; i++) {
    const q = { structuredQuery: { from: [{ collectionId: id, allDescendants: true }], orderBy: [{ field: { fieldPath: "__name__" }, direction: "ASCENDING" }], limit: 300 } };
    if (last) q.structuredQuery.startAt = { values: [{ referenceValue: last }], before: false };
    const rows = api_("POST", ":runQuery", q).filter(r => r.document);
    rows.forEach(r => out.push(r.document)); reads += Math.max(1, rows.length);
    if (rows.length < 300) break;
    last = rows[rows.length - 1].document.name;
  }
  return reads;
}

function listCollections_(docPath) {
  const ids = []; let page = "";
  do {
    const r = api_("POST", (docPath ? "/" + docPath : "") + ":listCollectionIds", { pageSize: 300, pageToken: page || undefined });
    (r.collectionIds || []).forEach(x => ids.push(x));
    page = r.nextPageToken || "";
  } while (page);
  return ids;
}

function api_(method, path, body) {
  for (let i = 0; i < 4; i++) {
    const res = UrlFetchApp.fetch(BASE + path, { method: method, contentType: "application/json", payload: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    const code = res.getResponseCode();
    if (code === 200) return JSON.parse(res.getContentText() || "{}");
    if (code === 429 || code >= 500) { Utilities.sleep(1500 * (i + 1)); continue; }
    throw new Error(code + " " + res.getContentText().slice(0, 200));
  }
  throw new Error("تعذّر الاتصال بالقاعدة بعد عدة محاولات");
}

function root_() {
  const it = DriveApp.getFoldersByName(ROOT_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_NAME);
}
function fresh_(root, name) {
  const it = root.getFoldersByName(name);
  while (it.hasNext()) it.next().setTrashed(true);   // نفس اليوم: النسخة الجديدة تحل محل القديمة
  return root.createFolder(name);
}
function prune_(root) {
  const list = [], it = root.getFolders();
  while (it.hasNext()) { const f = it.next(); if (/^\d{4}-\d{2}-\d{2}$/.test(f.getName())) list.push(f); }
  list.sort((a, b) => (a.getName() < b.getName() ? 1 : -1)).slice(KEEP).forEach(f => f.setTrashed(true));
}

/** استرجاع مجموعة (أو «group-pages» لصفحات التقاويم) من نسخة معيّنة — يكتب المستندات فوق الموجود بنفس المعرّفات (ما يحذف شي جديد). شغّله يدوياً فقط. */
function restoreCollection(day, col) {
  const f = root_().getFoldersByName(day);
  if (!f.hasNext()) throw new Error("ما لقيت نسخة بتاريخ " + day);
  const files = f.next().getFilesByName(col + ".json");
  if (!files.hasNext()) throw new Error("ما لقيت ملف " + col + " في نسخة " + day);
  const data = JSON.parse(files.next().getBlob().getDataAsString());
  let n = 0;
  data.documents.forEach(d => {
    const path = d.name.split("/documents/")[1];
    api_("PATCH", "/" + path, { fields: d.fields || {} });
    n++;
  });
  console.log("رجع " + n + " مستند في " + col + " من نسخة " + day);
  return n;
}
