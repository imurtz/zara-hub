// خدمة «سيرتي» (مفاتيح الفرص) — حلقة وصل بين حضور ورشة «مفاتيح التوظيف 2» وخبراء الموارد البشرية
// كل شيء على باقة Cloudflare المجانية: D1 (البيانات) + R2 خاص (ملفات السير — لا رابط عام) + Workers AI (الفرز)
// لا شيء من بيانات السير يُخزَّن في Firestore المفتوح؛ قراءة الملفات تتم فقط عبر هذا العامل وبمفتاح صالح.
//
// الربط المطلوب في إعدادات العامل (Bindings):
//   DB        → قاعدة D1 باسم zara-cv
//   CV_BUCKET → حاوية R2 خاصة باسم zara-cv (بدون نطاق عام)
//   AI        → Workers AI
//   مفتاح لوحة المؤسس: يُنشأ مرة واحدة من زر «تهيئة» في تبويب «السير الذاتية» ويُحفظ مُجزّأً (SHA-256) في D1 — لا يُكتب في أي إعداد

const ALLOWED_ORIGINS = ["https://gzara.org", "http://localhost:3000"];
const FS_KEY = "AIzaSyBPos-QSrnK_x5HS742FJkNJVhXwGdq8j8";
const FS_BASE = "https://firestore.googleapis.com/v1/projects/awamia-zara/databases/(default)/documents";
const MAX_FILE = 5 * 1024 * 1024;
const KEEP_DAYS = 365;
// تُجرَّب بالترتيب — إن أُوقف نموذج أو فشل ينتقل للتالي تلقائياً، وإن فشلت كلها يُستخدم القاموس
const AI_MODELS = ["@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/google/gemma-3-12b-it", "@cf/mistralai/mistral-small-3.1-24b-instruct", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];

// المجالات الثابتة (يُختار منها دائماً — لا مجالات عشوائية)
const FIELDS = [
  ["accounting", "المحاسبة والمالية", ["محاسب", "محاسبة", "مالية", "مالي", "تدقيق", "مراجع", "ضرائب", "زكاة", "خزينة", "accountant", "accounting", "finance", "audit", "cpa", "socpa", "payroll", "erp", "sap"]],
  ["hr", "الموارد البشرية والإدارة", ["موارد بشرية", "شؤون الموظفين", "توظيف", "استقطاب", "رواتب", "تطوير إداري", "human resources", "hr ", "recruitment", "talent", "personnel"]],
  ["it", "تقنية المعلومات والبرمجة", ["برمجة", "مبرمج", "مطور", "شبكات", "تقنية المعلومات", "دعم فني", "أمن سيبراني", "قواعد بيانات", "developer", "software", "programming", "network", "it support", "cyber", "python", "java", "sql", "web", "data"]],
  ["engineering", "الهندسة", ["مهندس", "هندسة", "مدني", "كهربائي", "ميكانيك", "كيميائي", "صناعي", "معماري", "engineer", "engineering", "civil", "mechanical", "electrical", "autocad"]],
  ["sales", "المبيعات والتسويق", ["مبيعات", "تسويق", "مندوب", "تسويق رقمي", "علاقات عامة", "sales", "marketing", "brand", "social media", "seo"]],
  ["customer", "خدمة العملاء", ["خدمة عملاء", "خدمة العملاء", "استقبال", "كول سنتر", "مركز اتصال", "customer service", "call center", "reception"]],
  ["admin", "الإدارة والسكرتارية", ["سكرتير", "سكرتارية", "إداري", "اداري", "مدخل بيانات", "إدارة مكتب", "مساعد إداري", "secretary", "administrative", "office", "data entry"]],
  ["business", "إدارة الأعمال والمشاريع", ["إدارة أعمال", "ادارة اعمال", "إدارة مشاريع", "مدير مشروع", "تخطيط", "business administration", "project management", "pmp", "operations"]],
  ["education", "التعليم والتدريب", ["معلم", "معلمة", "تدريس", "تعليم", "مدرب", "رياض أطفال", "teacher", "teaching", "education", "trainer", "tutor"]],
  ["health", "الصحة والتمريض", ["تمريض", "ممرض", "ممرضة", "طبيب", "صحي", "علاج طبيعي", "أشعة", "nurse", "nursing", "doctor", "physio", "medical", "radiology"]],
  ["pharmacy", "الصيدلة والمختبرات", ["صيدلي", "صيدلة", "مختبر", "مختبرات", "تحاليل", "pharmacist", "pharmacy", "laboratory", "lab "]],
  ["logistics", "اللوجستيات والمشتريات", ["مشتريات", "لوجستي", "مستودع", "مخازن", "سلاسل إمداد", "شحن", "procurement", "logistics", "warehouse", "supply chain", "purchasing"]],
  ["safety", "السلامة والجودة", ["سلامة", "جودة", "صحة مهنية", "hse", "safety", "quality", "iso"]],
  ["legal", "القانون", ["قانون", "محامي", "محاماة", "قانوني", "أنظمة", "legal", "lawyer", "law"]],
  ["media", "الإعلام والتصميم", ["تصميم", "مصمم", "جرافيك", "إعلام", "مونتاج", "تصوير", "محتوى", "designer", "graphic", "media", "content", "photograph", "video"]],
  ["technical", "الفنيون والحرف", ["فني", "كهربائي سيارات", "تكييف", "صيانة", "لحام", "سباكة", "technician", "maintenance", "hvac"]],
  ["hospitality", "الضيافة والسياحة والتجزئة", ["فندق", "ضيافة", "سياحة", "مطعم", "كاشير", "بائع", "تجزئة", "hotel", "hospitality", "tourism", "cashier", "retail", "barista"]],
  ["science", "العلوم", ["كيمياء", "فيزياء", "أحياء", "رياضيات", "chemistry", "physics", "biology", "mathematics"]],
  ["other", "مجالات أخرى", []]
];
const FIELD_NAME = Object.fromEntries(FIELDS.map(f => [f[0], f[1]]));

function cors(origin) {
  const o = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" };
}
// تصحيح مفردات معتمدة عند العرض فقط (الأصل يبقى): ضابط عمليات موارد بشرية/علاقات عامة → أخصائي، دعم فني → دعم تقني
const fixW = t => String(t).replace(/ضابطة?(\s+)(ال)?عمليات(\s+)(ال)?موارد(\s+)(ال)?بشرية/g, (m, s1, b, s2, c, s3, d) => "أخصائي" + s1 + (b || "") + "عمليات" + s2 + (c || "") + "موارد" + s3 + (d || "") + "بشرية").replace(/ضابطة?(\s+)(ال)?علاقات(\s+)(ال)?عامة/g, (m, s1, b, s2, c) => "أخصائي" + s1 + (b || "") + "علاقات" + s2 + (c || "") + "عامة").replace(/(ال)?دعم(\s+)(ال)?فني/g, (m, a, s1, b) => (a || "") + "دعم" + s1 + (b || "") + "تقني");
// المسميات تُعرض بصيغة المذكر دائماً، وتوحيد مسميات معتمدة (مطابقة كاملة للمسمى) — العرض فقط، الأصل يبقى
const MASC = /(^|[\s(/،-])(أخصائية|اخصائية|إخصائية|منسقة|مساعدة|موظفة|مسؤولة|مسئولة|مديرة|مشرفة|سكرتيرة|معلمة|مدربة|ممرضة|مصممة|مطورة|مهندسة|محللة|مستشارة|باحثة|مندوبة|كاتبة|ضابطة|متخصصة|مختصة|محاسبة|مبرمجة|مراقبة|مدققة|مسوقة|منفذة|رئيسة|عاملة|فنية|إدارية|ادارية|أمينة(?=\s+(?:سجلات|صندوق|مكتبة|مستودع)))(?=$|[\s)/،-])/g;
const T_MAP = [
  [/^(?:مساعد\s+[إا]داري\s+(?:لل|ال)?موارد\s+(?:ال)?بشرية|[إا]داري|مساعد\s+[إا]داري)$/, "منسق موارد بشرية"],
  [/^(?:ضابط\s+)?(?:ال)?علاقات\s+(?:ال)?عامة$/, "أخصائي علاقات عامة"],
  [/^(?:متخصص\s+(?:في\s+)?(?:ال)?موارد\s+(?:ال)?بشرية|أمين\s+سجلات\s+(?:ال)?موارد\s+(?:ال)?بشرية|مسؤول\s+(?:ال)?موارد\s+(?:ال)?بشرية|ضابط\s+عمليات\s+(?:ال)?موارد\s+(?:ال)?بشرية)$/, "أخصائي عمليات الموارد البشرية"],
];
const fixT = t => { let x = fixW(String(t || "").trim()).replace(MASC, (m, p, w) => p + w.slice(0, -1)).replace(/\s+/g, " "); for (const [re, to] of T_MAP) if (re.test(x)) return to; return x; };
const TKEYS = { title: 1, label: 1, job: 1 };
const jsonRaw = (o, s, h) => new Response(JSON.stringify(o), { status: s || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, h) });
const json = (o, s, h) => new Response(fixW(JSON.stringify(o, (k, v) => (k === "titles" || k === "alsoIn") && Array.isArray(v) ? v.map(x => typeof x === "string" ? fixT(x) : x) : TKEYS[k] && typeof v === "string" ? fixT(v) : v)), { status: s || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, h) });
const tok = n => { const a = new Uint8Array(n || 18); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
const now = () => Date.now();
function digits(s) { return String(s || "").replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660).replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0); }
function phoneNorm(s) { let d = digits(s).replace(/\D/g, "").replace(/^00/, ""); if (/^9665\d{8}$/.test(d)) d = "0" + d.slice(3); else if (/^5\d{8}$/.test(d)) d = "0" + d; return d; }
const clip = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

const VAC_SEED = [{"id": "vac-abre-metro", "title": "أخصائي قياس الأبعاد", "title_en": "Metrologist", "company": "ABRE Business Solutions — لصالح شركة صناعية رائدة", "city": "جدة", "tags": ["للسعوديين فقط", "صناعة السيارات"], "intro": "فرصة لمن يحب الدقة في القياس وضبط الجودة في قطاع صناعة السيارات والصناعة المتقدمة، والعمل على أحدث أجهزة القياس ودعم عمليات الجودة الحرجة.", "duties": ["برمجة وتشغيل أجهزة القياس الإحداثي (CMM) وأنظمة المسح", "قياس أبعاد القطع المصبوبة والمطلية والمجمّعة", "قراءة الرسومات الهندسية ومتطلبات GD&T", "إعداد قياسات PPAP ودراسات القدرة واعتماد المنتجات", "تحليل بيانات القياس وإعداد تقارير الأبعاد", "دعم تحسين العمليات وضبط القوالب بناءً على نتائج القياس", "إجراء دراسات Gauge R&R وتحليل نظام القياس (MSA)", "متابعة سجلات المعايرة والتزام أجهزة القياس"], "quals": ["دبلوم أو بكالوريوس في الهندسة الميكانيكية أو علم القياس أو تقنية التصنيع أو ما يعادلها", "تدريب أو خبرة في برمجة وتشغيل CMM (مثل PC-DMIS أو Calypso)", "فهم جيد لـ GD&T وMSA وSPC ومتطلبات IATF 16949"], "exp": "من سنتين إلى 4 سنوات في قياس الأبعاد، ويُفضّل في صناعة السيارات — ويُشجَّع حديثو التخرج المتميزون تقنياً على التقديم."}, {"id": "vac-abre-recv", "title": "مشغّل استلام وفك الشحنات الواردة", "title_en": "Inbound Receiving & Unboxing Operator", "company": "ABRE Business Solutions — لصالح شركة صناعية رائدة", "city": "جدة", "tags": ["للسعوديين فقط", "مستودعات ولوجستيات", "تدريب متوفر"], "intro": "فرصة لمن يهتم بالخدمات اللوجستية وعمليات المستودعات ومناولة المواد في بيئة تصنيع سريعة — الدور: استلام المواد الواردة وفحصها وترميزها وتجهيزها للإنتاج بدقة.", "duties": ["استلام الشحنات وتنزيلها وعدّها وفحصها مقابل أوامر الشراء ومذكرات التسليم", "فك الشحنات المستوردة وإعادة تعبئتها في حاويات المصنع", "فحص القطع من التلف أو التلوث أو أخطاء الملصقات والإبلاغ عن أي اختلاف", "وضع الملصقات الداخلية وتسجيل الاستلام في نظام ERP/WMS", "تطبيق مبدأ FIFO والمحافظة على تتبّع المواد", "معالجة مخلفات التغليف ودعم إعادة التدوير", "المحافظة على النظافة وتنظيم بيئة العمل (5S)", "مساندة فريق المستودع في أوقات الذروة"], "quals": ["الثانوية العامة أو دبلوم تقني", "القدرة على قراءة مستندات التسليم وملصقات القطع بالإنجليزية", "مهارات حاسب أساسية لإدخال البيانات", "يُوفَّر تدريب على المناولة اليدوية والسلامة"], "exp": "سنة إلى سنتين في المستودعات أو الاستلام أو اللوجستيات (مفضّلة) — ويُشجَّع حديثو التخرج الراغبون في التعلّم، فالتدريب متوفر."}, {"id": "vac-abre-line", "title": "مشغّل إمداد خطوط الإنتاج", "title_en": "Inbound Line Supply Operator", "company": "ABRE Business Solutions — لصالح شركة صناعية رائدة", "city": "جدة", "tags": ["للسعوديين فقط", "بدون خبرة", "تدريب كامل"], "intro": "فرصة لبناء مسار مهني في اللوجستيات وعمليات المستودعات ودعم الإنتاج في بيئة تصنيع عالمية — مع تدريب كامل للمقبولين.", "duties": ["توصيل المواد الخام والقطع والتغليف من المستودع إلى خطوط الإنتاج في الوقت وبالكمية الصحيحة", "تشغيل مسارات القاطرات (Tugger) والإمداد الدوري وفق الجداول", "صرف المواد باستخدام بطاقات كانبان وقوائم الصرف وأجهزة المسح", "تعبئة مخزون خطوط الإنتاج مع الالتزام بمبدأ FIFO", "التحقق من أرقام القطع والكميات والملصقات", "الإبلاغ الفوري عن النقص أو التلف أو أي اختلاف", "فحص المعدات يومياً والمحافظة على بيئة عمل آمنة", "دعم تغيير خطوط الإنتاج والالتزام بمعايير 5S"], "quals": ["الثانوية العامة (مفضّلة)", "مهارات أساسية في القراءة والحساب", "لياقة بدنية للمشي والرفع ومناولة المواد", "الاستعداد للحصول على شهادة تشغيل القاطرات ومعدات النقل عبر تدريب الشركة"], "exp": "لا تُشترط خبرة سابقة والتدريب كامل — وخبرة المستودعات أو المخزون أو التجزئة أو التصنيع ميزة إضافية."}];
let SCHEMA_DONE = false;
async function schema(db) {
  if (SCHEMA_DONE) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS seekers (id TEXT PRIMARY KEY, token TEXT UNIQUE, phone TEXT, name TEXT, gender TEXT, roster_id TEXT, reg_no TEXT,
      file_key TEXT, file_name TEXT, file_type TEXT, text TEXT, field TEXT, titles TEXT, tasks TEXT, years INTEGER, degree TEXT, skills TEXT, city TEXT,
      ai TEXT, consent INTEGER DEFAULT 0, status TEXT DEFAULT 'active', created INTEGER, updated INTEGER, expires INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS seekers_phone ON seekers(phone)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS seekers_field ON seekers(field)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS experts (id TEXT PRIMARY KEY, token TEXT UNIQUE, name TEXT, org TEXT, phone TEXT, active INTEGER DEFAULT 1, created INTEGER, last_seen INTEGER)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, expert_id TEXT, seeker_id TEXT, job TEXT, created INTEGER, outcome TEXT, outcome_at INTEGER)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS log (t INTEGER, who TEXT, act TEXT, ref TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS hires (id TEXT PRIMARY KEY, seeker_id TEXT, roster_id TEXT, name TEXT, phone TEXT, org TEXT, title TEXT, src TEXT, created INTEGER, seen INTEGER DEFAULT 0)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, expert_id TEXT, title TEXT, nkey TEXT, field TEXT, note TEXT, status TEXT DEFAULT 'open', created INTEGER, closed INTEGER)`)
  ]);
  const v = await db.prepare("SELECT v FROM meta WHERE k = 'schema'").first();
  if (!v || !["2", "3", "4", "5"].includes(v.v)) { // رمز دخول الخبراء: يُولَّد من لوحة المؤسس ويُرسل بالواتساب
    for (const c of ["pin_hash TEXT", "pin_at INTEGER", "fails INTEGER DEFAULT 0", "lock_until INTEGER DEFAULT 0"]) { try { await db.prepare(`ALTER TABLE experts ADD COLUMN ${c}`).run(); } catch (e) {} }
    await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '2')").run();
  }
  if (!v || !["3", "4", "5"].includes(v.v)) { // ملخص السيرة في 3 أسطر للمدربين (يُولَّد مرة ويُحفظ)
    try { await db.prepare("ALTER TABLE seekers ADD COLUMN summary TEXT").run(); } catch (e) {}
    await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '3')").run();
  }
  if (!v || !["4", "5"].includes(v.v)) { // جنس الخبير للتحية «الأستاذ / الأستاذة»
    try { await db.prepare("ALTER TABLE experts ADD COLUMN gender TEXT").run(); } catch (e) {}
    await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '4')").run();
  }
  if (!v || v.v !== "5") { // سيرة ثانية بتخصص مختلف لنفس الشخص (slot 1 أو 2)
    try { await db.prepare("ALTER TABLE seekers ADD COLUMN slot INTEGER DEFAULT 1").run(); } catch (e) {}
    await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('schema', '5')").run();
  }  try { // إحصائيات زوار الصفحات العامة — مجهولة الهوية (بلا IP ولا أسماء)، تُحذف بعد 120 يوماً
    await db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS hits (t INTEGER, v TEXT, s TEXT, p TEXT, k TEXT, l TEXT, x TEXT, d TEXT, r TEXT)"),
      db.prepare("CREATE INDEX IF NOT EXISTS hits_t ON hits(t)")
    ]);
  } catch (e) {}
  try { // وظائف معلنة للتقديم من المدربين + طلبات التقديم عليها
    await db.batch([
      db.prepare("CREATE TABLE IF NOT EXISTS vacancies (id TEXT PRIMARY KEY, expert_id TEXT, title TEXT, title_en TEXT, company TEXT, city TEXT, tags TEXT, intro TEXT, duties TEXT, quals TEXT, exp TEXT, status TEXT DEFAULT 'open', created INTEGER, closed INTEGER)"),
      db.prepare("CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, vacancy_id TEXT, seeker_id TEXT, phone TEXT, created INTEGER, status TEXT DEFAULT 'new', note TEXT, seen INTEGER DEFAULT 0, updated INTEGER)"),
      db.prepare("CREATE INDEX IF NOT EXISTS applications_v ON applications(vacancy_id)")
    ]);
    const sd = await db.prepare("SELECT v FROM meta WHERE k = 'vacseed1'").first();
    if (!(await db.prepare("SELECT v FROM meta WHERE k = 'vacfix1'").first())) { // تصحيح: موقع وظائف ABRE الثلاث جدة لا الرياض
      await db.batch([db.prepare("UPDATE vacancies SET city = 'جدة' WHERE id IN ('vac-abre-metro','vac-abre-recv','vac-abre-line')"), db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('vacfix1', '1')")]);
    }
    if (!sd) { // أول 3 وظائف — أعلنتها الأستاذة زينب آل الشيخ (ABRE، الرياض)
      const t = now();
      await db.batch(VAC_SEED.map((x, i) => db.prepare("INSERT OR IGNORE INTO vacancies (id, expert_id, title, title_en, company, city, tags, intro, duties, quals, exp, status, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,'open',?)").bind(x.id, "rp-mw8hizdxoqf8m", x.title, x.title_en, x.company, x.city, JSON.stringify(x.tags), x.intro, JSON.stringify(x.duties), JSON.stringify(x.quals), x.exp, t - i)).concat([db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('vacseed1', '1')")]));
    }
  } catch (e) {}
  SCHEMA_DONE = true;

}

// التحقق من أن الجوال لمتدرب في «مطابقة البيانات» (rosterPeople) — آلياً بلا تدخل بشري
async function rosterByPhone(phone) {
  const body = { structuredQuery: { from: [{ collectionId: "rosterPeople" }], where: { fieldFilter: { field: { fieldPath: "phone" }, op: "EQUAL", value: { stringValue: phone } } }, limit: 5 } };
  const r = await fetch(`${FS_BASE}:runQuery?key=${FS_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  const rows = (await r.json()).filter(x => x.document).map(x => { const f = x.document.fields || {}, g = k => f[k] ? Object.values(f[k])[0] : ""; const roles = f.roles && f.roles.arrayValue && f.roles.arrayValue.values ? f.roles.arrayValue.values.map(v => v.stringValue) : [];
    return { id: x.document.name.split("/").pop(), name: g("name"), gender: g("gender"), regNo: g("regNo"), type: g("type"), roles, mergedInto: g("mergedInto"), status: g("status") }; });
  return rows.find(p => !p.mergedInto) || rows[0] || null;
}
// رفع السير لمن حضر ورشة «مفاتيح التوظيف 2» فقط (حضور مسجّل في اليوم الأول أو الثاني) — يُحدَّث كل 5 دقائق
const ATT_DOCS = ["rg-mw8ep8ahrc0qn__s-mw8ep8ahcbogz", "rg-mw8ep8ahrc0qn__s-mw8ep8ahfbc9x"];
let ATT = null, ATT_AT = 0;
async function attendees() {
  if (ATT && now() - ATT_AT < 5 * 6e4) return ATT;
  const set = new Set(); let ok = true;
  for (const d of ATT_DOCS) {
    const r = await fetch(`${FS_BASE}/rosterAttendance/${d}?key=${FS_KEY}`);
    if (!r.ok) { ok = false; continue; }
    const m = (((await r.json()).fields || {}).marks || {}).mapValue;
    Object.entries((m && m.fields) || {}).forEach(([id, v]) => { const f = (v.mapValue || {}).fields || {}; if (!f.s || f.s.stringValue === "p") set.add(id); });
  }
  if (!ok && ATT) return ATT; // خلل مؤقت: نبقي آخر نسخة
  if (!ok && !set.size) return null;
  ATT = set; ATT_AT = now(); return set;
}
const attendedOk = (set, id) => !set || String(id || "").startsWith("zz-") || set.has(id);
// خبير موارد بشرية = من له صفة «موارد بشرية» (أو «مدرب» القديمة) في «مطابقة البيانات»
async function expertByPhone(phone) {
  const body = { structuredQuery: { from: [{ collectionId: "rosterPeople" }], where: { fieldFilter: { field: { fieldPath: "phone" }, op: "EQUAL", value: { stringValue: phone } } }, limit: 5 } };
  const r = await fetch(`${FS_BASE}:runQuery?key=${FS_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  for (const x of await r.json()) {
    if (!x.document) continue;
    const f = x.document.fields || {}, g = k => f[k] ? Object.values(f[k])[0] : "";
    const roles = f.roles && f.roles.arrayValue && f.roles.arrayValue.values ? f.roles.arrayValue.values.map(v => v.stringValue) : [];
    const all = roles.concat([g("type")]);
    if (g("mergedInto") || g("status") === "inactive") continue;
    if (all.includes("hr") || all.includes("trainer")) return { id: x.document.name.split("/").pop(), name: g("name"), org: g("org"), gender: g("gender") };
  }
  return null;
}
// خبراء الموارد البشرية في «مطابقة البيانات» — للوحة المؤسس (إرسال رمز الدخول)
async function rosterExperts() {
  const body = { structuredQuery: { from: [{ collectionId: "rosterPeople" }], where: { fieldFilter: { field: { fieldPath: "roles" }, op: "ARRAY_CONTAINS_ANY", value: { arrayValue: { values: [{ stringValue: "hr" }, { stringValue: "trainer" }] } } } }, limit: 300 } };
  const r = await fetch(`${FS_BASE}:runQuery?key=${FS_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) return null;
  return (await r.json()).filter(x => x.document).map(x => { const f = x.document.fields || {}, g = k => f[k] ? Object.values(f[k])[0] : ""; return { id: x.document.name.split("/").pop(), name: g("name"), phone: phoneNorm(g("phone")), regNo: g("regNo"), gender: g("gender"), mergedInto: g("mergedInto"), status: g("status") }; })
    .filter(p => !p.mergedInto && p.status !== "inactive");
}
// مطابقة مرنة للمسميات: «المحاسب» = «محاسب» = «محاسبة»، و«محاسب» تطابق «محاسب عام»
const nk = t => fixW(t || "").toLowerCase().replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة(?=\s|$)/g, "ه").replace(/ى(?=\s|$)/g, "ي").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).map(w => w.length > 4 && w.startsWith("ال") ? w.slice(2) : w).join(" ");
const tMatch = (a, b) => { const A = nk(a), B = nk(b); if (!A || !B) return false; if (A === B) return true; const s = A.length < B.length ? A : B, l = s === A ? B : A; return s.length >= 3 && (" " + l + " ").includes(" " + s) ; };
const normT = t => fixW(clip(t, 60)).replace(/^ال(?=\S)/, "").replace(/[ًٌٍَُِّْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة\b/g, "ه").replace(/ى\b/g, "ي");
const FOLLOW_DAYS = 14, SHARE_DAYS = 7;

// الفرز: Workers AI أولاً، والقاموس احتياطاً — النتيجة دائماً مجال من القائمة الثابتة
function keywordClassify(text) {
  const t = " " + String(text || "").toLowerCase() + " ";
  let best = ["other", 0];
  for (const [k, , kws] of FIELDS) { let n = 0; for (const w of kws) { const i = t.split(w.toLowerCase()).length - 1; n += i; } if (n > best[1]) best = [k, n]; }
  const yrs = (t.match(/(\d{1,2})\s*(?:سنوات|سنة|عام|اعوام|أعوام|years?|yrs)/) || [])[1];
  const deg = /ماجستير|master|msc|mba/.test(t) ? "ماجستير" : /دكتوراه|phd/.test(t) ? "دكتوراه" : /بكالوريوس|bachelor|bsc|ba /.test(t) ? "بكالوريوس" : /دبلوم|diploma/.test(t) ? "دبلوم" : /ثانوي|high school/.test(t) ? "ثانوي" : "";
  return { field: best[0], titles: [], tasks: "", years: yrs ? Math.min(40, +yrs) : null, degree: deg, skills: [], city: "", src: "kw" };
}
async function aiClassify(env, text) {
  const kw = keywordClassify(text);
  if (!env.AI || String(text || "").trim().length < 80) return kw;
  const list = FIELDS.map(f => `${f[0]} = ${f[1]}`).join("\n");
  const prompt = `أنت مساعد توظيف. اقرأ السيرة الذاتية التالية وأعد JSON فقط بهذه المفاتيح:
{"field": "<رمز المجال من القائمة>", "titles": ["حتى 3 مسميات وظيفية مناسبة بالعربية"], "tasks": "جملة قصيرة عن طبيعة المهام المناسبة", "years": <سنوات الخبرة رقم أو null>, "degree": "أعلى مؤهل", "skills": ["حتى 6 مهارات"], "city": "المدينة إن ذُكرت"}
قائمة المجالات:
${list}
السيرة الذاتية:
"""${clip(text, 6000)}"""`;
  let j = null, errs = [];
  for (const model of AI_MODELS) {
    try {
      const r = await env.AI.run(model, { messages: [{ role: "user", content: prompt }], max_tokens: 500, temperature: 0.1 });
      let out = r && (r.response !== undefined ? r.response : r.result);
      if (out && typeof out === "object") { j = out; break; }
      out = String(out || ""); const m = out.match(/\{[\s\S]*\}/);
      if (m) { j = JSON.parse(m[0]); break; }
      errs.push(model.split("/").pop() + ":nojson");
    } catch (e) { errs.push(model.split("/").pop() + ":" + clip(e && e.message, 60)); }
  }
  if (!j) return Object.assign(kw, { src: "kw:" + errs.join(" | ").slice(0, 300) });
  try {
    const field = FIELD_NAME[j.field] ? j.field : kw.field;
    return {
      field, src: "ai",
      titles: (Array.isArray(j.titles) ? j.titles : []).map(x => clip(x, 60)).filter(Boolean).slice(0, 3),
      tasks: clip(j.tasks, 200),
      years: Number.isFinite(+j.years) && j.years !== null && j.years !== "" ? Math.min(40, Math.max(0, Math.round(+j.years))) : kw.years,
      degree: clip(j.degree, 40) || kw.degree,
      skills: (Array.isArray(j.skills) ? j.skills : []).map(x => clip(x, 40)).filter(Boolean).slice(0, 6),
      city: clip(j.city, 40)
    };
  } catch (e) { return Object.assign(kw, { src: "kw:err:" + clip(e && e.message, 160) }); }
}

// ملخص 3 أسطر للمدرب: المؤهل · الخبرة · أبرز مهارة — Workers AI، وإن تعذّر يُركَّب من البيانات المستخرجة
function sumFallback(s) {
  const L = [];
  if (s.degree) L.push("المؤهل: " + s.degree);
  L.push(s.years ? "الخبرة: " + s.years + (s.years > 10 ? " سنة" : s.years > 2 ? " سنوات" : s.years === 2 ? " سنتين" : " سنة") + (s.tasks ? " — " + clip(s.tasks, 90) : "") : "الخبرة: " + (s.tasks ? clip(s.tasks, 100) : "حديث تخرّج / بدون خبرة مذكورة"));
  const sk = Array.isArray(s.skills) ? s.skills : JSON.parse(s.skills || "[]");
  if (sk.length) L.push("أبرز المهارات: " + sk.slice(0, 3).join("، "));
  return L.slice(0, 3);
}
async function aiSummary(env, s) {
  if (!env.AI || String(s.text || "").trim().length < 120) return null;
  const prompt = `لخّص السيرة الذاتية التالية لمسؤول توظيف في 3 أسطر قصيرة بالعربية فقط، بدون اسم الشخص أو رقمه أو أي بيانات تواصل. أعد JSON فقط: {"lines": ["المؤهل: ...", "الخبرة: ...", "أبرز ما يميّزه: ..."]} — كل سطر أقل من 90 حرفاً، ولا تخترع معلومة غير موجودة.
السيرة:
"""${clip(s.text, 5000)}"""`;
  for (const model of AI_MODELS) {
    try {
      const r = await env.AI.run(model, { messages: [{ role: "user", content: prompt }], max_tokens: 300, temperature: 0.1 });
      let out = r && (r.response !== undefined ? r.response : r.result), j = null;
      if (out && typeof out === "object") j = out; else { const m = String(out || "").match(/\{[\s\S]*\}/); if (m) j = JSON.parse(m[0]); }
      const lines = j && Array.isArray(j.lines) ? j.lines.map(x => clip(x, 110)).filter(x => x && !/05\d{8}|@|\+966/.test(x)).slice(0, 3) : [];
      if (lines.length >= 2) return lines;
    } catch (e) {}
  }
  return null;
}
async function fillSummaries(env, ids) {
  for (const id of ids.slice(0, 6)) {
    const s = await env.DB.prepare("SELECT id, text, degree, years, tasks, skills FROM seekers WHERE id = ?").bind(id).first();
    if (!s) continue;
    const lines = (await aiSummary(env, s)) || sumFallback(s);
    await env.DB.prepare("UPDATE seekers SET summary = ? WHERE id = ?").bind(JSON.stringify(lines), id).run();
  }
}

function pub(s) { // ما يراه صاحب السيرة عن نفسه
  return { name: s.name, phone: s.phone, field: s.field, fieldName: FIELD_NAME[s.field] || "", titles: JSON.parse(s.titles || "[]"), tasks: s.tasks, years: s.years, degree: s.degree, skills: JSON.parse(s.skills || "[]"), city: s.city, fileName: s.file_name, consent: !!s.consent, status: s.status, updated: s.updated, expires: s.expires, slot: s.slot || 1 };
}
async function sha(s) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, "0")).join(""); }
// سطر في جرس «ما صار اليوم» بالبوابة (hubFeed) — يظهر لمن له صلاحية السير (cv.view) والأدمن
async function feed(ic, text, by) {
  try {
    const at = now(), id = "f-cv-" + at.toString(36) + tok(5), day = new Date(at + 3 * 36e5).toISOString().slice(0, 10); // يوم الرياض
    await fetch(`${FS_BASE}/hubFeed/${id}?key=${FS_KEY}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { id: { stringValue: id }, at: { integerValue: String(at) }, day: { stringValue: day }, perm: { stringValue: "cv.view" }, sec: { stringValue: "cv" }, ic: { stringValue: ic }, text: { stringValue: text }, by: { stringValue: by || "مفاتيح الفرص" }, byId: { stringValue: "ext" } } }) });
  } catch (e) {}
}
const isTest = id => String(id || "").startsWith("zz-");
// إشعار داخل البوابة (جرس مساحة العمل) لكل أدمن ومن له صلاحية السير — Firestore wsNotifs
async function hubNotify(text) {
  try {
    const r = await fetch(`${FS_BASE}/employees?key=${FS_KEY}&pageSize=300&mask.fieldPaths=role&mask.fieldPaths=perms`);
    const docs = ((await r.json()).documents || []).filter(d => { const f = d.fields || {}; return (f.role || {}).stringValue === "admin" || (((f.perms || {}).arrayValue || {}).values || []).some(v => v.stringValue === "cv.view"); });
    const at = now();
    await Promise.all(docs.map(d => { const to = d.name.split("/").pop(), id = "ntf-cv-" + tok(10);
      return fetch(`${FS_BASE}/wsNotifs/${id}?key=${FS_KEY}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { id: { stringValue: id }, to: { stringValue: to }, type: { stringValue: "cv-hired" }, text: { stringValue: text }, ref: { nullValue: null }, from: { stringValue: "مفاتيح الفرص" }, at: { integerValue: String(at) }, read: { booleanValue: false } } }) }); }));
  } catch (e) {}
}
// دخول المؤسس بحساب البوابة: يتحقق من توقيع رمز Firebase ثم من سجل الموظف (أدمن أو صلاحية cv.view)
let JWKS = null, JWKS_AT = 0; const STAFF = new Map();
function b64u(x) { x = x.replace(/-/g, "+").replace(/_/g, "/"); while (x.length % 4) x += "="; return Uint8Array.from(atob(x), c => c.charCodeAt(0)); }
async function staffOk(t) {
  if (!t) return false;
  const c = STAFF.get(t); if (c && c.exp > Date.now()) return c.ok;
  try {
    const [h, pl, sg] = t.split("."); if (!sg) return false;
    const hd = JSON.parse(new TextDecoder().decode(b64u(h))), P = JSON.parse(new TextDecoder().decode(b64u(pl)));
    const now = Date.now() / 1000;
    if (P.aud !== "awamia-zara" || P.iss !== "https://securetoken.google.com/awamia-zara" || !(P.exp > now) || !P.email) return false;
    if (!JWKS || Date.now() - JWKS_AT > 3600e3) { JWKS = (await (await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")).json()).keys || []; JWKS_AT = Date.now(); }
    const jwk = JWKS.find(k => k.kid === hd.kid); if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(sg), new TextEncoder().encode(h + "." + pl))) return false;
    const body = { structuredQuery: { from: [{ collectionId: "employees" }], where: { fieldFilter: { field: { fieldPath: "email" }, op: "EQUAL", value: { stringValue: String(P.email).toLowerCase() } } }, limit: 1 } };
    const r = await fetch(`${FS_BASE}:runQuery?key=${FS_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const f = (((await r.json())[0] || {}).document || {}).fields || {};
    const perms = ((f.perms || {}).arrayValue || {}).values || [];
    const ok = (f.role || {}).stringValue === "admin" || perms.some(v => v.stringValue === "cv.view");
    STAFF.set(t, { ok, admin: (f.role || {}).stringValue === "admin", perms: perms.map(v => v.stringValue), exp: Math.min(P.exp * 1000, Date.now() + 300e3) });
    return ok;
  } catch (e) { return false; }
}
// صلاحية محددة من صلاحيات البوابة (أو أدمن) — لإحصائيات الإعلام ضمن «وثّق»
async function staffCan(t, list) { if (!t) return false; await staffOk(t); const c = STAFF.get(t); return !!(c && (c.admin || (c.perms || []).some(x => list.includes(x)))); }
async function staffAdmin(t) { if (!await staffOk(t)) return false; const c = STAFF.get(t); return !!(c && c.admin); }
// ---------- إحصائيات الزوار ----------
const PAGES = { "/": "الصفحة الرئيسية", "/bayanat": "تسجيل بيانات المناسبات", "/submit.html": "تسجيل بيانات المناسبات", "/policy": "سياسة النشر", "/cv": "رفع السيرة الذاتية", "/cv/hired": "بلاغ التوظيف", "/hr": "بوابة المدربين", "/sponsor": "رعاية التقويم", "/live": "عدّاد التسجيل", "/turath": "الصور التاريخية" };
const RIY = 3 * 3600e3, DAY = 864e5;
async function trackIn(raw, ua, env) {
  if (/bot|crawl|spider|preview|facebookexternalhit|whatsapp|slurp|headless/i.test(ua)) return;
  let b; try { b = JSON.parse(raw); } catch (e) { return; }
  const v = clip(b.v, 24), sid = clip(b.s, 24); if (!v || !sid || !Array.isArray(b.e) || v.startsWith("zz")) return;
  const d = /mobile|android|iphone|ipad/i.test(ua) ? "m" : "d", t0 = now();
  const st = b.e.slice(0, 40).map(e => env.DB.prepare("INSERT INTO hits (t, v, s, p, k, l, x, d, r) VALUES (?,?,?,?,?,?,?,?,?)").bind(t0, v, sid, clip(e.p, 80).replace(/\/+$/, "") || "/", clip(e.k, 12), clip(e.l, 60), clip(e.x, 120), d, clip(e.r, 60)));
  if (st.length) await env.DB.batch(st);
  if (Math.random() < 0.01) await env.DB.prepare("DELETE FROM hits WHERE t < ? OR p LIKE '/zz%'").bind(t0 - 120 * DAY).run();
}
async function statsLive(db) {
  const t = now(), live = (await db.prepare("SELECT p, COUNT(DISTINCT s) AS n FROM hits WHERE t > ? GROUP BY p ORDER BY n DESC").bind(t - 120e3).all()).results || [];
  const feed = (await db.prepare("SELECT t, p, k, l, x, d FROM hits WHERE t > ? AND k IN ('view','click','ev') ORDER BY t DESC LIMIT 40").bind(t - DAY).all()).results || [];
  const d0 = Math.floor((t + RIY) / DAY) * DAY - RIY;
  const today = await db.prepare("SELECT SUM(k='view') AS views, COUNT(DISTINCT v) AS visitors, COUNT(DISTINCT s) AS sessions FROM hits WHERE t >= ?").bind(d0).first();
  return { now: t, live: { total: (await db.prepare("SELECT COUNT(DISTINCT s) AS n FROM hits WHERE t > ?").bind(t - 120e3).first()).n || 0, pages: live }, today, feed };
}
async function statsFull(db, days, page) {
  const t = now(), from = Math.floor((t + RIY) / DAY) * DAY - RIY - (days - 1) * DAY, pf = page ? " AND p = ?" : "", pa = page ? [page] : [];
  const q = (sql, ...a) => db.prepare(sql).bind(from, ...pa, ...a).all().then(r => r.results || []);
  const [daily, pages, clicks, refs, devs, hours, evs, newv, durs] = await Promise.all([
    q(`SELECT CAST((t + ${RIY}) / ${DAY} AS INTEGER) AS day, SUM(k='view') AS views, COUNT(DISTINCT v) AS visitors FROM hits WHERE t >= ?${pf} GROUP BY day ORDER BY day`),
    q(`SELECT p, SUM(k='view') AS views, COUNT(DISTINCT v) AS visitors, SUM(k='click') AS clicks FROM hits WHERE t >= ?${pf} GROUP BY p ORDER BY views DESC LIMIT 30`),
    q(`SELECT p, l, COUNT(*) AS n, COUNT(DISTINCT v) AS u FROM hits WHERE t >= ?${pf} AND k = 'click' AND l != '' GROUP BY p, l ORDER BY n DESC LIMIT 60`),
    q(`SELECT r, COUNT(*) AS n FROM hits WHERE t >= ?${pf} AND k = 'view' GROUP BY r ORDER BY n DESC LIMIT 12`),
    q(`SELECT d, COUNT(DISTINCT v) AS n FROM hits WHERE t >= ?${pf} GROUP BY d`),
    q(`SELECT CAST(((t + ${RIY}) % ${DAY}) / 3600000 AS INTEGER) AS h, SUM(k='view') AS n FROM hits WHERE t >= ?${pf} GROUP BY h`),
    q(`SELECT p, l, x, COUNT(*) AS n FROM hits WHERE t >= ?${pf} AND k = 'ev' GROUP BY p, l, x ORDER BY n DESC LIMIT 80`),
    q(`SELECT COUNT(DISTINCT v) AS n FROM hits WHERE t >= ?${pf} AND k = 'view' AND x = 'new'`),
    q(`SELECT p, AVG(CAST(l AS INTEGER)) AS sec, AVG(CAST(x AS INTEGER)) AS scroll, COUNT(*) AS n FROM hits WHERE t >= ?${pf} AND k = 'leave' GROUP BY p`)
  ]);
  return { from, days, daily, pages, clicks, refs, devs, hours, evs, newVisitors: (newv[0] || {}).n || 0, durs };
}
const vacPub = v => ({ id: v.id, title: v.title, title_en: v.title_en, company: v.company, city: v.city, tags: JSON.parse(v.tags || "[]"), intro: v.intro, duties: JSON.parse(v.duties || "[]"), quals: JSON.parse(v.quals || "[]"), exp: v.exp, status: v.status, created: v.created });
const lines = (x, n) => (Array.isArray(x) ? x : String(x || "").split(/\n+/)).map(l => clip(String(l).replace(/^[-•*\d.)\s]+/, ""), 200)).filter(Boolean).slice(0, n || 12);
async function adminOk(db, k) { if (!k) return false; const r = await db.prepare("SELECT v FROM meta WHERE k = 'admin'").first(); return !!r && r.v === await sha(k); }
async function logAct(db, who, act, ref) { try { await db.prepare("INSERT INTO log (t, who, act, ref) VALUES (?, ?, ?, ?)").bind(now(), who, act, ref || "").run(); } catch (e) {} }


// ===== سلايد الانستقرام في الصفحة الرئيسية: صورة المنشور + الإعجابات + التعليقات (من بيانات المعاينة العامة، مخزَّنة ساعة) =====
const IG_MON = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
function igNum(x) { if (!x) return 0; x = String(x).replace(/,/g, ""); const m = x.match(/^([\d.]+)\s*([KM]?)/i); if (!m) return 0; return Math.round(parseFloat(m[1]) * (/k/i.test(m[2]) ? 1e3 : /m/i.test(m[2]) ? 1e6 : 1)); }
function igUnesc(s) { return String(s || "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">"); }
async function igPost(code, ctx, db) {
  // آخر نتيجة ناجحة محفوظة في D1 (عامة لكل المناطق) وتُعرض فوراً؛ وإذا عمرها أكثر من ساعة تتحدّث بالخلفية — فلو رفض الانستقرام طلباً ما تختفي البطاقة
  const k = "ig:" + code; let old = null;
  try { const r = await db.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first(); if (r) old = JSON.parse(r.v); } catch (e) {}
  const save = n => db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)").bind(k, JSON.stringify(n)).run();
  if (old && Date.now() - (old.t || 0) < 3600e3) return old;
  if (old) { ctx.waitUntil(igFetch(code, old).then(n => n.ok ? save(n) : null).catch(() => {})); return old; }
  const n = await igFetch(code, null); if (n.ok) ctx.waitUntil(save(n).catch(() => {}));
  return n;
}
async function igFetch(code, old) {
  let out = { c: code, ok: false }, full = false;
  try {
    const dbg = [];
    const get = (u, hd) => fetch(u, { headers: hd }).then(r => { dbg.push(r.status); return r.text(); }).catch(er => { dbg.push("x"); return ""; });
    const h = await get("https://www.instagram.com/p/" + code + "/", { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Accept-Language": "en-US,en;q=0.9" });
    const e = await get("https://www.instagram.com/p/" + code + "/embed/captioned/", { "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)", "Accept-Language": "en-US,en;q=0.9" });
    out.dbg = dbg.join(",") + "|" + h.length + "|" + e.length;
    // indexOf بدل regex على صفحة ~600KB — حتى لا نتجاوز حد المعالجة في Cloudflare
    const meta = n => { let i = h.indexOf('property="' + n + '" content="'); if (i < 0) i = h.indexOf('name="' + n + '" content="'); if (i < 0) return ""; i = h.indexOf('content="', i) + 9; return igUnesc(h.slice(i, h.indexOf('"', i))); };
    const d = meta("og:description") || meta("description");
    const m = d.match(/([\d.,]+[KM]?) likes?, ([\d.,]+[KM]?) comments?/i), dt = d.match(/on ([A-Za-z]+) (\d+), (\d{4})/);
    // الصورة كاملة بدون قص (المعاينة og:image مقصوصة مربعاً): من صفحة التضمين، بأقرب مقاس لـ 640
    let img = "";
    const ti = e.indexOf('class="EmbeddedMediaImage"'), tag = ti < 0 ? "" : e.slice(e.lastIndexOf("<img", ti), e.indexOf(">", ti) + 1);
    const ss = (tag.match(/srcset="([^"]*)"/) || [])[1];
    if (ss) { const c = igUnesc(ss).split(/,\s*(?=https:)/).map(x => { const p = x.trim().split(/\s+/); return { u: p[0], w: parseInt(p[1]) || 0 }; }).filter(x => x.u).sort((a, b) => a.w - b.w); img = (c.find(x => x.w >= 640) || c[c.length - 1] || {}).u || ""; }
    if (!img) img = igUnesc((tag.match(/src="([^"]*)"/) || [])[1] || "");
    full = !!img; if (!img) img = (old && old.full && old.img) || meta("og:image"); else full = true; if (old && old.full && !tag) full = true;
    let likes = m ? igNum(m[1]) : null;
    if (likes == null) { const li = e.indexOf(' likes</a>'); if (li > 0) likes = igNum(e.slice(e.lastIndexOf(">", li) + 1, li)); }
    if (img) out = { c: code, ok: true, dbg: out.dbg, img, likes, comments: m ? igNum(m[2]) : null, date: dt ? dt[3] + "-" + String(IG_MON[dt[1]] || 1).padStart(2, "0") + "-" + dt[2].padStart(2, "0") : "" };
  } catch (err) {}
  if (out.ok) { out.full = full; out.t = full ? Date.now() : Date.now() - 3000e3; delete out.dbg; if (old) { if (out.comments == null) out.comments = old.comments; if (out.likes == null) out.likes = old.likes; if (!out.date) out.date = old.date; } }
  return out;
}

// ===== السلايد التلقائي: آخر منشورات حساب الجمعية عبر Instagram API (المفتاح IG_TOKEN سرّي في Cloudflare) =====
const IG_USER = "17841404127087108", IG_TAGS = /#(تهنئة|قدوم_مولود|قدوم_مولودة|عقد_قران|تعزية|فخر_عوام|تخرج|تخرّج|زواج|زفاف)/; // المنشور يُحسب مرة واحدة مهما تعددت هاشتاقاته
// نوع المنشور من هاشتاقه — أول هاشتاق مطابق يحدد النوع (المنشور يُحسب مرة واحدة)
function igType(cap) {
  const m = String(cap || "").match(IG_TAGS); if (!m) return "";
  const t = m[1]; return /قدوم_مولود/.test(t) ? "birth" : /عقد_قران|زواج|زفاف/.test(t) ? "marriage" : t === "تعزية" ? "condolence" : t === "فخر_عوام" ? "pride" : /تخر/.test(t) ? "grad" : "congrats";
}
// ===== شريط التهاني أعلى الصفحة الرئيسية: من المناسبات المسجّلة اللي حالتها «تم النشر» (أسماء منشورة أصلاً) — بدون الوفيات =====
function fsVal(v) { if (!v) return ""; return v.stringValue != null ? v.stringValue : v.integerValue != null ? Number(v.integerValue) : v.doubleValue != null ? v.doubleValue : ""; }
async function tickerFetch() {
  const pub = await (await fetch(FS_BASE + "/eventsMeta/publish?key=" + FS_KEY)).json();
  const st = {}; Object.keys((pub && pub.fields) || {}).forEach(k => { st[k] = fsVal(pub.fields[k]); });
  const fields = ["category", "gender", "fullName", "fatherName", "husbandName", "title", "occasionType", "university", "_m", "createdAt"];
  const q = { structuredQuery: { from: [{ collectionId: "events" }], select: { fields: fields.map(f => ({ fieldPath: f })) }, orderBy: [{ field: { fieldPath: "_m" }, direction: "DESCENDING" }], limit: 400 } };
  const rows = await (await fetch(FS_BASE + ":runQuery?key=" + FS_KEY, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q) })).json();
  const out = [];
  for (const r of rows || []) {
    const d = r.document; if (!d) continue; const id = d.name.split("/").pop(); if (st[id] !== "published") continue;
    const g = k => String(fsVal(d.fields[k]) || "").replace(/\s+/g, " ").trim(), fem = /أنث/.test(g("gender"));
    let t = "", ic = "";
    switch (g("category")) {
      case "births": if (g("fatherName")) { t = "مبارك لـ " + g("fatherName") + " قدوم " + (fem ? "مولودته" : "مولوده") + (g("fullName") ? " «" + g("fullName") + "»" : ""); ic = "🍼"; } break;
      case "marriages": if (g("husbandName")) { t = "ألف مبروك عقد قران " + g("husbandName"); ic = "💍"; } break;
      case "congrats": if (g("fullName")) { t = "ألف مبروك " + (g("title") ? g("title") + " " : "") + g("fullName") + (g("occasionType") ? " — " + g("occasionType") : ""); ic = "🎉"; } break;
      case "graduates": if (g("fullName")) { t = "مبارك تخرّج " + (fem ? "الخريجة " : "الخريج ") + g("fullName") + (g("university") ? " من " + g("university") : ""); ic = "🎓"; } break;
    }
    if (t) out.push({ t: t.slice(0, 140), ic, k: g("category"), at: Number(fsVal(d.fields._m) || fsVal(d.fields.createdAt) || 0) });
    if (out.length >= 80) break;
  }
  return { ok: true, t: Date.now(), items: out };
}
async function ticker(env, ctx, force) {
  let old = null; try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k = 'ticker'").first(); if (r) old = JSON.parse(r.v); } catch (e) {}
  const run = () => tickerFetch().then(async n => { if (n.items.length) await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('ticker', ?)").bind(JSON.stringify(n)).run(); return n; });
  if (!force && old && Date.now() - old.t < 3600e3) return old;
  if (!force && old) { ctx.waitUntil(run().catch(() => {})); return old; }
  const n = await run().catch(e => ({ ok: false, err: String(e).slice(0, 120), items: [] }));
  return n.items.length ? n : (old || n);
}
// ===== ألبوم الخريجين: الخريجون اللي حالتهم «تم النشر» فقط — بدون جوال ولا بريد ولا صور =====
async function gradsFetch() {
  const pub = await (await fetch(FS_BASE + "/eventsMeta/publish?key=" + FS_KEY)).json();
  const st = {}; Object.keys((pub && pub.fields) || {}).forEach(k => { st[k] = fsVal(pub.fields[k]); });
  const fl = ["fullName", "gender", "university", "specialization", "degree", "honor", "country", "gregorianYear"];
  const q = { structuredQuery: { from: [{ collectionId: "events" }], where: { fieldFilter: { field: { fieldPath: "category" }, op: "EQUAL", value: { stringValue: "graduates" } } }, select: { fields: fl.map(f => ({ fieldPath: f })) } } };
  const rows = await (await fetch(FS_BASE + ":runQuery?key=" + FS_KEY, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(q) })).json();
  const out = [];
  for (const r of rows || []) {
    const d = r.document; if (!d) continue; if (st[d.name.split("/").pop()] !== "published") continue;
    const g = k => String(fsVal(d.fields[k]) || "").replace(/\s+/g, " ").trim();
    if (!g("fullName")) continue;
    out.push({ n: g("fullName"), f: /أنث|انث/.test(g("gender")) ? 1 : 0, u: g("university"), s: g("specialization"), d: g("degree"), h: /شرف/.test(g("honor")) ? g("honor") : "", c: g("country"), y: g("gregorianYear") });
  }
  out.sort((a, b) => a.n.localeCompare(b.n, "ar"));
  return { ok: true, t: Date.now(), grads: out };
}
async function grads(env, ctx) {
  let old = null; try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k = 'grads'").first(); if (r) old = JSON.parse(r.v); } catch (e) {}
  const run = () => gradsFetch().then(async n => { if (n.grads.length) await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('grads', ?)").bind(JSON.stringify(n)).run(); return n; });
  if (old && Date.now() - old.t < 6 * 3600e3) return old;
  if (old) { ctx.waitUntil(run().catch(() => {})); return old; }
  return run().catch(e => ({ ok: false, err: String(e).slice(0, 120), grads: [] }));
}
// ===== بيانات من موقع الجمعية awamiach.sa: حملة المبنى الإداري + الأخبار + التبرع بالدم (تتحدّث كل ساعة) =====
const AW = "https://www.awamiach.sa", AW_CAMP = "/projects/مبادرة-ألف-في-ألف-للصدقة-الجارية-للمبنى-الإداري/";
const AR_MON = { "يناير": 1, "فبراير": 2, "مارس": 3, "ابريل": 4, "أبريل": 4, "مايو": 5, "يونيو": 6, "يوليو": 7, "اغسطس": 8, "أغسطس": 8, "سبتمبر": 9, "اكتوبر": 10, "أكتوبر": 10, "نوفمبر": 11, "ديسمبر": 12 };
function awDate(t) { const m = String(t).match(/(\d{1,2})\s+([\u0600-\u06FF]+)\s+(\d{4})/); if (!m || !AR_MON[m[2]]) return ""; return m[3] + "-" + String(AR_MON[m[2]]).padStart(2, "0") + "-" + m[1].padStart(2, "0"); }
const awAbs = u => !u ? "" : /^https?:/.test(u) ? u : AW + "/" + u.replace(/^\//, "");
async function awPage(n) {
  const h = await (await fetch(AW + "/news/" + (n > 1 ? "?page=" + n : ""), { headers: { "User-Agent": "Mozilla/5.0 (compatible; gzara.org)" } })).text();
  const out = [], re = /class=generic_block4 href="([^"]+)"[\s\S]*?url\('([^']*)'\)[\s\S]*?<h2>([^<]+)<\/h2>\s*<small>([^<]+)<\/small>/g; let m;
  while ((m = re.exec(h))) out.push({ t: igUnesc(m[3]).trim(), url: awAbs(encodeURI(decodeURI(m[1]))), img: awAbs(m[2]), date: awDate(m[4]) });
  return out;
}
async function awamiaFetch() {
  const year = String(new Date().getFullYear());
  const camp = await fetch(AW + encodeURI(AW_CAMP), { headers: { "User-Agent": "Mozilla/5.0 (compatible; gzara.org)" } }).then(r => r.text()).catch(() => "");
  const cm = camp.match(/تم التبرع بـ\s*<span>([\d,]+)<\/span>\s*ريال من\s*<span>([\d,]+)<\/span>/), ci = camp.match(/og:image" content="([^"]+)"/);
  let news = [];
  for (let p = 1; p <= 16; p += 4) {
    const batch = await Promise.all([p, p + 1, p + 2, p + 3].map(n => awPage(n).catch(() => [])));
    batch.forEach(b => { news = news.concat(b); });
    const last = news[news.length - 1]; if (!last || (last.date && last.date.slice(0, 4) < year)) break;
  }
  const seen = {}; news = news.filter(n => n.url && !seen[n.url] && (seen[n.url] = 1));
  const blood = news.filter(n => /(\d+)\s*(?:وحدة|وحدات)\s*دم/.test(n.t)).map(n => ({ t: n.t, url: n.url, img: n.img, date: n.date, units: +n.t.match(/(\d+)\s*(?:وحدة|وحدات)\s*دم/)[1] }));
  const building = news.filter(n => /المبنى الإداري|مبناها الإداري|مبنى الجمعية/.test(n.t)).slice(0, 12);
  return { ok: true, t: Date.now(), campaign: cm ? { raised: +cm[1].replace(/,/g, ""), target: +cm[2].replace(/,/g, ""), img: ci ? ci[1] : "", url: AW + encodeURI(AW_CAMP) } : null,
    news: news.filter(n => !/وفاة|رحمة الله|انتقل إلى/.test(n.t)).slice(0, 12), blood: { year, items: blood.slice(0, 60) }, building };
}
async function awamia(env, ctx) {
  let old = null; try { const r = await env.DB.prepare("SELECT v FROM meta WHERE k = 'awamia'").first(); if (r) old = JSON.parse(r.v); } catch (e) {}
  const run = () => awamiaFetch().then(async n => { if (n.news.length) await env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('awamia', ?)").bind(JSON.stringify(n)).run(); return n; });
  if (old && Date.now() - old.t < 3600e3) return old;
  if (old) { ctx.waitUntil(run().catch(() => {})); return old; }
  return run().catch(e => ({ ok: false, err: String(e).slice(0, 120) }));
}
async function igToken(env, db) {
  // مفاتيح IGAA تنتهي بعد 60 يوماً: نجدّدها أسبوعياً ونحفظ الجديد في D1 — مفاتيح EAA (مستخدم النظام) لا تنتهي
  let tok = env.IG_TOKEN || "";
  try { const r = await db.prepare("SELECT v FROM meta WHERE k = 'igtok'").first(); if (r) { const o = JSON.parse(r.v); if (o.src === tok.slice(-12) && o.tok) tok = o.tok; } } catch (e) {}
  return tok;
}
async function igRefreshTok(env, db, tok) {
  if (!/^IG/.test(tok)) return;
  try {
    const r = await db.prepare("SELECT v FROM meta WHERE k = 'igtok'").first(); const o = r ? JSON.parse(r.v) : null;
    if (o && o.src === (env.IG_TOKEN || "").slice(-12) && Date.now() - (o.t || 0) < 7 * 864e5) return;
    const j = await (await fetch("https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=" + encodeURIComponent(tok))).json();
    if (j.access_token) await db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('igtok', ?)").bind(JSON.stringify({ tok: j.access_token, t: Date.now(), src: (env.IG_TOKEN || "").slice(-12) })).run();
  } catch (e) {}
}
async function igFeedFetch(env, db) {
  const tok = await igToken(env, db); if (!tok) return { ok: false, err: "notoken" };
  const fields = "id,caption,permalink,media_type,media_url,thumbnail_url,timestamp,like_count,comments_count";
  const base = /^IG/.test(tok) ? "https://graph.instagram.com/v21.0/me/media" : "https://graph.facebook.com/v21.0/" + IG_USER + "/media";
  const j = await (await fetch(base + "?fields=" + fields + "&limit=60&access_token=" + encodeURIComponent(tok))).json();
  if (!j.data) return { ok: false, err: (j.error && (j.error.code + " " + j.error.message)) || "api" };
  const all = j.data.map(m => { const cap = String(m.caption || ""); return { c: (String(m.permalink || "").match(/\/(?:p|reel|tv)\/([^/]+)/) || [])[1] || m.id, link: m.permalink, ok: true, full: true, img: m.media_type === "VIDEO" ? (m.thumbnail_url || "") : (m.media_url || ""), likes: m.like_count == null ? null : m.like_count, comments: m.comments_count == null ? null : m.comments_count, date: String(m.timestamp || "").slice(0, 10), ts: Date.parse(m.timestamp || "") || 0, type: igType(cap), cap: cap.replace(/#[^\s#]+/g, "").replace(/[\u2068\u2069\u200e\u200f]/g, "").replace(/\s+/g, " ").trim().slice(0, 600) }; }).filter(p => p.img);
  const seen = {}; return { ok: true, t: Date.now(), posts: all.filter(p => p.type && !seen[p.c] && (seen[p.c] = 1)).slice(0, 24), album: all.map(p => ({ c: p.c, link: p.link, img: p.img, date: p.date, likes: p.likes, comments: p.comments, type: p.type, cap: p.cap.slice(0, 300) })), total: all.length };
}
async function igFeed(env, db, ctx, force) {
  let old = null; try { const r = await db.prepare("SELECT v FROM meta WHERE k = 'igfeed'").first(); if (r) old = JSON.parse(r.v); } catch (e) {}
  const save = n => db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('igfeed', ?)").bind(JSON.stringify(n)).run();
  const run = () => igFeedFetch(env, db).then(async n => { if (n.ok && n.posts.length) await save(n); igToken(env, db).then(t => igRefreshTok(env, db, t)); return n; });
  if (!force && old && Date.now() - old.t < 3600e3) return old;
  if (!force && old) { ctx.waitUntil(run().catch(() => {})); return old; }
  const n = await run().catch(e => ({ ok: false, err: String(e).slice(0, 100) }));
  return n.ok && n.posts.length ? n : (old || n);
}

// ===== «اسأل الجمعية»: مساعد يجاوب من معلومات الجمعية والبوابة فقط =====
const ASK_KB = `جمعية العوامية الخيرية للخدمات الاجتماعية: تأسست عام 1387هـ وسُجّلت رسمياً برقم 11 بتاريخ 1389/10/26هـ نتيجة اندماج جمعية الأمل الخيرية والصندوق الخيري.
الرسالة: نؤمن بأن العطاء أمانة ومسؤولية، ونسعى لدعم الفئات الأكثر احتياجًا وتنمية المجتمع ببرامج مستدامة. الرؤية: نموذج رائد في العمل الخيري. القيم: المسؤولية، الشفافية، العدالة، المساءلة.
الأهداف: تحسين المستوى المعيشي للمستفيدين، تدريب أبناء المستفيدين وتأهيلهم لسوق العمل، المساعدات الطارئة، الدعم المالي للمحتاجين، المشاريع الموسمية.
اللجان: جمع الملابس المستخدمة، المساعدات، تمكين الأسرة، الإدارية والمالية، المراجعة الداخلية، الترشيحات والمكافآت، الخدمات، والفعاليات والأنشطة.
التواصل: هاتف 0138557005، واتساب 0543467704، فاكس 0138552455، لجنة الدورات 0138552415، البريد Info@awamiach.org. العنوان: العوامية - حي الريف - شارع الإمام علي بن أبي طالب، القطيف. استفسارات الكفارات: 0505867801.
موقع الجمعية: https://www.awamiach.sa — التبرع للمشاريع: https://www.awamiach.sa/projects/ — طلب إعانة (يحتاج تسجيل حساب في موقع الجمعية): https://www.awamiach.sa/help-request/ — تقديم شكوى أو اقتراح: https://www.awamiach.sa/contact/ — التقارير السنوية: https://www.awamiach.sa/annual-report/
مشاريع التبرع: صدقات عامة (تفريج كربة)، صدقة الجمعة، صدقة الطريق، صدقة ليلة الوحشة عن المتوفي، كفالة أسرة، كفالة الأيتام، كفالة طالب، تيسير الزواج، إيجار المساكن، الرعاية الصحية، الكفارات والفدية، ومبادرة «ألف في ألف» للمبنى الإداري.
الكفارات حسب الجمعية: كفارة الإفطار العمد في رمضان 540 ريال عن كل يوم (قيمة 60 كيلو أرز، ويجب القضاء). كفارة إفطار يوم القضاء الواجب بعد الزوال 90 ريال عن كل يوم (10 كيلو أرز، ويجب القضاء). فدية تأخير قضاء الصيام حتى دخول رمضان التالي 9 ريالات عن كل يوم مع القضاء. فدية إفطار المريض الذي استمر مرضه لرمضان التالي 9 ريالات عن كل يوم بدون قضاء. حاسبة الكفارات: https://gzara.org/kaffarat/
بوابة زارة (gzara.org): منصة الجمعية للمناسبات الاجتماعية. تسجيل مناسبة (تخرج، مولود، عقد قران، تهنئة) مجاناً من https://gzara.org/bayanat/ بدون حساب، ثم تراجعها الجمعية وتنشرها. بعد التسجيل يحصل صاحب الطلب على رابط لمتابعة حالة طلبه. أخبار الوفيات تُنشر بعد تأكيد الخبر.
صفحات البوابة: مناسبات الأسبوع https://gzara.org/week/ — حملة المبنى https://gzara.org/mabna/ — التبرع بالدم https://gzara.org/blood/ — معرض الصور https://gzara.org/album/ — دليل الخدمات https://gzara.org/guide/ — المقترحات https://gzara.org/suggest/
التبرع بالدم: حملة أسبوعية كل اثنين مساءً بمستشفى الأمير محمد بن فهد العام والأمراض الوراثية بتنظيم لجنة الفعاليات والأنشطة. وحدة التبرع تستقبل المتبرعين من الجنسين من الأحد إلى الخميس 8 صباحاً - 3 عصراً، والاثنين حتى 8 مساءً. خذ الهوية الوطنية.`;
async function askAI(env, ctx, q, hist) {
  let live = "";
  try {
    const a = await awamia(env, ctx);
    if (a && a.campaign) live += `\nحملة ألف في ألف للمبنى الإداري: تم جمع ${a.campaign.raised.toLocaleString("en-US")} ريال من ${a.campaign.target.toLocaleString("en-US")}. السهم 1000 ريال، نصف السهم 500. رابط التبرع: ${a.campaign.url}`;
    if (a && a.blood) { const y = a.blood.year, it = (a.blood.items || []).filter(x => x.date && x.date.startsWith(y)); live += `\nوحدات الدم في ${y}: ${it.reduce((s, x) => s + x.units, 0)} وحدة من ${it.length} حملة.`; }
    if (a && a.news) live += "\nآخر أخبار الجمعية: " + a.news.slice(0, 6).map(n => n.date + " " + n.t).join(" | ");
  } catch (e) {}
  const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
  const sys = `أنت «مساعد بوابة زارة» لجمعية العوامية الخيرية. اليوم ${today}. جاوب بالعربي بلهجة خليجية مهذبة ومختصرة (3 إلى 5 أسطر)، ادخل في الجواب مباشرة بدون تعريف بنفسك، وإذا ما تعرف قل «ما عندي معلومة أكيدة عن هذا»، واذكر الرابط المناسب كاملاً إن وُجد.
اعتمد فقط على المعلومات التالية. إذا السؤال خارجها أو ما عندك جواب أكيد، قل إنك ما تعرف ووجّه السائل لواتساب الجمعية 0543467704 أو هاتف 0138557005. لا تخترع أرقاماً أو مواعيد أو أحكاماً شرعية غير المذكورة. لا تطلب بيانات شخصية.
المعلومات:
${ASK_KB}${live}`;
  const msgs = [{ role: "system", content: sys }].concat((hist || []).slice(-4).map(m => ({ role: m.r === "a" ? "assistant" : "user", content: String(m.t || "").slice(0, 600) })), [{ role: "user", content: q }]);
  for (const model of ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-4-scout-17b-16e-instruct", "@cf/mistralai/mistral-small-3.1-24b-instruct"]) {
    try { const r = await env.AI.run(model, { messages: msgs, max_tokens: 400, temperature: 0.2 }); const t = String((r && (r.response || (r.result && r.result.response))) || "").trim(); if (t) return t; } catch (e) {}
  }
  return "";
}
// ===== صندوق المقترحات: يُحفظ في D1 ويوصل إشعار لجرس البوابة (للأدمن) =====
async function suggFeed(text) {
  try {
    const at = now(), id = "f-sg-" + at.toString(36) + tok(5), day = new Date(at + 3 * 36e5).toISOString().slice(0, 10);
    await fetch(`${FS_BASE}/hubFeed/${id}?key=${FS_KEY}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { id: { stringValue: id }, at: { integerValue: String(at) }, day: { stringValue: day }, perm: { stringValue: "admin" }, sec: { stringValue: "suggest" }, ic: { stringValue: "💡" }, text: { stringValue: text }, by: { stringValue: "صندوق المقترحات" }, byId: { stringValue: "ext" } } }) });
  } catch (e) {}
}
async function iph(req) { return (await sha((req.headers.get("CF-Connecting-IP") || "") + "|zara")).slice(0, 16); }


// ===== الصور التاريخية (gzara.org/turath): صور قديمة للعوامية والقطيف يرفعها الأهالي — R2 خاص (CV_BUCKET تحت heritage/) + D1 =====
const HER_MAX = 10 * 1024 * 1024; // حد الصورة الواحدة: 10 ميقا
const HER_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif", "image/tiff": "tif" };
const HER_ST = ["new", "approved", "rejected"];
async function herSchema(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS heritage (id TEXT PRIMARY KEY, t INTEGER, place TEXT, source TEXT, taken TEXT, name TEXT, phone TEXT, ip TEXT, file_key TEXT, thumb_key TEXT, file_type TEXT, file_name TEXT, size INTEGER, w INTEGER, h INTEGER, status TEXT DEFAULT 'new', note TEXT, updated INTEGER, by TEXT)").run();
  try { await db.prepare("ALTER TABLE heritage ADD COLUMN approved INTEGER").run(); } catch (e) {} // وقت الاعتماد — يرتّب رابط الون درايف
}
// رابط الون درايف (Power Automate): مفتاح سري واحد في D1، وروابط الصور موقّعة منه
async function herKey(db) {
  await db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)").run();
  let k = await metaGet(db, "heritage_feed"); if (!k) { k = "hf-" + tok(28); await metaSet(db, "heritage_feed", k); }
  return k;
}
async function herSig(key, id) {
  const ck = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", ck, new TextEncoder().encode(id)))].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}
const herSafe = (t, n) => clip(t, 200).replace(/[\\/:*?"<>|#%{}~&]/g, "-").replace(/\.+$/, "").replace(/\s+/g, " ").trim().slice(0, n);
// مسار الصورة في الون درايف: مجلد باسم البلدة (أول جزء من الموقع)، واسم الملف فيه الموقع والتاريخ والمصدر
function herPath(r) {
  const town = herSafe(String(r.place || "").split(/\s[—–-]\s|،|,/)[0], 40) || "بدون موقع";
  const ext = HER_TYPES[r.file_type] || "jpg";
  const name = [r.taken, r.place, r.source ? "تصوير " + r.source : ""].filter(Boolean).map(x => herSafe(x, 60)).filter(Boolean).join(" — ");
  return town + "/" + (name || "صورة") + " (" + r.id.slice(3) + ")." + ext;
}
const xe = t => String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
async function herFeed(text) {
  try {
    const at = now(), id = "f-hr-" + at.toString(36) + tok(5), day = new Date(at + 3 * 36e5).toISOString().slice(0, 10);
    await fetch(`${FS_BASE}/hubFeed/${id}?key=${FS_KEY}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { id: { stringValue: id }, at: { integerValue: String(at) }, day: { stringValue: day }, perm: { stringValue: "heritage.view" }, sec: { stringValue: "heritage" }, ic: { stringValue: "🏛️" }, text: { stringValue: text }, by: { stringValue: "الصور التاريخية" }, byId: { stringValue: "ext" } } }) });
  } catch (e) {}
}
function herType(file) {
  const t = String(file.type || "").toLowerCase(), n = String(file.name || "").toLowerCase();
  if (HER_TYPES[t]) return t === "image/heif" ? "image/heic" : t;
  if (/\.jpe?g$/.test(n)) return "image/jpeg"; if (/\.png$/.test(n)) return "image/png"; if (/\.webp$/.test(n)) return "image/webp";
  if (/\.hei[cf]$/.test(n)) return "image/heic"; if (/\.tiff?$/.test(n)) return "image/tiff";
  return "";
}

// ===== إحصائيات الإعلام (وثّق ← إحصائيات الإعلام): لقطة يومية تلقائية + إدخال يدوي للمنصات بلا API =====
// إنستقرام تلقائي (المتابعون، عدد المنشورات والريلز، الوصول/المشاهدات إن سمح المفتاح) + أخبار موقع الجمعية بالعدّ.
// اللقطة تُؤخذ مرة باليوم عند أول زيارة للبوابة (بدون Cron)، والأرشيف القديم يُسحب على دفعات صغيرة.
const MEDIA_FROM = "2024-01-01";
const MEDIA_SEED = { "2024": { "f:instagram": 8304, "f:whatsapp": 4288, "f:tiktok": 1775, "f:snapchat": 1561, "f:x": 775, "f:facebook": 655, "f:telegram": 125, "f:linkedin": 116, "p:instagram": 900, "p:reels": 40, "p:x": 900, "p:facebook": 900, "w:community": 30, "w:obit": 86, "w:opinion": 31, "w:assoc": 148 },
  "2025": { "f:instagram": 9438, "f:whatsapp": 5532, "f:tiktok": 2043, "f:snapchat": 1580, "f:x": 816, "f:facebook": 692, "f:telegram": 132, "f:linkedin": 123, "p:instagram": 817, "p:reels": 48, "p:x": 817, "p:facebook": 817, "w:community": 36, "w:obit": 101, "w:opinion": 51, "w:assoc": 117 } };
const MEDIA_PLATS = ["instagram", "whatsapp", "tiktok", "snapchat", "x", "facebook", "telegram", "linkedin"];
const ksaDay = (t) => new Date((t || Date.now()) + 3 * 3600e3).toISOString().slice(0, 10);
async function mediaSchema(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS media_snap (day TEXT, plat TEXT, followers INTEGER, posts INTEGER, extra TEXT, src TEXT, by TEXT, PRIMARY KEY (day, plat))"),
    db.prepare("CREATE TABLE IF NOT EXISTS ig_media (id TEXT PRIMARY KEY, ts INTEGER, day TEXT, kind TEXT, likes INTEGER, comments INTEGER, link TEXT, img TEXT, cap TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS site_posts (url TEXT PRIMARY KEY, day TEXT, title TEXT, img TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS fb_posts (id TEXT PRIMARY KEY, day TEXT, link TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS media_base (year TEXT, k TEXT, v INTEGER, by TEXT, t INTEGER, PRIMARY KEY (year, k))"),
    db.prepare("CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)")
  ]);
  const n = await db.prepare("SELECT COUNT(*) AS n FROM media_base").first();
  if (!n || !n.n) { const st = []; for (const y in MEDIA_SEED) for (const k in MEDIA_SEED[y]) st.push(db.prepare("INSERT OR IGNORE INTO media_base (year, k, v, by, t) VALUES (?,?,?,?,?)").bind(y, k, MEDIA_SEED[y][k], "التقرير السنوي " + y, now())); await db.batch(st); }
}
async function metaGet(db, k) { try { const r = await db.prepare("SELECT v FROM meta WHERE k = ?").bind(k).first(); return r ? JSON.parse(r.v) : null; } catch (e) { return null; } }
const metaSet = (db, k, v) => db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)").bind(k, JSON.stringify(v)).run();
function igBase(tok) { return /^IG/.test(tok) ? "https://graph.instagram.com/v21.0/me" : "https://graph.facebook.com/v21.0/" + IG_USER; }
const IG_MF = "id,timestamp,media_type,media_product_type,like_count,comments_count,permalink,thumbnail_url,media_url,caption";
function igRow(db, m) {
  const kind = m.media_product_type === "REELS" ? "reel" : m.media_product_type === "STORY" ? "story" : "post";
  const ts = Date.parse(m.timestamp || "") || 0;
  return db.prepare("INSERT OR REPLACE INTO ig_media (id, ts, day, kind, likes, comments, link, img, cap) VALUES (?,?,?,?,?,?,?,?,?)")
    .bind(m.id, ts, ksaDay(ts), kind, m.like_count == null ? null : m.like_count, m.comments_count == null ? null : m.comments_count, m.permalink || "", (m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url) || "", String(m.caption || "").replace(/#[^\s#]+/g, "").replace(/\s+/g, " ").trim().slice(0, 140));
}
async function igPage(tok, after) {
  return (await fetch(igBase(tok) + "/media?fields=" + IG_MF + "&limit=100" + (after ? "&after=" + encodeURIComponent(after) : "") + "&access_token=" + encodeURIComponent(tok))).json();
}
// فيسبوك: صفحة الجمعية عبر مفتاح مستخدم النظام نفسه (IG_TOKEN) → مفتاح الصفحة (لا ينتهي) يُحفظ في meta
const FB_PAGE = "419857618403283";
async function fbPageTok(env, db) {
  const tok = await igToken(env, db); if (!tok || /^IG/.test(tok)) return "";
  const c = await metaGet(db, "fb_ptok"), src = tok.slice(-12);
  if (c && c.src === src && c.tok) return c.tok;
  const j = await (await fetch("https://graph.facebook.com/v21.0/" + FB_PAGE + "?fields=access_token&access_token=" + encodeURIComponent(tok))).json();
  if (!j.access_token) throw new Error((j.error && (j.error.code + " " + String(j.error.message || "").slice(0, 80))) || "page token");
  await metaSet(db, "fb_ptok", { tok: j.access_token, src }); return j.access_token;
}
async function fbPage(ptok, after) {
  return (await fetch("https://graph.facebook.com/v21.0/" + FB_PAGE + "/published_posts?fields=id,created_time,permalink_url&limit=100" + (after ? "&after=" + encodeURIComponent(after) : "") + "&access_token=" + encodeURIComponent(ptok))).json();
}
const fbRow = (db, m) => db.prepare("INSERT OR IGNORE INTO fb_posts (id, day, link) VALUES (?,?,?)").bind(m.id, ksaDay(Date.parse(m.created_time || "") || 0), m.permalink_url || "");
async function mediaDaily(env, db, day) {
  const tok = await igToken(env, db), out = { day };
  if (tok) {
    try {
      const me = await (await fetch(igBase(tok) + "?fields=followers_count,media_count&access_token=" + encodeURIComponent(tok))).json();
      const extra = {};
      // الوصول والمشاهدات والتفاعل ليوم أمس — تحتاج صلاحية الإحصائيات في المفتاح؛ إن غابت تبقى فارغة
      const until = Math.floor(Date.parse(day + "T00:00:00+03:00") / 1000), since = until - 86400;
      try {
        const ins = await (await fetch(igBase(tok) + "/insights?metric=reach,views,profile_views,accounts_engaged,total_interactions,likes,comments,shares,saves&period=day&metric_type=total_value&since=" + since + "&until=" + until + "&access_token=" + encodeURIComponent(tok))).json();
        if (ins.data) ins.data.forEach(d => { extra[d.name] = (d.total_value && d.total_value.value) || 0; }); else extra.err = (ins.error && (ins.error.code + " " + String(ins.error.message || "").slice(0, 80))) || "insights";
      } catch (e) { extra.err = "insights"; }
      if (me.followers_count != null) await db.prepare("INSERT OR REPLACE INTO media_snap (day, plat, followers, posts, extra, src, by) VALUES (?,?,?,?,?,?,?)").bind(day, "instagram", me.followers_count, me.media_count == null ? null : me.media_count, JSON.stringify(extra), "api", "").run();
      else out.igErr = (me.error && (me.error.code + " " + String(me.error.message || "").slice(0, 80))) || "api";
      // المنشورات الجديدة (وتحديث الإعجابات لآخر 100)
      const j = await igPage(tok, "");
      if (j.data && j.data.length) await db.batch(j.data.map(m => igRow(db, m)));
    } catch (e) { out.igErr = String(e).slice(0, 80); }
  }
  try {
    const pt = await fbPageTok(env, db);
    if (pt) {
      const pg = await (await fetch("https://graph.facebook.com/v21.0/" + FB_PAGE + "?fields=followers_count,fan_count&access_token=" + encodeURIComponent(pt))).json();
      if (pg.followers_count != null || pg.fan_count != null) await db.prepare("INSERT OR REPLACE INTO media_snap (day, plat, followers, posts, extra, src, by) VALUES (?,?,?,?,?,?,?)").bind(day, "facebook", pg.followers_count != null ? pg.followers_count : pg.fan_count, null, JSON.stringify({ fans: pg.fan_count == null ? null : pg.fan_count }), "api", "").run();
      else out.fbErr = (pg.error && (pg.error.code + " " + String(pg.error.message || "").slice(0, 80))) || "fb";
      const j = await fbPage(pt, ""); if (j.data && j.data.length) await db.batch(j.data.map(m => fbRow(db, m))); else if (j.error) out.fbErr = j.error.code + " " + String(j.error.message || "").slice(0, 80);
    }
  } catch (e) { out.fbErr = String(e.message || e).slice(0, 100); }
  try {
    for (let n = 1; n <= 4; n++) {
      const items = await awPage(n); if (!items.length) break;
      const urls = items.map(i => i.url), have = (await db.prepare("SELECT COUNT(*) AS n FROM site_posts WHERE url IN (" + urls.map(() => "?").join(",") + ")").bind(...urls).first()).n;
      await db.batch(items.map(i => db.prepare("INSERT OR IGNORE INTO site_posts (url, day, title, img) VALUES (?,?,?,?)").bind(i.url, i.date || "", i.t, i.img || "")));
      if (have) break;
    }
  } catch (e) { out.siteErr = String(e).slice(0, 80); }
  return out;
}
async function mediaBackfill(env, db) {
  // الأرشيف من بداية 2024 — دفعات صغيرة كل مرة حتى يكتمل
  const ig = (await metaGet(db, "media_bf_ig")) || { after: "", done: false }, st = (await metaGet(db, "media_bf_site")) || { page: 1, done: false };
  if (!ig.done) {
    const tok = await igToken(env, db);
    if (!tok) ig.done = true;
    for (let i = 0; tok && i < 6 && !ig.done; i++) {
      const j = await igPage(tok, ig.after);
      if (!j.data) { ig.err = (j.error && j.error.message) || "api"; break; }
      if (j.data.length) await db.batch(j.data.map(m => igRow(db, m)));
      const last = j.data[j.data.length - 1], next = j.paging && j.paging.cursors && j.paging.next ? j.paging.cursors.after : "";
      if (!next || !last || String(last.timestamp || "").slice(0, 10) < MEDIA_FROM) ig.done = true; else ig.after = next;
    }
    await metaSet(db, "media_bf_ig", ig);
  }
  const fb = (await metaGet(db, "media_bf_fb")) || { after: "", done: false };
  if (!fb.done) {
    let pt = ""; delete fb.err; try { pt = await fbPageTok(env, db); } catch (e) { fb.err = String(e.message || e).slice(0, 80); fb.errAt = Date.now(); }
    if (!pt && !fb.err) fb.done = true; // مفتاح إنستقرام فقط (IGAA) — لا صفحة فيسبوك
    for (let i = 0; pt && i < 6 && !fb.done; i++) {
      const j = await fbPage(pt, fb.after);
      if (!j.data) { fb.err = (j.error && j.error.message) || "api"; fb.errAt = Date.now(); break; }
      if (j.data.length) await db.batch(j.data.map(m => fbRow(db, m)));
      const last = j.data[j.data.length - 1], next = j.paging && j.paging.next && j.paging.cursors ? j.paging.cursors.after : "";
      if (!next || !last || String(last.created_time || "").slice(0, 10) < MEDIA_FROM) fb.done = true; else fb.after = next;
    }
    await metaSet(db, "media_bf_fb", fb);
  }
  if (!st.done) {
    for (let i = 0; i < 4 && !st.done; i++) {
      const pages = await Promise.all([st.page, st.page + 1].map(n => awPage(n).catch(() => [])));
      const items = pages[0].concat(pages[1]);
      if (items.length) await db.batch(items.map(x => db.prepare("INSERT OR IGNORE INTO site_posts (url, day, title, img) VALUES (?,?,?,?)").bind(x.url, x.date || "", x.t, x.img || "")));
      const last = items[items.length - 1];
      if (!items.length || (last && last.date && last.date < MEDIA_FROM) || st.page > 200) st.done = true; else st.page += 2;
    }
    await metaSet(db, "media_bf_site", st);
  }
  return { ig, site: st, fb };
}
async function mediaTick(env) {
  const db = env.DB; await mediaSchema(db);
  const day = ksaDay(), lock = await metaGet(db, "media_lock");
  if (lock && Date.now() - lock < 120e3) return;
  let last = await metaGet(db, "media_day"); const ig = await metaGet(db, "media_bf_ig"), st = await metaGet(db, "media_bf_site");
  // مفتاح إنستقرام تغيّر (مثلاً بعد إضافة صلاحية الإحصائيات) → نعيد لقطة اليوم فوراً
  const src = (env.IG_TOKEN || "").slice(-12), ml = await metaGet(db, "media_last");
  if (ml && (ml.src !== src || ml.v !== 2)) last = ""; // v2: أُضيفت صفحة فيسبوك
  const fbb = await metaGet(db, "media_bf_fb");
  if (last === day && ig && ig.done && st && st.done && fbb && (fbb.done || (fbb.err && Date.now() - (fbb.errAt || 0) < 6 * 3600e3))) return;
  await metaSet(db, "media_lock", Date.now());
  try {
    if (last !== day) { const r = await mediaDaily(env, db, day); await metaSet(db, "media_day", day); await metaSet(db, "media_last", Object.assign({ t: Date.now(), src, v: 2 }, r)); }
    else await mediaBackfill(env, db);
  } finally { await db.prepare("DELETE FROM meta WHERE k = 'media_lock'").run(); }
}
async function awSections(db) {
  // أقسام الصفحات بموقع الجمعية: كل قسم صفحة وحدة فيها كل المواد؛ التاريخ من ختم رفع الصورة (uniqid: أول 8 خانات hex = ثواني)
  const old = await metaGet(db, "site_sec");
  if (old && Date.now() - old.t < 6 * 3600e3) return old;
  const SEC = { community: "أخبار-عامة", obit: "أخبار-الوفيات", opinion: "آراء-ومقالات" }, out = { t: Date.now(), y: {} };
  await Promise.all(Object.keys(SEC).map(async k => {
    const h = await (await fetch(AW + "/pages/" + encodeURIComponent(SEC[k]) + "/", { headers: { "User-Agent": "Mozilla/5.0 (compatible; gzara.org)" } })).text();
    const re = /class=generic1_block href="[^"]+"[\s\S]*?url\('([^']*)'\)/g, c = {}; let m, n = 0;
    while ((m = re.exec(h))) { const u = m[1].match(/\/(?:cover_)?([0-9a-f]{8})[0-9a-f]{5,6}\./); if (!u) continue; const y = new Date(parseInt(u[1], 16) * 1000 + 3 * 3600e3).toISOString().slice(0, 4); c[y] = (c[y] || 0) + 1; n++; }
    if (n) out.y[k] = c;
  }));
  if (!Object.keys(out.y).length) return old;
  await metaSet(db, "site_sec", out); return out;
}
async function mediaStats(env, year) {
  const db = env.DB; await mediaSchema(db);
  const prev = String(+year - 1), all = r => (r && r.results) || [];
  const snaps = all(await db.prepare("SELECT day, plat, followers, posts, extra, src, by FROM media_snap WHERE day >= ? AND day <= ? ORDER BY day").bind(prev + "-01-01", year + "-12-31").all());
  const base = all(await db.prepare("SELECT year, k, v, by, t FROM media_base WHERE year IN (?, ?)").bind(prev, year).all());
  const igCount = all(await db.prepare("SELECT substr(day, 1, 4) AS y, kind, COUNT(*) AS n, SUM(COALESCE(likes, 0)) AS likes, SUM(COALESCE(comments, 0)) AS comments FROM ig_media WHERE day >= ? AND day <= ? GROUP BY y, kind").bind(prev + "-01-01", year + "-12-31").all());
  const igMonth = all(await db.prepare("SELECT substr(day, 1, 7) AS m, kind, COUNT(*) AS n FROM ig_media WHERE day >= ? AND day <= ? GROUP BY m, kind").bind(year + "-01-01", year + "-12-31").all());
  const top = all(await db.prepare("SELECT id, day, kind, likes, comments, link, img, cap FROM ig_media WHERE day >= ? AND day <= ? ORDER BY COALESCE(likes, 0) + 3 * COALESCE(comments, 0) DESC LIMIT 5").bind(year + "-01-01", year + "-12-31").all());
  const fbCount = all(await db.prepare("SELECT substr(day, 1, 4) AS y, COUNT(*) AS n FROM fb_posts WHERE day >= ? AND day <= ? GROUP BY y").bind(prev + "-01-01", year + "-12-31").all());
  const fbOldest = await db.prepare("SELECT MIN(day) AS d FROM fb_posts").first();
  const site = all(await db.prepare("SELECT substr(day, 1, 4) AS y, COUNT(*) AS n FROM site_posts WHERE day >= ? AND day <= ? GROUP BY y").bind(prev + "-01-01", year + "-12-31").all());
  const siteMonth = all(await db.prepare("SELECT substr(day, 1, 7) AS m, COUNT(*) AS n FROM site_posts WHERE day >= ? AND day <= ? GROUP BY m").bind(year + "-01-01", year + "-12-31").all());
  const igOldest = await db.prepare("SELECT MIN(day) AS d FROM ig_media").first(), siteOldest = await db.prepare("SELECT MIN(day) AS d FROM site_posts WHERE day <> ''").first();
  let siteSec = null; try { siteSec = await awSections(env.DB); } catch (e) {}
  return { ok: true, year, prev, plats: MEDIA_PLATS, snaps, base, igCount, igMonth, top, site, siteMonth, fbCount, siteSec,
    status: { day: await metaGet(env.DB, "media_day"), last: await metaGet(env.DB, "media_last"), bfIg: await metaGet(env.DB, "media_bf_ig"), bfSite: await metaGet(env.DB, "media_bf_site"), bfFb: await metaGet(env.DB, "media_bf_fb"), fbOldest: fbOldest && fbOldest.d, igOldest: igOldest && igOldest.d, siteOldest: siteOldest && siteOldest.d } };
}

// ===== التراخيص والتعاميم (gzara.org/files): ملفات PDF خاصة — R2 (CV_BUCKET تحت files/) + D1 =====
const FL_MAX = 30 * 1024 * 1024, FL_KIND = { lic: "licenses", circ: "circulars" }, FL_SEC = { lic: ["safe", "other"], circ: ["all"] };
let flReady = false;
async function flSchema(db) {
  if (flReady) return;
  await db.prepare("CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, kind TEXT, sec TEXT, title TEXT, year INTEGER, file_key TEXT, file_name TEXT, size INTEGER, t INTEGER, by TEXT, updated INTEGER, del INTEGER)").run();
  const cols = ((await db.prepare("SELECT name FROM pragma_table_info('files')").all()).results || []).map(c => c.name);
  for (const c of ["date_from", "date_to", "qr_url", "short", "qr_svg"]) if (!cols.includes(c)) await db.prepare(`ALTER TABLE files ADD COLUMN ${c} TEXT`).run(); // بداية الترخيص ونهايته
  flReady = true;
}
const flDate = v => /^(19|20)\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? v : "";
async function flPdf(f) { // PDF حقيقي بمحتواه، مو بالامتداد بس
  if (!f || typeof f === "string" || !f.size) return "file";
  if (f.size > FL_MAX) return "big";
  return new TextDecoder("latin1").decode(await f.slice(0, 1024).arrayBuffer()).includes("%PDF-") ? "" : "pdf";
}
// رابط بتلي لكل ترخيص «تبرع بأمان»: awamiach.com/lic-<رقم الترخيص في رابط التحقق>. المفتاح BITLY_TOKEN محفوظ كسرّ في الخدمة
const flQr = v => { try { const u = new URL(String(v).trim()); return u.protocol === "https:" && /(^|\.)ncnp\.gov\.sa$/.test(u.hostname) && u.href.length < 500 ? u.href : ""; } catch (e) { return ""; } };
async function bitlyLink(env, long, title, year) {
  const api = async (path, body, h) => { const r = await fetch("https://api-ssl.bitly.com/v4" + path, { method: body ? "POST" : "GET", headers: Object.assign({ Authorization: "Bearer " + env.BITLY_TOKEN }, body ? { "Content-Type": "application/json" } : {}, h), body: body && JSON.stringify(body) }); return r; };
  const J = async r => { const j = await r.json().catch(() => ({})); return Object.assign(j, { _s: r.status, _ok: r.ok }); }, DOM = "awamiach.com";
  const g = await J(await api("/groups")); if (!g._ok) throw Error("bitly " + g._s + " " + (g.message || ""));
  const gs = g.groups || [], group = (gs.find(x => (x.bsds || []).includes(DOM)) || gs[0] || {}).guid;
  const m = long.match(/([A-Za-z0-9-]{3,40})\/?$/), kw = "lic-" + (m && /^\d+$/.test(m[1]) ? m[1] : tok(6).toLowerCase()), want = DOM + "/" + kw, name = clip("ترخيص " + title + (year && !title.includes(String(year)) ? " " + year : ""), 200);
  const same = async () => { const x = await J(await api("/bitlinks/" + want)); return x._ok && x.long_url === long ? x : null; };
  let b = await same(), short = b ? "https://" + want : "";
  if (!b) {
    b = await J(await api("/bitlinks", { long_url: long, domain: DOM, group_guid: group, title: name, keyword: kw, tags: ["تراخيص تبرع بأمان"] }));
    if (!b._ok) throw Error("bitly " + b._s + " " + (b.message || "") + " " + (b.description || ""));
    if ((b.custom_bitlinks || []).some(x => x.endsWith(want)) || b.id === want) short = "https://" + want;
    else short = (await api("/custom_bitlinks", { custom_bitlink: want, bitlink_id: b.id })).ok || await same() ? "https://" + want : b.link;
  }
  let svg = ""; // رمز QR داخل حساب بتلي نفسه؛ إذا تعذّر يرسم الموقع الرمز من نفس الرابط
  try {
    let q = (b.qr_code_ids || [])[0]; if (!q) { const c = await J(await api("/qr-codes", { title: name, group_guid: group, destination: { bitlink_id: b.id } })); if (c._ok) q = c.qrcode_id; else console.warn("bitly qr", c._s, c.message); }
    if (q) { const r = await api("/qr-codes/" + encodeURIComponent(q) + "/image?format=svg", null, { Accept: "image/svg+xml" }), t = r.ok ? await r.text() : ""; if (/^\s*(<\?xml[^>]*>\s*)?<svg/.test(t) && t.length < 200000) svg = t; }
  } catch (e) { console.warn("bitly qr", e.message); }
  return { short, svg };
}
async function filesApi(req, env, url, p, H) {
  const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), db = env.DB, out = (o, s) => jsonRaw(o, s || 200, H);
  const may = (kind, edit) => FL_KIND[kind] ? staffCan(bt, edit ? [FL_KIND[kind] + ".edit"] : [FL_KIND[kind] + ".view", FL_KIND[kind] + ".edit"]) : false;
  if (p === "/api/files/list") {
    const kind = url.searchParams.get("kind") || "";
    if (!await may(kind)) return out({ ok: false, err: "auth" }, 401);
    await flSchema(db);
    const rows = (await db.prepare("SELECT id, sec, title, year, file_name, size, t, date_from, date_to, qr_url, short, qr_svg FROM files WHERE kind = ? AND del IS NULL ORDER BY year DESC, t DESC LIMIT 5000").bind(kind).all()).results || [];
    return out({ ok: true, rows, edit: await may(kind, true) });
  }
  const row = async id => { await flSchema(db); return await db.prepare("SELECT * FROM files WHERE id = ? AND del IS NULL").bind(id || "").first(); };
  if (p === "/api/files/get") {
    if (!await staffCan(bt, Object.values(FL_KIND).flatMap(k => [k + ".view", k + ".edit"]))) return out({ ok: false, err: "auth" }, 401);
    const r = await row(url.searchParams.get("id")); if (!r) return out({ ok: false, err: "nofile" }, 404);
    if (!await may(r.kind)) return out({ ok: false, err: "auth" }, 401);
    const o = await env.CV_BUCKET.get(r.file_key); if (!o) return out({ ok: false, err: "nofile" }, 404);
    return new Response(o.body, { headers: Object.assign({ "Content-Type": "application/pdf", "Cache-Control": "private, no-store" }, H) });
  }
  if (req.method !== "POST" || !["/api/files/add", "/api/files/edit", "/api/files/del", "/api/files/qr"].includes(p)) return out({ ok: false, err: "404" }, 404);
  if (!await staffCan(bt, Object.values(FL_KIND).map(k => k + ".edit"))) return out({ ok: false, err: "perm" }, 403);
  const who = clip(JSON.parse(new TextDecoder().decode(b64u(bt.split(".")[1]))).email, 80), fd = await req.formData(), add = p === "/api/files/add";
  const r = add ? null : await row(String(fd.get("id") || "")); if (!add && !r) return out({ ok: false, err: "nofile" }, 404);
  const kind = add ? String(fd.get("kind") || "") : r.kind; if (!await may(kind, true)) return out({ ok: false, err: "perm" }, 403);
  if (p === "/api/files/del") { // يختفي من القائمة، والملف نفسه يبقى محفوظاً للاسترجاع
    await db.prepare("UPDATE files SET del = ?, by = ? WHERE id = ?").bind(now(), who, r.id).run(); return out({ ok: true });
  }
  if (p === "/api/files/qr") { // رابط التحقق المقروء من الترخيص، ثم رابطه في بتلي (مرة وحدة لكل ترخيص)
    if (add || kind !== "lic" || r.sec !== "safe") return out({ ok: false, err: "sec" }, 400);
    let qr = r.qr_url || "";
    if (!qr && fd.has("qr")) { qr = flQr(fd.get("qr")); if (fd.get("qr") && !qr) return out({ ok: false, err: "qr" }, 400); await db.prepare("UPDATE files SET qr_url = ? WHERE id = ?").bind(qr, r.id).run(); }
    if (!qr || r.short) return out({ ok: true, qr_url: qr, short: r.short || "", qr_svg: r.qr_svg || "" });
    if (!env.BITLY_TOKEN) return out({ ok: true, qr_url: qr, short: "", need: "token" });
    let x; try { x = await bitlyLink(env, qr, r.title, r.year); } catch (e) { console.warn("bitly", e.message); return out({ ok: true, qr_url: qr, short: "", need: "bitly", detail: clip(e.message, 160) }); }
    await db.prepare("UPDATE files SET short = ?, qr_svg = ? WHERE id = ? AND qr_url = ?").bind(x.short, x.svg, r.id, qr).run();
    return out({ ok: true, qr_url: qr, short: x.short, qr_svg: x.svg });
  }
  const sec = String(fd.get("sec") || ""), title = clip(fd.get("title"), 200), year = parseInt(fd.get("year"), 10) || 0, f = fd.get("file");
  if (!FL_SEC[kind].includes(sec)) return out({ ok: false, err: "sec" }, 400);
  if (title.length < 2) return out({ ok: false, err: "title" }, 400);
  if (year ? (year < 1400 || year > 2100) : sec !== "other") return out({ ok: false, err: "year" }, 400);
  const dt = k => fd.has(k) ? flDate(String(fd.get(k))) : (r && r[k]) || "", from = dt("date_from"), to = dt("date_to");
  if (from && to && to < from) return out({ ok: false, err: "dates" }, 400);
  let key = r && r.file_key, name = r && r.file_name, size = r && r.size; const id = add ? "fl-" + now().toString(36) + tok(6) : r.id;
  if (add || f) {
    const bad = await flPdf(f); if (bad) return out({ ok: false, err: bad }, 400);
    key = `files/${id}/${now()}.pdf`; name = clip(f.name, 200); size = f.size;
    await env.CV_BUCKET.put(key, f.stream(), { httpMetadata: { contentType: "application/pdf" } });
  }
  await flSchema(db);
  if (add) await db.prepare("INSERT INTO files (id, kind, sec, title, year, file_key, file_name, size, t, by, date_from, date_to) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, kind, sec, title, year, key, name, size, now(), who, from, to).run();
  else await db.prepare("UPDATE files SET sec = ?, title = ?, year = ?, file_key = ?, file_name = ?, size = ?, updated = ?, by = ?, date_from = ?, date_to = ? WHERE id = ?").bind(sec, title, year, key, name, size, now(), who, from, to, id).run();
  if (!add && f) await db.prepare("UPDATE files SET qr_url = NULL, short = NULL, qr_svg = NULL WHERE id = ?").bind(id).run(); // ملف جديد = رمز جديد يُقرأ من أول
  return out({ ok: true, id });
}

// ===== لجنة المساعدات (gzara.org/aid): استمارات المستفيدين — بيانات حساسة، في D1 فقط وبصلاحية aid =====
const AID_FORMS = ["case", "study", "orphan"], AID_CATS = ["orphan", "social"]; // كافل اليتيم · التكافل الاجتماعي
let aidReady = false;
async function aidApi(req, env, url, p, H) {
  const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), db = env.DB, out = (o, s) => jsonRaw(o, s || 200, Object.assign({}, H, { "Cache-Control": "no-store" }));
  if (!await staffCan(bt, ["aid.view", "aid.edit"])) return out({ ok: false, err: "auth" }, 401);
  if (!aidReady) {
    await db.prepare("CREATE TABLE IF NOT EXISTS aid_forms (id TEXT PRIMARY KEY, form TEXT, name TEXT, file_no TEXT, data TEXT, rev INTEGER, t INTEGER, by TEXT, updated INTEGER, upby TEXT, del INTEGER, cat TEXT)").run();
    if (!((await db.prepare("SELECT name FROM pragma_table_info('aid_forms')").all()).results || []).some(c => c.name === "cat")) await db.prepare("ALTER TABLE aid_forms ADD COLUMN cat TEXT").run();
    aidReady = true;
  }
  const edit = await staffCan(bt, ["aid.edit"]);
  if (p === "/api/aid/list") return out({ ok: true, edit, rows: (await db.prepare("SELECT id, form, cat, name, file_no, updated FROM aid_forms WHERE del IS NULL ORDER BY updated DESC LIMIT 5000").all()).results || [] });
  const row = id => db.prepare("SELECT * FROM aid_forms WHERE id = ? AND del IS NULL").bind(String(id || "")).first();
  if (p === "/api/aid/get") { const r = await row(url.searchParams.get("id")); return r ? out({ ok: true, row: { id: r.id, form: r.form, cat: r.cat || "", rev: r.rev, data: JSON.parse(r.data) } }) : out({ ok: false, err: "gone" }, 404); }
  if (req.method !== "POST" || !["/api/aid/save", "/api/aid/del"].includes(p)) return out({ ok: false, err: "404" }, 404);
  if (!edit) return out({ ok: false, err: "perm" }, 403);
  const who = clip(JSON.parse(new TextDecoder().decode(b64u(bt.split(".")[1]))).email, 80), raw = await req.text(); if (raw.length > 300000) return out({ ok: false, err: "big" }, 400);
  let b; try { b = JSON.parse(raw); } catch (e) { return out({ ok: false, err: "json" }, 400); }
  if (p === "/api/aid/del") { await db.prepare("UPDATE aid_forms SET del = ?, upby = ? WHERE id = ? AND del IS NULL").bind(now(), who, String(b.id || "")).run(); return out({ ok: true }); } // يختفي من القائمة ويبقى محفوظاً للاسترجاع
  const name = clip(b.name, 200), file = clip(b.file_no, 60); if (!name) return out({ ok: false, err: "name" }, 400);
  if (!AID_FORMS.includes(b.form) || !b.data || typeof b.data !== "object" || Array.isArray(b.data)) return out({ ok: false, err: "form" }, 400);
  if (!AID_CATS.includes(b.cat)) return out({ ok: false, err: "cat" }, 400);
  const data = JSON.stringify(b.data);
  // الحفظ تلقائي من الصفحة: إذا انقطع النت وانعاد نفس الطلب، نفس المحتوى يعتبر محفوظاً (بلا تكرار ولا تعارض وهمي)
  const rev = parseInt(b.rev, 10) || 0, id = /^aid-[a-z0-9]{12,40}$/.test(b.id || "") ? b.id : "aid-" + now().toString(36) + tok(8);
  const u = rev ? await db.prepare("UPDATE aid_forms SET cat = ?, name = ?, file_no = ?, data = ?, rev = rev + 1, updated = ?, upby = ? WHERE id = ? AND rev = ? AND form = ? AND del IS NULL").bind(b.cat, name, file, data, now(), who, String(b.id), rev, b.form).run()
    : await db.prepare("INSERT OR IGNORE INTO aid_forms (id, form, cat, name, file_no, data, rev, t, by, updated, upby) VALUES (?,?,?,?,?,?,1,?,?,?,?)").bind(id, b.form, b.cat, name, file, data, now(), who, now(), who).run();
  const rid = rev ? String(b.id) : id;
  if (!u.meta || !u.meta.changes) { const r = await row(rid); if (!r || r.rev !== rev + 1 || r.data !== data || r.cat !== b.cat || r.upby !== who) return out({ ok: false, err: r ? "conflict" : "gone" }, 409); }
  return out({ ok: true, id: rid, rev: rev + 1 });
}

// ===== شهادات رعاة التقويم (gzara.org/sponsor/cert): التوقيع والختم والشعارات البديلة — في D1 فقط، وما يوصلها إلا من له تعديل الرعاة =====
let certReady = false;
async function certApi(req, env, url, p, H) {
  const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""), db = env.DB, out = (o, s) => jsonRaw(o, s || 200, Object.assign({}, H, { "Cache-Control": "no-store" }));
  if (!await staffCan(bt, ["sponsor.edit"])) return out({ ok: false, err: "auth" }, 401);
  if (!certReady) { await db.prepare("CREATE TABLE IF NOT EXISTS sponsor_cert (year INTEGER, k TEXT, v TEXT, t INTEGER, by TEXT, PRIMARY KEY (year, k))").run(); certReady = true; }
  if (p === "/api/cert/get") {
    const year = parseInt(url.searchParams.get("year"), 10) || 0, all = {};
    for (const r of (await db.prepare("SELECT k, v FROM sponsor_cert WHERE year = ? AND v IS NOT NULL").bind(year).all()).results || []) all[r.k] = r.v;
    return out({ ok: true, all });
  }
  if (p !== "/api/cert/put" || req.method !== "POST") return out({ ok: false, err: "404" }, 404);
  const raw = await req.text(); if (raw.length > 950000) return out({ ok: false, err: "big" }, 400);
  let b; try { b = JSON.parse(raw); } catch (e) { return out({ ok: false, err: "json" }, 400); }
  const year = parseInt(b.year, 10), k = String(b.k || ""), v = b.v == null ? null : String(b.v), img = k !== "set";
  if (!(year >= 2020 && year <= 2100) || !/^(set|sign|seal|logo:[A-Za-z0-9_-]{1,60})$/.test(k)) return out({ ok: false, err: "key" }, 400);
  if (v !== null && (img ? !/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(v) : v.length > 2000)) return out({ ok: false, err: "value" }, 400);
  const who = clip(JSON.parse(new TextDecoder().decode(b64u(bt.split(".")[1]))).email, 80);
  await db.prepare("INSERT INTO sponsor_cert (year, k, v, t, by) VALUES (?,?,?,?,?) ON CONFLICT(year, k) DO UPDATE SET v = excluded.v, t = excluded.t, by = excluded.by").bind(year, k, v, now(), who).run();
  return out({ ok: true });
}

export default {
  async fetch(req, env, ctx) {
    const origin = req.headers.get("Origin") || "", H = cors(origin), url = new URL(req.url), p = url.pathname.replace(/\/+$/, "");
    if (req.method === "OPTIONS") return new Response(null, { headers: H });
    if (p === "/api/ask" && req.method === "POST") { // «اسأل الجمعية» — 20 سؤال بالساعة لكل جهاز
      await schema(env.DB);
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS asks (t INTEGER, ip TEXT, q TEXT, a TEXT)").run();
      const b = await req.json().catch(() => ({})), q = String(b.q || "").trim().slice(0, 400), ip = await iph(req);
      const R = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" };
      if (q.length < 2) return new Response(JSON.stringify({ ok: false, err: "q" }), { status: 400, headers: R });
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM asks WHERE ip = ? AND t > ?").bind(ip, now() - 3600).first();
      if (n && n.n >= 20) return new Response(JSON.stringify({ ok: false, err: "rate" }), { status: 429, headers: R });
      const a = await askAI(env, ctx, q, Array.isArray(b.h) ? b.h : []);
      ctx.waitUntil(env.DB.prepare("INSERT INTO asks (t, ip, q, a) VALUES (?, ?, ?, ?)").bind(now(), ip, q, a.slice(0, 1500)).run().catch(() => {}));
      return new Response(JSON.stringify({ ok: !!a, a: a || "" }), { headers: R });
    }
    if (p === "/api/suggest" && req.method === "POST") { // صندوق المقترحات — 5 مقترحات باليوم لكل جهاز
      await schema(env.DB);
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id TEXT PRIMARY KEY, t INTEGER, cat TEXT, text TEXT, name TEXT, phone TEXT, ip TEXT, status TEXT DEFAULT 'new', note TEXT, updated INTEGER)").run();
      const R = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" };
      const b = await req.json().catch(() => ({})), text = String(b.text || "").trim().slice(0, 2000), ip = await iph(req);
      if (text.length < 8 || b.hp) return new Response(JSON.stringify({ ok: false, err: "text" }), { status: 400, headers: R });
      const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE ip = ? AND t > ?").bind(ip, now() - 86400).first();
      if (n && n.n >= 5) return new Response(JSON.stringify({ ok: false, err: "rate" }), { status: 429, headers: R });
      const id = "sg-" + now().toString(36) + tok(4), cat = String(b.cat || "اقتراح").slice(0, 30);
      await env.DB.prepare("INSERT INTO suggestions (id, t, cat, text, name, phone, ip, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'new')").bind(id, now(), cat, text, String(b.name || "").trim().slice(0, 80), String(b.phone || "").replace(/[^\d+]/g, "").slice(0, 15), ip).run();
      ctx.waitUntil(suggFeed(cat + " جديد: " + text.slice(0, 70)));
      return new Response(JSON.stringify({ ok: true, id }), { headers: R });
    }
    if (p === "/api/heritage-feed") { // قائمة الصور المعتمدة (RSS) لـ Power Automate ← الون درايف — بمفتاح سري
      await herSchema(env.DB); const key = await herKey(env.DB);
      if ((url.searchParams.get("k") || "") !== key) return new Response("forbidden", { status: 403 });
      const rows = (await env.DB.prepare("SELECT id, place, source, taken, file_type, approved FROM heritage WHERE status = 'approved' AND approved IS NOT NULL ORDER BY approved DESC LIMIT 50").all()).results || [];
      const base = url.origin;
      let items = "";
      for (const r of rows) {
        const link = `${base}/api/heritage-file?id=${r.id}&s=${await herSig(key, r.id)}`;
        const info = ["الموقع: " + r.place, "المصور أو المصدر: " + (r.source || "غير معروف"), "تاريخ الصورة: " + (r.taken || "غير معروف")].join("\n");
        items += `<item><title>${xe(herPath(r))}</title><link>${xe(link)}</link><guid isPermaLink="false">${r.id}</guid><pubDate>${new Date(r.approved).toUTCString()}</pubDate><description>${xe(info)}</description></item>`;
      }
      const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>الصور التاريخية — بوابة زارة</title><link>https://gzara.org/turath/</link><description>الصور المعتمدة للأرشيف</description>${items}</channel></rss>`;
      return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    }
    if (p === "/api/heritage-file") { // الأصل برابط موقّع — يستخدمه Power Automate للتنزيل في الون درايف
      await herSchema(env.DB); const key = await herKey(env.DB), id = url.searchParams.get("id") || "";
      if (!id || (url.searchParams.get("s") || "") !== await herSig(key, id)) return new Response("forbidden", { status: 403 });
      const r = await env.DB.prepare("SELECT file_key, file_type FROM heritage WHERE id = ? AND status = 'approved'").bind(id).first();
      const o = r && await env.CV_BUCKET.get(r.file_key); if (!o) return new Response("not found", { status: 404 });
      return new Response(o.body, { headers: { "Content-Type": r.file_type, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
    }
    if (p === "/api/heritage" && req.method === "POST") { // رفع صورة تاريخية — صورة واحدة بالطلب، حدها 10 ميقا، 300 صورة باليوم لكل جهاز
      const R = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*" }, out = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: R });
      await herSchema(env.DB);
      const fd = await req.formData().catch(() => null); if (!fd) return out({ ok: false, err: "bad" }, 400);
      if (fd.get("hp")) return out({ ok: false, err: "bad" }, 400);
      const file = fd.get("file"), thumb = fd.get("thumb"), place = clip(fd.get("place"), 120);
      if (place.length < 2) return out({ ok: false, err: "place" }, 400);
      const who = clip(fd.get("name"), 80), rawPh = digits(String(fd.get("phone") || "")), pn = phoneNorm(rawPh), intl = /^\s*(\+|00)/.test(rawPh) && /^\d{9,15}$/.test(rawPh.replace(/\D/g, "").replace(/^00/, ""));
      if (who.length < 2 || !(/^05\d{8}$/.test(pn) || intl)) return out({ ok: false, err: "who" }, 400); // الاسم والجوال إجباريين
      if (!file || typeof file === "string") return out({ ok: false, err: "nofile" }, 400);
      if (file.size > HER_MAX) return out({ ok: false, err: "size" }, 413);
      const type = herType(file); if (!type) return out({ ok: false, err: "type" }, 415);
      const ip = await iph(req), n = await env.DB.prepare("SELECT COUNT(*) AS n FROM heritage WHERE ip = ? AND t > ?").bind(ip, now() - 864e5).first();
      if (n && n.n >= 300) return out({ ok: false, err: "rate" }, 429);
      const id = "hr-" + now().toString(36) + tok(5), key = `heritage/${id}/orig.${HER_TYPES[type]}`;
      await env.CV_BUCKET.put(key, file.stream(), { httpMetadata: { contentType: type } });
      let tkey = "";
      if (thumb && typeof thumb !== "string" && thumb.size > 0 && thumb.size < 600 * 1024) { tkey = `heritage/${id}/thumb.jpg`; await env.CV_BUCKET.put(tkey, thumb.stream(), { httpMetadata: { contentType: "image/jpeg" } }); }
      const int = v => Math.max(0, Math.min(100000, Math.round(+v || 0)));
      await env.DB.prepare("INSERT INTO heritage (id, t, place, source, taken, name, phone, ip, file_key, thumb_key, file_type, file_name, size, w, h, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'new')")
        .bind(id, now(), place, clip(fd.get("source"), 120), clip(fd.get("taken"), 60), who, /^05\d{8}$/.test(pn) ? pn : "+" + rawPh.replace(/\D/g, "").replace(/^00/, "").slice(0, 15), ip, key, tkey, type, clip(file.name, 120), file.size, int(fd.get("w")), int(fd.get("h"))).run();
      if (String(fd.get("first") || "") === "1") ctx.waitUntil(herFeed("صور تاريخية جديدة: " + place + (fd.get("count") > 1 ? " (" + int(fd.get("count")) + " صور)" : "")));
      return out({ ok: true, id });
    }
    if (p === "/api/awamia") { // حملة المبنى + أخبار الجمعية + التبرع بالدم — من awamiach.sa
      const r = await awamia(env, ctx);
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=600", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/grads") { // ألبوم الخريجين — يتحدّث كل 6 ساعات
      const r = await grads(env, ctx);
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=1800", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/week") { // «مناسبات هالأسبوع»: كل المنشور خلال آخر 7 أيام
      const r = await ticker(env, ctx, false), from = Date.now() - 7 * 864e5;
      const items = (r.items || []).filter(x => x.at > from);
      const by = {}; items.forEach(x => { by[x.k] = (by[x.k] || 0) + 1; });
      return new Response(JSON.stringify({ ok: true, from, items, by }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/impact") { // أرقام الأثر في الرئيسية — مفاتيح الفرص
      await schema(env.DB);
      const q = sql => env.DB.prepare(sql).first().then(r => (r && r.n) || 0).catch(() => 0);
      const out = { ok: true, cvs: await q("SELECT COUNT(*) AS n FROM seekers WHERE status = 'active' AND roster_id NOT LIKE 'zz-%'"), experts: await q("SELECT COUNT(*) AS n FROM experts WHERE active = 1"), hires: await q("SELECT COUNT(*) AS n FROM hires"), apps: await q("SELECT COUNT(*) AS n FROM applications") };
      return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=1800", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/ticker") { // عبارات التهنئة لشريط أعلى الصفحة الرئيسية — تتحدّث كل ساعة
      const r0 = await ticker(env, ctx, url.searchParams.get("fresh") === "1"), r = Object.assign({}, r0, { items: (r0.items || []).slice(0, 15) });
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/ig/feed") { // السلايد التلقائي — يتحدّث كل ساعة
      const r = await igFeed(env, env.DB, ctx, url.searchParams.get("fresh") === "1");
      ctx.waitUntil(mediaTick(env).catch(() => {}));
      return new Response(JSON.stringify(r), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
    }
    if (p === "/api/ig") { // ?c=كود,كود — 12 كحد أقصى
      const codes = (url.searchParams.get("c") || "").split(",").filter(c => /^[A-Za-z0-9_-]{5,40}$/.test(c)).slice(0, 12);
      const posts = []; for (const c of codes) posts.push(await igPost(c, ctx, env.DB));
      return new Response(JSON.stringify({ ok: true, posts }), { headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=600", "Access-Control-Allow-Origin": "*" }, {}) });
    }
    try {
      await schema(env.DB);

      if (p === "/api/t" && req.method === "POST") { const raw = (await req.text()).slice(0, 20000); ctx.waitUntil(trackIn(raw, req.headers.get("User-Agent") || "", env).catch(() => {})); return new Response(null, { status: 204, headers: H }); }

      if (p === "/api/vacancies") { // الوظائف المفتوحة للتقديم — تظهر أعلى صفحة رفع السيرة
        const vs = ((await env.DB.prepare("SELECT * FROM vacancies WHERE status = 'open' ORDER BY created DESC LIMIT 50").all()).results || []).map(vacPub);
        let applied = []; const t = url.searchParams.get("t") || "";
        if (t) { const sk = await env.DB.prepare("SELECT phone FROM seekers WHERE token = ? AND status = 'active'").bind(t).first(); if (sk) applied = ((await env.DB.prepare("SELECT vacancy_id FROM applications WHERE phone = ?").bind(sk.phone).all()).results || []).map(x => x.vacancy_id); }
        return jsonRaw({ ok: true, vacancies: vs, applied }, 200, H);
      }
      if (p === "/api/apply" && req.method === "POST") { // التقديم على وظيفة: سيرة مؤكَّدة فقط، ومرة واحدة لكل وظيفة
        const b = await req.json(); let sk = b.t && await env.DB.prepare("SELECT * FROM seekers WHERE token = ? AND status = 'active'").bind(b.t).first();
        if (!sk && b.phone) { // تقديم مباشر برقم الجوال: نفس تحقق الرفع (سجل الورشة + الحضور)، وبسيرته المؤكدة المحفوظة
          const ph = phoneNorm(b.phone); if (!/^05\d{8}$/.test(ph)) return json({ ok: false, err: "phone" }, 200, H);
          const r = await rosterByPhone(ph); if (!r) return json({ ok: false, err: "notfound" }, 200, H);
          const att = await attendees(); if (att && !attendedOk(att, r.id)) return json({ ok: false, err: "notattended" }, 200, H);
          const all = (await env.DB.prepare("SELECT * FROM seekers WHERE phone = ? AND status = 'active' ORDER BY consent DESC, updated DESC").bind(ph).all()).results || [];
          if (!all.length) return json({ ok: false, err: "nocv", name: r.name }, 200, H);
          sk = all[0];
        }
        if (!sk) return json({ ok: false, err: "token" }, 200, H);
        if (!sk.consent) return json({ ok: false, err: "confirm" }, 200, H);
        const v = await env.DB.prepare("SELECT * FROM vacancies WHERE id = ? AND status = 'open'").bind(b.id || "").first();
        if (!v) return json({ ok: false, err: "closed" }, 200, H);
        const ex = await env.DB.prepare("SELECT id FROM applications WHERE vacancy_id = ? AND phone = ?").bind(v.id, sk.phone).first();
        if (ex) return json({ ok: true, already: true }, 200, H);
        await env.DB.prepare("INSERT INTO applications (id, vacancy_id, seeker_id, phone, created, status, seen) VALUES (?,?,?,?,?,'new',0)").bind("ap-" + tok(12), v.id, sk.id, sk.phone, now()).run();
        await logAct(env.DB, "seeker:" + sk.id, "apply", v.id);
        if (!isTest(sk.roster_id)) ctx.waitUntil(feed("📨", "تقديم على وظيفة «" + v.title + "»: " + sk.name, "صفحة الباحثين"));
        return json({ ok: true }, 200, H);
      }

      // ---------- الباحث ----------
      if (p === "/api/fields") return json({ fields: FIELDS.map(f => ({ k: f[0], l: f[1] })) }, 200, H);

      if (p === "/api/check" && req.method === "POST") {
        const { phone } = await req.json(); const ph = phoneNorm(phone);
        if (!/^05\d{8}$/.test(ph)) return json({ ok: false, err: "phone" }, 200, H);
        const r = await rosterByPhone(ph);
        if (!r) return json({ ok: false, err: "notfound" }, 200, H);
        const att = await attendees(); if (att && !attendedOk(att, r.id)) return json({ ok: false, err: "notattended" }, 200, H);
        const exs = (await env.DB.prepare("SELECT COALESCE(slot, 1) AS slot FROM seekers WHERE phone = ? AND status = 'active'").bind(ph).all()).results || [];
        return json({ ok: true, name: r.name, existing: exs.length > 0, slots: exs.map(x => x.slot) }, 200, H);
      }

      if (p === "/api/upload" && req.method === "POST") {
        const fd = await req.formData(); const ph = phoneNorm(fd.get("phone")); const file = fd.get("file"); const text = clip(fd.get("text"), 20000);
        if (!/^05\d{8}$/.test(ph)) return json({ ok: false, err: "phone" }, 400, H);
        const r = await rosterByPhone(ph); if (!r) return json({ ok: false, err: "notfound" }, 403, H);
        const att = await attendees(); if (att && !attendedOk(att, r.id)) return json({ ok: false, err: "notattended" }, 403, H);
        if (!file || typeof file === "string") return json({ ok: false, err: "nofile" }, 400, H);
        if (file.size > MAX_FILE) return json({ ok: false, err: "size" }, 413, H);
        const name = String(file.name || "cv"), type = /\.pdf$/i.test(name) || file.type === "application/pdf" ? "application/pdf" : /\.docx$/i.test(name) ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "";
        if (!type) return json({ ok: false, err: "type" }, 415, H);
        const slot = String(fd.get("slot")) === "2" ? 2 : 1;
        const cls = await aiClassify(env, text);
        const ex = await env.DB.prepare("SELECT * FROM seekers WHERE phone = ? AND status = 'active' AND COALESCE(slot, 1) = ?").bind(ph, slot).first();
        const id = ex ? ex.id : "cv-" + tok(10), token = ex ? ex.token : tok(22), key = `cv/${id}/${now()}-${type === "application/pdf" ? "cv.pdf" : "cv.docx"}`;
        await env.CV_BUCKET.put(key, file.stream(), { httpMetadata: { contentType: type } });
        if (ex && ex.file_key) { try { await env.CV_BUCKET.delete(ex.file_key); } catch (e) {} }
        const t = now(), vals = [token, ph, r.name, r.gender || "", r.id, r.regNo || "", key, clip(name, 120), type, text, cls.field, JSON.stringify(cls.titles), cls.tasks, cls.years, cls.degree, JSON.stringify(cls.skills), cls.city, cls.src, t, t + KEEP_DAYS * 864e5];
        if (ex) await env.DB.prepare(`UPDATE seekers SET token=?, phone=?, name=?, gender=?, roster_id=?, reg_no=?, file_key=?, file_name=?, file_type=?, text=?, field=?, titles=?, tasks=?, years=?, degree=?, skills=?, city=?, ai=?, updated=?, expires=?, summary=NULL WHERE id=?`).bind(...vals, id).run();
        else await env.DB.prepare(`INSERT INTO seekers (token, phone, name, gender, roster_id, reg_no, file_key, file_name, file_type, text, field, titles, tasks, years, degree, skills, city, ai, updated, expires, id, created, slot) VALUES (${Array(23).fill("?").join(",")})`).bind(...vals, id, t, slot).run();
        await logAct(env.DB, "seeker:" + id, ex ? "reupload" : "upload", cls.field);
        if (!isTest(r.id)) ctx.waitUntil(feed("📄", (ex ? "حدّث سيرته: " : slot === 2 ? "سيرة ثانية: " : "سيرة جديدة: ") + r.name + " — " + (FIELD_NAME[cls.field] || ""), "صفحة الباحثين"));
        const s = await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(id).first();
        return jsonRaw({ ok: true, token, profile: pub(s) }, 200, H);
      }

      if (p === "/api/hired" && req.method === "POST") { // الباحث يبلغنا أنه توظّف عن طريق «مفاتيح الفرص»
        const b = await req.json(); const ph = phoneNorm(b.phone), org = clip(b.org, 80), title = clip(b.title, 80);
        if (!/^05\d{8}$/.test(ph)) return json({ ok: false, err: "phone" }, 200, H);
        if (!org || !b.confirm) return json({ ok: false, err: "fields" }, 200, H);
        const r = await rosterByPhone(ph); if (!r) return json({ ok: false, err: "notfound" }, 200, H);
        const sk = await env.DB.prepare("SELECT id FROM seekers WHERE phone = ? ORDER BY updated DESC").bind(ph).first();
        const ex = await env.DB.prepare("SELECT id FROM hires WHERE phone = ? AND src = 'self'").bind(ph).first();
        if (ex) await env.DB.prepare("UPDATE hires SET org=?, title=?, created=?, seen=0 WHERE id=?").bind(org, title, now(), ex.id).run();
        else await env.DB.prepare("INSERT INTO hires (id, seeker_id, roster_id, name, phone, org, title, src, created, seen) VALUES (?,?,?,?,?,?,?,?,?,0)").bind("h-" + tok(10), sk ? sk.id : "", r.id, r.name, ph, org, title, "self", now()).run();
        await logAct(env.DB, "seeker:" + (sk ? sk.id : r.id), "hired", org);
        if (!isTest(r.id)) ctx.waitUntil(feed("🎉", "أبلغ بتوظيفه: " + r.name + " — " + org + (title ? " (" + title + ")" : ""), "صفحة الباحثين"));
        if (!String(r.id).startsWith("zz-")) ctx.waitUntil(hubNotify("🎉 " + r.name + (/^(f|أنثى|انثى)/i.test(r.gender || "") ? " حصلت" : " حصل") + " على وظيفة" + (title ? " «" + title + "»" : "") + " في " + org + " — عن طريق مفاتيح الفرص"));
        return json({ ok: true, name: r.name }, 200, H);
      }

      if (p === "/api/me") {
        const t = url.searchParams.get("t") || ""; const s = t && await env.DB.prepare("SELECT * FROM seekers WHERE token = ? AND status = 'active'").bind(t).first();
        if (!s) return json({ ok: false, err: "token" }, 404, H);
        if (req.method === "GET") { // صاحب السيرة يرى سيرته الأخرى (إن وُجدت) ليتنقّل بينهما
          const o = await env.DB.prepare("SELECT token, field, titles, COALESCE(slot, 1) AS slot FROM seekers WHERE phone = ? AND status = 'active' AND id != ?").bind(s.phone, s.id).first();
          return jsonRaw({ ok: true, profile: pub(s), other: o ? { token: o.token, slot: o.slot, fieldName: FIELD_NAME[o.field] || "", titles: JSON.parse(o.titles || "[]") } : null }, 200, H);
        }
        if (req.method === "POST") {
          const b = await req.json(); const field = FIELD_NAME[b.field] ? b.field : s.field;
          const titles = (Array.isArray(b.titles) ? b.titles : JSON.parse(s.titles || "[]")).map(x => clip(x, 60)).filter(Boolean).slice(0, 4);
          await env.DB.prepare("UPDATE seekers SET field=?, titles=?, city=?, consent=?, updated=?, expires=? WHERE id=?").bind(field, JSON.stringify(titles), clip(b.city ?? s.city, 40), b.consent ? 1 : 0, now(), now() + KEEP_DAYS * 864e5, s.id).run();
          await logAct(env.DB, "seeker:" + s.id, b.consent ? "confirm" : "update", field);
          if (!isTest(s.roster_id)) ctx.waitUntil(feed("✔️", (b.consent && !s.consent ? "أكّد سيرته وصارت ظاهرة للمدربين: " : "عدّل بيانات سيرته: ") + s.name, "صفحة الباحثين"));
          return jsonRaw({ ok: true, profile: pub(await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(s.id).first()) }, 200, H);
        }
        if (req.method === "DELETE") { // حذف نهائي بطلب صاحب السيرة
          if (s.file_key) { try { await env.CV_BUCKET.delete(s.file_key); } catch (e) {} }
          await env.DB.prepare("UPDATE seekers SET status='withdrawn', text='', file_key='', titles='[]', skills='[]', token=?, updated=? WHERE id=?").bind("x-" + tok(12), now(), s.id).run();
          await logAct(env.DB, "seeker:" + s.id, "withdraw", "");
          if (!isTest(s.roster_id)) ctx.waitUntil(feed("🗑️", "حذف سيرته بنفسه: " + s.name, "صفحة الباحثين"));
          return json({ ok: true }, 200, H);
        }
      }

      // ---------- الخبراء: رابط واحد للجميع + تعريف بالجوال مرة واحدة ----------
      if (p === "/api/hr/login" && req.method === "POST") {
        const b = await req.json(); const ph = phoneNorm(b.phone), code = digits(b.code).replace(/\D/g, "");
        if (!/^05\d{8}$/.test(ph)) return json({ ok: false, err: "phone" }, 200, H);
        const e = await expertByPhone(ph); if (!e) return json({ ok: false, err: "notexpert" }, 200, H);
        let ex = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(e.id).first();
        if (!ex || !ex.pin_hash) return json({ ok: false, err: "nocode" }, 200, H);
        if (!ex.active) return json({ ok: false, err: "disabled" }, 200, H);
        if ((ex.lock_until || 0) > now()) return json({ ok: false, err: "locked", mins: Math.ceil((ex.lock_until - now()) / 6e4) }, 200, H);
        if (!code || await sha(e.id + ":" + code) !== ex.pin_hash) {
          const f = (ex.fails || 0) + 1;
          await env.DB.prepare("UPDATE experts SET fails=?, lock_until=? WHERE id=?").bind(f >= 6 ? 0 : f, f >= 6 ? now() + 15 * 6e4 : 0, e.id).run();
          return json({ ok: false, err: f >= 6 ? "locked" : "badcode", mins: 15 }, 200, H);
        }
        const token = ex.token && !String(ex.token).startsWith("x-") ? ex.token : tok(24); // نفس الجلسة على كل أجهزته
        await env.DB.prepare("UPDATE experts SET token=?, name=?, org=?, phone=?, last_seen=?, fails=0, lock_until=0, gender=? WHERE id=?").bind(token, e.name, e.org || ex.org || "", ph, now(), e.gender || "", e.id).run();
        await logAct(env.DB, "expert:" + e.id, "login", "");
        if (!isTest(e.id)) ctx.waitUntil(feed("🔓", "دخل المدرب " + e.name + " لصفحة المرشحين", "صفحة المدربين"));
        return json({ ok: true, token, name: e.name }, 200, H);
      }
      if (p.startsWith("/api/hr/")) {
        // معاينة المؤسس لصفحة مدرب (pv=رقم المدرب + رمز البوابة): قراءة فقط — لا آخر زيارة ولا «اطّلع» ولا أي حفظ
        const pvId = url.searchParams.get("pv") || ""; let ex = null, PV = false;
        if (pvId) {
          if (!await staffOk((req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, ""))) return json({ ok: false, err: "token" }, 401, H);
          ex = await env.DB.prepare("SELECT * FROM experts WHERE id = ?").bind(pvId).first(); PV = true;
          if (ex && req.method !== "GET") return json({ ok: false, err: "preview" }, 200, H);
        } else {
          const t = url.searchParams.get("t") || ""; ex = t && await env.DB.prepare("SELECT * FROM experts WHERE token = ? AND active = 1").bind(t).first();
        }
        if (!ex) return json({ ok: false, err: "token" }, 401, H);
        if (!PV) await env.DB.prepare("UPDATE experts SET last_seen=? WHERE id=?").bind(now(), ex.id).run();
        const ATTX = await attendees();
        const pool = ((await env.DB.prepare("SELECT id, roster_id, reg_no, field, titles, years, degree, skills, city, gender, updated, created, tasks, summary, COALESCE(slot, 1) AS slot FROM seekers WHERE status='active' AND consent=1 AND phone NOT IN (SELECT phone FROM hires) AND id NOT IN (SELECT seeker_id FROM requests WHERE outcome='hired') AND (roster_id NOT LIKE 'zz-%' OR ? = 1)").bind(ex.id.startsWith("zz-") ? 1 : 0).all()).results || []).filter(s => attendedOk(ATTX, s.roster_id)).map(s => Object.assign(s, { titles: [...new Set(JSON.parse(s.titles || "[]").map(fixT))], skills: JSON.parse(s.skills || "[]"), code: ((String(s.reg_no || "").match(/(\d+)$/) || [])[1] || s.id.slice(-4).toUpperCase()) + (s.slot === 2 ? "-2" : "") }));
        if (p === "/api/hr/vacs") { // لوحة المدرب: وظائفه المعلنة وعدد المتقدمين
          if (req.method === "POST") {
            const b = await req.json();
            if (b.close || b.open) { await env.DB.prepare("UPDATE vacancies SET status = ?, closed = ? WHERE id = ? AND expert_id = ?").bind(b.close ? "closed" : "open", b.close ? now() : null, b.close || b.open, ex.id).run(); return json({ ok: true }, 200, H); }
            const title = clip(b.title, 80); if (!title) return json({ ok: false, err: "title" }, 200, H);
            const id = b.id && (await env.DB.prepare("SELECT id FROM vacancies WHERE id = ? AND expert_id = ?").bind(b.id, ex.id).first()) ? b.id : "vac-" + tok(10);
            await env.DB.prepare("INSERT OR REPLACE INTO vacancies (id, expert_id, title, title_en, company, city, tags, intro, duties, quals, exp, status, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,COALESCE((SELECT status FROM vacancies WHERE id = ?), 'open'),COALESCE((SELECT created FROM vacancies WHERE id = ?), ?))")
              .bind(id, ex.id, title, clip(b.title_en, 80), clip(b.company, 100), clip(b.city, 40), JSON.stringify(lines(b.tags, 4)), clip(b.intro, 600), JSON.stringify(lines(b.duties)), JSON.stringify(lines(b.quals)), clip(b.exp, 300), id, id, now()).run();
            const edit = id === b.id; await logAct(env.DB, "expert:" + ex.id, edit ? "vacancy:edit" : "vacancy", id);
            if (!isTest(ex.id)) ctx.waitUntil(feed("📢", "المدرب " + ex.name + (edit ? " عدّل وظيفة: " : " أعلن وظيفة: ") + title, "صفحة المدربين"));
            return json({ ok: true, id }, 200, H);
          }
          const vs = (await env.DB.prepare("SELECT v.*, (SELECT COUNT(*) FROM applications a WHERE a.vacancy_id = v.id) AS n, (SELECT COUNT(*) FROM applications a WHERE a.vacancy_id = v.id AND a.seen = 0) AS nnew FROM vacancies v WHERE v.expert_id = ? ORDER BY v.status = 'open' DESC, v.created DESC").bind(ex.id).all()).results || [];
          return jsonRaw({ ok: true, vacancies: vs.map(v => Object.assign(vacPub(v), { n: v.n, nnew: v.nnew })) }, 200, H);
        }
        if (p === "/api/hr/apps") { // المتقدمون على وظيفة — بالاسم والجوال لأنهم قدّموا بأنفسهم
          if (req.method === "POST") {
            const b = await req.json(); const st = ["new", "fit", "interview", "no", "hired"].includes(b.status) ? b.status : null;
            const a = await env.DB.prepare("SELECT a.id, a.seeker_id, v.title FROM applications a JOIN vacancies v ON v.id = a.vacancy_id WHERE a.id = ? AND v.expert_id = ?").bind(b.id || "", ex.id).first();
            if (!a) return json({ ok: false, err: "notfound" }, 404, H);
            await env.DB.prepare("UPDATE applications SET status = COALESCE(?, status), note = COALESCE(?, note), updated = ? WHERE id = ?").bind(st, b.note == null ? null : clip(b.note, 300), now(), a.id).run();
            if (st === "hired") { const sk = await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(a.seeker_id).first(); if (sk && !(await env.DB.prepare("SELECT id FROM hires WHERE phone = ?").bind(sk.phone).first())) { await env.DB.prepare("INSERT INTO hires (id, seeker_id, roster_id, name, phone, org, title, src, created, seen) VALUES (?,?,?,?,?,?,?,?,?,0)").bind("h-" + tok(10), sk.id, sk.roster_id, sk.name, sk.phone, ex.org || "", a.title, "expert", now()).run(); if (!isTest(ex.id)) ctx.waitUntil(hubNotify("🎉 " + sk.name + " توظّف في «" + a.title + "» — عن طريق المدرب " + ex.name)); } }
            await logAct(env.DB, "expert:" + ex.id, "app:" + (st || "note"), a.id);
            return json({ ok: true }, 200, H);
          }
          const v = await env.DB.prepare("SELECT * FROM vacancies WHERE id = ? AND expert_id = ?").bind(url.searchParams.get("id") || "", ex.id).first();
          if (!v) return json({ ok: false, err: "notfound" }, 404, H);
          const rows = (await env.DB.prepare("SELECT a.id, a.created, a.status, a.note, a.seen, s.id AS sid, s.name, s.phone, s.gender, s.field, s.titles, s.years, s.degree, s.city, s.summary, s.status AS sst FROM applications a JOIN seekers s ON s.id = a.seeker_id WHERE a.vacancy_id = ? ORDER BY a.created DESC").bind(v.id).all()).results || [];
          if (!PV) await env.DB.prepare("UPDATE applications SET seen = 1 WHERE vacancy_id = ? AND seen = 0").bind(v.id).run();
          return json({ ok: true, vacancy: vacPub(v), apps: rows.map(r => ({ id: r.id, created: r.created, status: r.status, note: r.note || "", isNew: !r.seen, sid: r.sid, name: r.name, phone: r.phone, gender: r.gender, fieldName: FIELD_NAME[r.field] || "", titles: JSON.parse(r.titles || "[]"), years: r.years, degree: r.degree, city: r.city, summary: r.summary ? JSON.parse(r.summary) : [], active: r.sst === "active" })) }, 200, H);
        }
        if (p === "/api/hr/home") { // مربعات المسميات + أسئلة المتابعة المستحقة
          const tiles = {};
          pool.forEach(s => { const seen = {}; s.titles.forEach(ti => { const k = normT(ti); if (!k || seen[k]) return; seen[k] = 1; const tl = (tiles[k] = tiles[k] || { label: ti, n: 0, field: s.field, codes: [] }); tl.n++; tl.codes.push(s.code); }); });
          const due = ((await env.DB.prepare("SELECT r.id, r.job, r.created, s.name FROM requests r LEFT JOIN seekers s ON s.id = r.seeker_id WHERE r.expert_id = ? AND (r.outcome IS NULL OR r.outcome = '') AND r.created < ? ORDER BY r.created LIMIT 5").bind(ex.id, now() - FOLLOW_DAYS * 864e5).all()).results || []);
          const jobs = ((await env.DB.prepare("SELECT id, expert_id, title, note, created FROM jobs WHERE status = 'open' ORDER BY created DESC LIMIT 300").all()).results || []);
          const mine = jobs.filter(j => j.expert_id === ex.id).map(j => ({ id: j.id, title: j.title, note: j.note, created: j.created, n: pool.filter(s => s.titles.some(x => tMatch(x, j.title))).length }));
          const others = [...new Set(jobs.filter(j => j.expert_id !== ex.id).map(j => j.title))].slice(0, 150);
          if (!PV && !ex.gender && ex.phone) { const rp = await expertByPhone(ex.phone).catch(() => null); if (rp && rp.gender) { ex.gender = rp.gender; await env.DB.prepare("UPDATE experts SET gender=? WHERE id=?").bind(rp.gender, ex.id).run(); } }
          const st = await env.DB.prepare("SELECT COUNT(*) AS o, SUM(CASE WHEN outcome='hired' THEN 1 ELSE 0 END) AS h FROM requests WHERE expert_id = ?").bind(ex.id).first();
          return json({ ok: true, name: ex.name, gender: ex.gender || "", stats: { opened: (st && st.o) || 0, hired: (st && st.h) || 0 }, total: pool.length, jobs: mine, others, tiles: Object.values(tiles).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, "ar")), fields: FIELDS.map(f => ({ k: f[0], l: f[1], n: pool.filter(s => s.field === f[0]).length })).filter(f => f.n), due, ages: pool.map(s => [s.code, s.field, s.created || s.updated || 0]) }, 200, H);
        }
        if (p === "/api/hr/list") { // بطاقات بلا اسم ولا جوال حتى يطلب الخبير السيرة
          const title = url.searchParams.get("title") || "", field = url.searchParams.get("field") || "", job = url.searchParams.get("job") || "", k = normT(title);
          const mine = {}; ((await env.DB.prepare("SELECT seeker_id FROM requests WHERE expert_id = ?").bind(ex.id).all()).results || []).forEach(r => mine[r.seeker_id] = 1);
          const rows = pool.filter(s => job ? s.titles.some(x => tMatch(x, job)) : title ? s.titles.some(x => normT(x) === k) : field ? s.field === field : true)
            .sort((a, b) => (b.years || 0) - (a.years || 0) || b.updated - a.updated)
            .map(s => ({ id: s.id, code: s.code, fieldName: FIELD_NAME[s.field] || "", titles: s.titles, alsoIn: title ? s.titles.filter(x => normT(x) !== k) : [], years: s.years, degree: s.degree, city: s.city, skills: s.skills.slice(0, 5), gender: s.gender, taken: !!mine[s.id], created: s.created || s.updated || 0, summary: s.summary ? JSON.parse(s.summary) : sumFallback(s), sumAi: !!s.summary }));
          const miss = rows.filter(r => !r.sumAi).map(r => r.id); if (miss.length && !PV) ctx.waitUntil(fillSummaries(env, miss).catch(() => {}));
          return json({ ok: true, rows }, 200, H);
        }
        if (p === "/api/hr/open" && req.method === "POST") { // كشف السيرة: يُسجَّل باسم الخبير فوراً
          const b = await req.json(); const s = await env.DB.prepare("SELECT * FROM seekers WHERE id = ? AND status='active' AND consent=1").bind(b.id || "").first();
          if (!s) return json({ ok: false, err: "gone" }, 404, H);
          let r = await env.DB.prepare("SELECT * FROM requests WHERE expert_id = ? AND seeker_id = ?").bind(ex.id, s.id).first();
          const isNew = !r;
          if (!r) { r = { id: "rq-" + tok(16) }; await env.DB.prepare("INSERT INTO requests (id, expert_id, seeker_id, job, created) VALUES (?, ?, ?, ?, ?)").bind(r.id, ex.id, s.id, clip(b.job, 80), now()).run(); r.created = now(); await logAct(env.DB, "expert:" + ex.id, "open", s.id); }
          if (!isTest(ex.id) && isNew) ctx.waitUntil(feed("👁️", "المدرب " + ex.name + " فتح سيرة " + s.name + (b.job ? " — لوظيفة " + clip(b.job, 60) : ""), "صفحة المدربين"));
          return json({ ok: true, rid: r.id, name: s.name, phone: s.phone, fieldName: FIELD_NAME[s.field] || "", titles: JSON.parse(s.titles || "[]"), file: `${url.origin}/f/${r.id}`, fileName: s.file_name }, 200, H);
        }
        if (p === "/api/hr/job" && req.method === "POST") { // إضافة وظيفة مطلوبة بأبسط شكل: مسمى + ملاحظة اختيارية
          const b = await req.json();
          if (b.close) { await env.DB.prepare("UPDATE jobs SET status='closed', closed=? WHERE id=? AND expert_id=?").bind(now(), b.close, ex.id).run(); await logAct(env.DB, "expert:" + ex.id, "job:close", b.close); if (!isTest(ex.id)) ctx.waitUntil(feed("📪", "المدرب " + ex.name + " أغلق وظيفة مطلوبة", "صفحة المدربين")); return json({ ok: true }, 200, H); }
          const title = clip(b.title, 60); if (title.length < 2) return json({ ok: false, err: "title" }, 200, H);
          const dup = ((await env.DB.prepare("SELECT id, title FROM jobs WHERE expert_id = ? AND status = 'open'").bind(ex.id).all()).results || []).find(j => nk(j.title) === nk(title));
          if (dup) return json({ ok: true, dup: true, id: dup.id }, 200, H);
          const id = "jb-" + tok(12), field = keywordClassify(title).field;
          await env.DB.prepare("INSERT INTO jobs (id, expert_id, title, nkey, field, note, status, created) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)").bind(id, ex.id, title, nk(title), field, clip(b.note, 140), now()).run();
          await logAct(env.DB, "expert:" + ex.id, "job:add", title);
          if (!isTest(ex.id)) ctx.waitUntil(feed("➕", "المدرب " + ex.name + " أضاف وظيفة مطلوبة: " + title, "صفحة المدربين"));
          return json({ ok: true, id, n: pool.filter(s => s.titles.some(x => tMatch(x, title))).length }, 200, H);
        }
        if (p === "/api/hr/outcome" && req.method === "POST") {
          const b = await req.json(); const o = ["hired", "cv_no", "int_no", "view"].includes(b.outcome) ? b.outcome : "no";
          await env.DB.prepare("UPDATE requests SET outcome=?, outcome_at=? WHERE id=? AND expert_id=?").bind(o, now(), b.rid || "", ex.id).run();
          await logAct(env.DB, "expert:" + ex.id, "outcome:" + o, b.rid || "");
          if (!isTest(ex.id)) { const rq = await env.DB.prepare("SELECT s.name FROM requests r LEFT JOIN seekers s ON s.id = r.seeker_id WHERE r.id = ?").bind(b.rid || "").first(); const OUTL = { view: " اطّلع فقط على سيرة: ", hired: " قابل وتوظّف: ", cv_no: " اطّلع على السيرة وهي غير مناسبة: ", int_no: " قابل وغير مناسب: ", no: " لم يتم التوظيف: " }; ctx.waitUntil(feed(o === "hired" ? "🎉" : "➖", "المدرب " + ex.name + OUTL[o] + ((rq && rq.name) || "مرشح"), "صفحة المدربين")); }
          return json({ ok: true }, 200, H);
        }
      }
      // رابط السيرة الآمن (للعرض أو الإرسال بالواتساب): صالح 7 أيام من أول طلب، ومسجَّل باسم الخبير
      if (p.startsWith("/f/")) {
        const r = await env.DB.prepare("SELECT r.created, s.file_key, s.file_type, s.file_name, s.name, s.status FROM requests r JOIN seekers s ON s.id = r.seeker_id WHERE r.id = ?").bind(p.slice(3)).first();
        if (!r || r.status !== "active" || !r.file_key) return new Response("الرابط غير صالح أو حُذفت السيرة", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        if (now() - r.created > SHARE_DAYS * 864e5) return new Response("انتهت صلاحية هذا الرابط — افتح السيرة من صفحة الخبراء مجدداً", { status: 410, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const o = await env.CV_BUCKET.get(r.file_key); if (!o) return new Response("الملف غير موجود", { status: 404 });
        const ext = r.file_type === "application/pdf" ? "pdf" : "docx";
        return new Response(o.body, { headers: { "Content-Type": r.file_type, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent("سيرة " + (r.name || "") + "." + ext)}`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
      }

      // ---------- لوحة المؤسس ----------
      if (p === "/api/admin/init" && req.method === "POST") { // مرة واحدة فقط: ينشئ مفتاح اللوحة إن لم يوجد
        const ex = await env.DB.prepare("SELECT v FROM meta WHERE k = 'admin'").first();
        if (ex) return json({ ok: false, err: "exists" }, 409, H);
        const key = "cvk-" + tok(28);
        await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('admin', ?)").bind(await sha(key)).run();
        await logAct(env.DB, "admin", "init", "");
        return json({ ok: true, key }, 200, H);
      }
      if (p === "/api/admin/status") { const ex = await env.DB.prepare("SELECT v FROM meta WHERE k = 'admin'").first(); return json({ ok: true, ready: !!ex }, 200, H); }
      if (p === "/api/media/health") { // حالة السحب فقط (بدون أرقام): هل الإحصائيات شغالة؟
        await mediaSchema(env.DB); ctx.waitUntil(mediaTick(env).catch(() => {}));
        const r = await env.DB.prepare("SELECT day, extra FROM media_snap WHERE plat = 'instagram' AND src = 'api' ORDER BY day DESC LIMIT 1").first();
        let e = {}; try { e = JSON.parse((r && r.extra) || "{}"); } catch (x) {}
        const l = await metaGet(env.DB, "media_last"), a = await metaGet(env.DB, "media_bf_ig"), b = await metaGet(env.DB, "media_bf_site");
        return jsonRaw({ ok: true, day: r && r.day, insights: r ? !e.err : null, insightsErr: e.err || "", igErr: (l && l.igErr) || "", fbErr: (l && l.fbErr) || "", fb: await env.DB.prepare("SELECT day, followers FROM media_snap WHERE plat = 'facebook' AND src = 'api' ORDER BY day DESC LIMIT 1").first() ? "ok" : "none", fbPosts: (await env.DB.prepare("SELECT COUNT(*) AS n FROM fb_posts").first()).n, archive: { ig: !!(a && a.done), site: !!(b && b.done), fb: !!((await metaGet(env.DB, "media_bf_fb")) || {}).done } }, 200, Object.assign({ "Access-Control-Allow-Origin": "*" }));
      }
      if (p.startsWith("/api/media/")) { // إحصائيات الإعلام — لمن له «وثّق» في البوابة
        const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!await staffCan(bt, ["docs.view", "docs.add", "docs.review", "docs.export"])) return jsonRaw({ ok: false, err: "auth" }, 401, H);
        if (p === "/api/media/stats") {
          const y = /^\d{4}$/.test(url.searchParams.get("year") || "") ? url.searchParams.get("year") : String(new Date().getFullYear());
          if (url.searchParams.get("tick") === "1") { try { await mediaTick(env); } catch (e) {} } else ctx.waitUntil(mediaTick(env).catch(() => {}));
          return jsonRaw(await mediaStats(env, y), 200, H);
        }
        if (req.method === "POST" && (p === "/api/media/manual" || p === "/api/media/base")) {
          if (!await staffCan(bt, ["docs.add", "docs.review"])) return jsonRaw({ ok: false, err: "perm" }, 403, H);
          await mediaSchema(env.DB);
          const b = await req.json(), who = String(b.by || "").slice(0, 60);
          const num = v => v === "" || v == null ? null : Math.max(0, Math.round(+v)) || (+v === 0 ? 0 : null);
          if (p === "/api/media/manual") {
            if (!MEDIA_PLATS.includes(b.plat) || !/^\d{4}-\d{2}-\d{2}$/.test(b.day || "")) return jsonRaw({ ok: false, err: "bad" }, 400, H);
            if (b.del) await env.DB.prepare("DELETE FROM media_snap WHERE day = ? AND plat = ? AND src = 'manual'").bind(b.day, b.plat).run();
            else await env.DB.prepare("INSERT OR REPLACE INTO media_snap (day, plat, followers, posts, extra, src, by) VALUES (?,?,?,?,?,?,?)").bind(b.day, b.plat, num(b.followers), num(b.posts), "{}", "manual", who).run();
          } else {
            if (!/^\d{4}$/.test(b.year || "") || !/^[fpw]:[a-z]{1,20}$/.test(b.k || "")) return jsonRaw({ ok: false, err: "bad" }, 400, H);
            if (b.v === "" || b.v == null) await env.DB.prepare("DELETE FROM media_base WHERE year = ? AND k = ?").bind(b.year, b.k).run();
            else await env.DB.prepare("INSERT OR REPLACE INTO media_base (year, k, v, by, t) VALUES (?,?,?,?,?)").bind(b.year, b.k, num(b.v), who, now()).run();
          }
          return jsonRaw({ ok: true }, 200, H);
        }
        return jsonRaw({ ok: false, err: "404" }, 404, H);
      }
      if (p.startsWith("/api/files/")) return await filesApi(req, env, url, p, H); // التراخيص والتعاميم
      if (p.startsWith("/api/cert/")) return await certApi(req, env, url, p, H); // شهادات رعاة التقويم
      if (p.startsWith("/api/aid/")) return await aidApi(req, env, url, p, H); // لجنة المساعدات
      if (p.startsWith("/api/heritage-admin/")) { // الصور التاريخية — لمن له صلاحية القسم في البوابة
        const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!await staffCan(bt, ["heritage.view", "heritage.manage"])) return jsonRaw({ ok: false, err: "auth" }, 401, H);
        await herSchema(env.DB);
        const id = url.searchParams.get("id") || "";
        if (p === "/api/heritage-admin/list") {
          const rows = (await env.DB.prepare("SELECT id, t, place, source, taken, name, phone, thumb_key, file_type, file_name, size, w, h, status, note, updated, by FROM heritage ORDER BY t DESC LIMIT 2000").all()).results || [];
          return jsonRaw({ ok: true, rows: rows.map(r => Object.assign(r, { thumb: !!r.thumb_key, thumb_key: undefined })), manage: await staffCan(bt, ["heritage.manage"]) }, 200, H);
        }
        if (p === "/api/heritage-admin/img") { // full=1 للأصل، وإلا المصغّرة (أو الأصل لو ما فيه مصغّرة)
          const r = await env.DB.prepare("SELECT file_key, thumb_key, file_type, file_name FROM heritage WHERE id = ?").bind(id).first();
          if (!r) return jsonRaw({ ok: false, err: "nofile" }, 404, H);
          const full = url.searchParams.get("full") === "1" || !r.thumb_key, o = await env.CV_BUCKET.get(full ? r.file_key : r.thumb_key);
          if (!o) return jsonRaw({ ok: false, err: "nofile" }, 404, H);
          const hd = Object.assign({ "Content-Type": full ? r.file_type : "image/jpeg", "Cache-Control": "private, max-age=3600" }, H);
          if (url.searchParams.get("dl") === "1") hd["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(r.file_name || id)}`;
          return new Response(o.body, { headers: hd });
        }
        if (p === "/api/heritage-admin/feed-link") { // رابط الون درايف — لمن يملك صلاحية الإدارة فقط
          if (!await staffCan(bt, ["heritage.manage"])) return jsonRaw({ ok: false, err: "perm" }, 403, H);
          return jsonRaw({ ok: true, url: `${url.origin}/api/heritage-feed?k=${await herKey(env.DB)}` }, 200, H);
        }
        if (req.method === "POST" && p === "/api/heritage-admin/edit") {
          if (!await staffCan(bt, ["heritage.manage"])) return jsonRaw({ ok: false, err: "perm" }, 403, H);
          const b = await req.json().catch(() => ({})), who = clip(b.by, 60);
          const r = await env.DB.prepare("SELECT file_key, thumb_key, status, approved FROM heritage WHERE id = ?").bind(b.id || "").first();
          if (!r) return jsonRaw({ ok: false, err: "notfound" }, 404, H);
          if (b.del) {
            try { await env.CV_BUCKET.delete(r.file_key); if (r.thumb_key) await env.CV_BUCKET.delete(r.thumb_key); } catch (e) {}
            await env.DB.prepare("DELETE FROM heritage WHERE id = ?").bind(b.id).run();
            return jsonRaw({ ok: true }, 200, H);
          }
          const place = clip(b.place, 120); if (place.length < 2) return jsonRaw({ ok: false, err: "place" }, 400, H);
          const st = HER_ST.includes(b.status) ? b.status : "new", appr = st === "approved" ? (r.status === "approved" && r.approved ? r.approved : now()) : null;
          await env.DB.prepare("UPDATE heritage SET status = ?, note = ?, place = ?, source = ?, taken = ?, updated = ?, by = ?, approved = ? WHERE id = ?")
            .bind(st, clip(b.note, 500), place, clip(b.source, 120), clip(b.taken, 60), now(), who, appr, b.id).run();
          return jsonRaw({ ok: true }, 200, H);
        }
        return jsonRaw({ ok: false, err: "404" }, 404, H);
      }
      if (p.startsWith("/api/admin")) {
        const k = url.searchParams.get("k") || "";
        const bt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
        if (!await staffOk(bt) && !await adminOk(env.DB, k)) return json({ ok: false, err: "key" }, 401, H);
        if (p === "/api/admin/suggestions") { // صندوق المقترحات — للأدمن فقط
          if (!await staffAdmin(bt) && !await adminOk(env.DB, k)) return json({ ok: false, err: "key" }, 403, H);
          await env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id TEXT PRIMARY KEY, t INTEGER, cat TEXT, text TEXT, name TEXT, phone TEXT, ip TEXT, status TEXT DEFAULT 'new', note TEXT, updated INTEGER)").run();
          if (req.method === "POST") { const b = await req.json(); if (b.del) await env.DB.prepare("DELETE FROM suggestions WHERE id = ?").bind(b.id || "").run(); else await env.DB.prepare("UPDATE suggestions SET status = ?, note = ?, updated = ? WHERE id = ?").bind(String(b.status || "new").slice(0, 20), String(b.note || "").slice(0, 500), now(), b.id || "").run(); return jsonRaw({ ok: true }, 200, H); }
          const rows = (await env.DB.prepare("SELECT id, t, cat, text, name, phone, status, note, updated FROM suggestions ORDER BY t DESC LIMIT 500").all()).results || [];
          return jsonRaw({ ok: true, rows }, 200, H);
        }
        if (p === "/api/admin/stats" || p === "/api/admin/live") { // إحصائيات الزوار — للأدمن فقط
          if (!await staffAdmin(bt) && !await adminOk(env.DB, k)) return json({ ok: false, err: "key" }, 403, H);
          if (p === "/api/admin/live") return jsonRaw(Object.assign({ ok: true }, await statsLive(env.DB)), 200, H);
          const days = Math.max(1, Math.min(90, +url.searchParams.get("days") || 7));
          const extra = { experts: await env.DB.prepare("SELECT COUNT(*) AS n, SUM(last_seen > ?) AS active7 FROM experts WHERE id NOT LIKE 'zz-%' AND pin_at IS NOT NULL").bind(now() - 7 * DAY).first(),
            seekers: await env.DB.prepare("SELECT COUNT(*) AS n, SUM(consent = 1) AS shown, SUM(created > ?) AS recent FROM seekers WHERE status = 'active' AND roster_id NOT LIKE 'zz-%'").bind(now() - days * DAY).first(),
            opened: await env.DB.prepare("SELECT COUNT(*) AS n FROM requests WHERE created > ? AND expert_id NOT LIKE 'zz-%'").bind(now() - days * DAY).first() };
          return jsonRaw(Object.assign({ ok: true, extra, names: PAGES }, await statsFull(env.DB, days, url.searchParams.get("page") || "")), 200, H);
        }
        if (p === "/api/admin/list") {
          const ATTA = await attendees();
          const rows = (await env.DB.prepare("SELECT id, roster_id, name, phone, reg_no, gender, field, titles, years, degree, city, consent, status, ai, created, updated, COALESCE(slot, 1) AS slot FROM seekers WHERE roster_id NOT LIKE 'zz-%' ORDER BY updated DESC").all()).results || [];
          const reqs = (await env.DB.prepare("SELECT r.*, e.name AS expert, e.org AS org, s.name AS seeker FROM requests r LEFT JOIN experts e ON e.id = r.expert_id LEFT JOIN seekers s ON s.id = r.seeker_id WHERE r.expert_id NOT LIKE 'zz-%' ORDER BY r.created DESC LIMIT 500").all()).results || [];
          const dx = (await env.DB.prepare("SELECT id, name, org, phone, active, created, last_seen, pin_at FROM experts WHERE id NOT LIKE 'zz-%' ORDER BY created").all()).results || [];
          const ro = await rosterExperts(), byId = Object.fromEntries(dx.map(x => [x.id, x]));
          const experts = (ro || []).map(p => Object.assign({ id: p.id, name: p.name, phone: p.phone, gender: p.gender, reg_no: p.regNo, active: 1, created: null, last_seen: null, pin_at: null }, byId[p.id] ? { org: byId[p.id].org, active: byId[p.id].active, created: byId[p.id].created, last_seen: byId[p.id].last_seen, pin_at: byId[p.id].pin_at } : {}, { name: p.name, phone: p.phone }));
          dx.forEach(x => { if (!experts.some(y => y.id === x.id)) experts.push(Object.assign({ gone: true }, x)); });
          const pool = ((await env.DB.prepare("SELECT titles FROM seekers WHERE status='active' AND consent=1 AND phone NOT IN (SELECT phone FROM hires) AND id NOT IN (SELECT seeker_id FROM requests WHERE outcome='hired') AND roster_id NOT LIKE 'zz-%'").all()).results || []).map(s => JSON.parse(s.titles || "[]"));
          const jobs = ((await env.DB.prepare("SELECT j.*, e.name AS expert FROM jobs j LEFT JOIN experts e ON e.id = j.expert_id WHERE j.expert_id NOT LIKE 'zz-%' ORDER BY j.created DESC LIMIT 500").all()).results || []).map(j => Object.assign(j, { n: pool.filter(ts => ts.some(x => tMatch(x, j.title))).length }));
          const hires = (await env.DB.prepare("SELECT * FROM hires WHERE roster_id NOT LIKE 'zz-%' ORDER BY created DESC LIMIT 500").all()).results || [];
          const vacs = ((await env.DB.prepare("SELECT v.*, e.name AS expert FROM vacancies v LEFT JOIN experts e ON e.id = v.expert_id ORDER BY v.created DESC").all()).results || []).map(v => Object.assign(vacPub(v), { expert: v.expert || "", expert_id: v.expert_id }));
          const apps = (await env.DB.prepare("SELECT a.id, a.vacancy_id, a.status, a.note, a.seen, a.created, a.updated, s.id AS sid, s.name, s.phone, s.gender, s.field, s.titles, s.years, s.degree, s.city, s.status AS sst FROM applications a LEFT JOIN seekers s ON s.id = a.seeker_id ORDER BY a.created DESC LIMIT 2000").all()).results || [];
          return json({ ok: true, rosterOk: !!ro, vacs, apps, jobs, hires, seekers: rows.map(r => Object.assign(r, { attended: attendedOk(ATTA, r.roster_id), fieldName: FIELD_NAME[r.field] || "", titles: JSON.parse(r.titles || "[]") })), requests: reqs, experts, fields: FIELDS.map(f => ({ k: f[0], l: f[1] })) }, 200, H);
        }
        if (p === "/api/admin/code" && req.method === "POST") { // رمز دخول جديد من 6 أرقام — يُعرض للمؤسس مرة واحدة ليرسله بالواتساب
          const b = await req.json(); const ro = await rosterExperts(); const pr = ro && ro.find(x => x.id === b.id);
          if (!pr) return json({ ok: false, err: "notexpert" }, 200, H);
          if (!/^05\d{8}$/.test(pr.phone)) return json({ ok: false, err: "phone" }, 200, H);
          const a = new Uint32Array(1); crypto.getRandomValues(a); const code = String(100000 + a[0] % 900000), hash = await sha(pr.id + ":" + code);
          const ex = await env.DB.prepare("SELECT id FROM experts WHERE id = ?").bind(pr.id).first();
          if (ex) await env.DB.prepare("UPDATE experts SET pin_hash=?, pin_at=?, fails=0, lock_until=0, name=?, phone=?, active=1 WHERE id=?").bind(hash, now(), pr.name, pr.phone, pr.id).run();
          else await env.DB.prepare("INSERT INTO experts (id, token, name, org, phone, active, created, pin_hash, pin_at) VALUES (?, ?, ?, '', ?, 1, ?, ?, ?)").bind(pr.id, "x-" + tok(12), pr.name, pr.phone, now(), hash, now()).run();
          await logAct(env.DB, "admin", "code", pr.id);
          return json({ ok: true, code, phone: pr.phone, name: pr.name }, 200, H);
        }
        if (p === "/api/admin/edit" && req.method === "POST") { // تحكم كامل للمؤسس: تعديل السيرة، نتيجة الطلب، حالة الوظيفة
          const b = await req.json();
          if (b.t === "seeker") {
            const sk = await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(b.id || "").first(); if (!sk) return json({ ok: false, err: "notfound" }, 404, H);
            const field = FIELD_NAME[b.field] ? b.field : sk.field;
            const titles = (Array.isArray(b.titles) ? b.titles : JSON.parse(sk.titles || "[]")).map(x => clip(x, 60)).filter(Boolean).slice(0, 6);
            await env.DB.prepare("UPDATE seekers SET field=?, titles=?, city=?, updated=? WHERE id=?").bind(field, JSON.stringify(titles), clip(b.city ?? sk.city, 40), now(), sk.id).run();
          } else if (b.t === "req") {
            const o = ["hired", "no", "cv_no", "int_no", "view", ""].includes(b.outcome) ? b.outcome : "";
            await env.DB.prepare("UPDATE requests SET outcome=?, outcome_at=? WHERE id=?").bind(o || null, o ? now() : null, b.id || "").run();
          } else if (b.t === "job") {
            await env.DB.prepare("UPDATE jobs SET status=?, closed=? WHERE id=?").bind(b.status === "open" ? "open" : "closed", b.status === "open" ? null : now(), b.id || "").run();
          } else return json({ ok: false, err: "bad" }, 400, H);
          await logAct(env.DB, "admin", "edit:" + b.t, b.id || "");
          return json({ ok: true }, 200, H);
        }
        if (p === "/api/admin/row-del" && req.method === "POST") { // حذف سطر من «من وصلته فرصة» أو «الوظائف المطلوبة»
          const b = await req.json(); const t = b.t === "job" ? "jobs" : b.t === "req" ? "requests" : "";
          if (!t || !b.id) return json({ ok: false, err: "bad" }, 400, H);
          await env.DB.prepare(`DELETE FROM ${t} WHERE id = ?`).bind(b.id).run();
          await logAct(env.DB, "admin", "del:" + b.t, b.id);
          return json({ ok: true }, 200, H);
        }
        if (p === "/api/admin/backup") { // نسخة احتياطية كاملة لجداول D1 (للمؤسس فقط)
          const out = {};
          for (const t of ["seekers", "experts", "requests", "jobs", "hires", "log", "meta"]) out[t] = (await env.DB.prepare(`SELECT * FROM ${t}`).all()).results || [];
          return json({ ok: true, at: now(), tables: out }, 200, H);
        }
        if (p === "/api/admin/seeker-del" && req.method === "POST") { // حذف سيرة من لوحة المؤسس: الملف يُحذف نهائياً
          const b = await req.json(); const sk = await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(b.id).first();
          if (!sk) return json({ ok: false, err: "notfound" }, 404, H);
          if (sk.file_key) { try { await env.CV_BUCKET.delete(sk.file_key); } catch (e) {} }
          await env.DB.prepare("UPDATE seekers SET status='deleted', text='', file_key='', titles='[]', skills='[]', token=?, updated=? WHERE id=?").bind("x-" + tok(12), now(), sk.id).run();
          await logAct(env.DB, "admin", "delete", sk.id);
          return json({ ok: true }, 200, H);
        }
        if (p === "/api/admin/hire" && req.method === "POST") { // تسجيل توظيف من المؤسس / حذفه / تعليم المقروء
          const b = await req.json();
          if (b.seen) { await env.DB.prepare("UPDATE hires SET seen=1 WHERE seen=0").run(); return json({ ok: true }, 200, H); }
          if (b.del) { await env.DB.prepare("DELETE FROM hires WHERE id=?").bind(b.del).run(); return json({ ok: true }, 200, H); }
          if (b.restore) { // إرجاع الشخص لقائمة المدربين: يُلغى كل تسجيل توظيف له (بلاغه، تسجيل المؤسس، تأكيد الخبير)
            const ph = phoneNorm(b.phone || ""), sid = String(b.seeker || "");
            await env.DB.prepare("DELETE FROM hires WHERE (phone = ? AND ? != '') OR (seeker_id = ? AND ? != '')").bind(ph, ph, sid, sid).run();
            if (sid) await env.DB.prepare("UPDATE requests SET outcome='returned', outcome_at=? WHERE seeker_id = ? AND outcome = 'hired'").bind(now(), sid).run();
            await logAct(env.DB, "admin", "hire:restore", sid || ph);
            return json({ ok: true }, 200, H);
          }
          const sk = await env.DB.prepare("SELECT * FROM seekers WHERE id = ?").bind(b.id).first();
          if (!sk) return json({ ok: false, err: "notfound" }, 404, H);
          await env.DB.prepare("INSERT INTO hires (id, seeker_id, roster_id, name, phone, org, title, src, created, seen) VALUES (?,?,?,?,?,?,?,?,?,1)").bind("h-" + tok(10), sk.id, sk.roster_id, sk.name, sk.phone, clip(b.org, 80), clip(b.title, 80), "admin", now()).run();
          await logAct(env.DB, "admin", "hire", sk.id);
          return json({ ok: true }, 200, H);
        }
        if (p === "/api/admin/expert" && req.method === "POST") { const b = await req.json(); await env.DB.prepare("UPDATE experts SET active=?, token=? WHERE id=?").bind(b.active ? 1 : 0, b.active ? tok(24) : "x-" + tok(12), b.id || "").run(); return json({ ok: true }, 200, H); }
        if (p === "/api/admin/file") {
          const s = await env.DB.prepare("SELECT file_key, file_type, file_name FROM seekers WHERE id = ?").bind(url.searchParams.get("id") || "").first();
          if (!s || !s.file_key) return json({ ok: false, err: "nofile" }, 404, H);
          const o = await env.CV_BUCKET.get(s.file_key); if (!o) return json({ ok: false, err: "nofile" }, 404, H);
          return new Response(o.body, { headers: Object.assign({ "Content-Type": s.file_type, "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(s.file_name || "cv")}`, "Cache-Control": "no-store" }, H) });
        }
      }
      return json({ ok: false, err: "notfound" }, 404, H);
    } catch (e) {
      return json({ ok: false, err: "server", detail: String(e && e.message || e).slice(0, 200) }, 500, H);
    }
  }
};
