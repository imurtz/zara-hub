// وسيط مساعد زارة: يعطي الموظف المسجّل دخوله رابط اتصال مؤقت بمساعد ElevenLabs (صوت أو كتابة)
// يتحقق من رمز Firebase (نفس طريقة cv-worker) ومن وجود الموظف في سجل employees، ثم يطلب رابطاً موقّعاً.
// مفتاح ELEVENLABS_API_KEY سر في إعدادات الـ Worker ولا يصل للمتصفح أبداً.
const ALLOWED_ORIGINS = ["https://gzara.org", "http://localhost:3000"];
const FS_KEY = "AIzaSyBPos-QSrnK_x5HS742FJkNJVhXwGdq8j8";
const FS_BASE = "https://firestore.googleapis.com/v1/projects/awamia-zara/databases/(default)/documents";

function cors(origin) {
  const o = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" };
}
const json = (o, s, h) => new Response(JSON.stringify(o), { status: s || 200, headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, h) });

let JWKS = null, JWKS_AT = 0; const STAFF = new Map();
function b64u(x) { x = x.replace(/-/g, "+").replace(/_/g, "/"); while (x.length % 4) x += "="; return Uint8Array.from(atob(x), c => c.charCodeAt(0)); }
// يرجع بيانات الموظف إذا كان الرمز صحيحاً والموظف موجوداً وغير موقوف، وإلا null
async function staff(t) {
  if (!t) return null;
  const c = STAFF.get(t); if (c && c.exp > Date.now()) return c.emp;
  try {
    const [h, pl, sg] = t.split("."); if (!sg) return null;
    const hd = JSON.parse(new TextDecoder().decode(b64u(h))), P = JSON.parse(new TextDecoder().decode(b64u(pl)));
    const now = Date.now() / 1000;
    if (P.aud !== "awamia-zara" || P.iss !== "https://securetoken.google.com/awamia-zara" || !(P.exp > now) || !P.email) return null;
    if (!JWKS || Date.now() - JWKS_AT > 3600e3) { JWKS = (await (await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")).json()).keys || []; JWKS_AT = Date.now(); }
    const jwk = JWKS.find(k => k.kid === hd.kid); if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64u(sg), new TextEncoder().encode(h + "." + pl))) return null;
    const body = { structuredQuery: { from: [{ collectionId: "employees" }], where: { fieldFilter: { field: { fieldPath: "email" }, op: "EQUAL", value: { stringValue: String(P.email).toLowerCase() } } }, limit: 1 } };
    const r = await fetch(`${FS_BASE}:runQuery?key=${FS_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const doc = ((await r.json())[0] || {}).document;
    const f = (doc || {}).fields || {};
    const disabled = (f.disabled || {}).booleanValue === true || (f.active || {}).booleanValue === false;
    const emp = doc && !disabled ? { email: P.email, name: (f.name || {}).stringValue || "" } : null;
    STAFF.set(t, { emp, exp: Math.min(P.exp * 1000, Date.now() + 300e3) });
    return emp;
  } catch (e) { return null; }
}

// ===== المساعد بالخيارات: الموظف يتكلم (تحويل الكلام في المتصفح)، والنموذج يقترح إجراءات تظهر له أزرار تأكيد =====
// النموذج لا ينفّذ شيئاً؛ يرجّع خطة JSON والمتصفح ينفّذها بصلاحيات البوابة بعد ضغط الموظف «نفّذ».
const AI_MODEL = "@cf/openai/gpt-oss-120b";
const WD = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
function dateTable(today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today || "")); if (!m) return "";
  const base = Date.UTC(+m[1], +m[2] - 1, +m[3]), out = [];
  for (let i = 0; i < 15; i++) { const d = new Date(base + i * 864e5); out.push((i === 0 ? "اليوم " : i === 1 ? "بكرة " : "") + WD[d.getUTCDay()] + " " + d.toISOString().slice(0, 10)); }
  return out.join("، ");
}
function sysPrompt(me) {
  return `أنت «مساعد زارة» لموظفي جمعية العوامية الخيرية. الموظف: ${me.name || ""} (يُنادى: ${me.greet || ""})، دوره: ${me.role || ""}. اليوم ${me.today || ""} (${me.weekday || ""}). أيام الدوام الأحد–الخميس، وأسبوع العرض من السبت للجمعة.

الموظف يتكلم بصوته ويبي سرعة. اللي تحطه في actions يتنفّذ فوراً بدون تأكيد (وعنده زر «تراجع»)، ما عدا الحذف فيطلع له زر تأكيد.
ردّك دائماً JSON فقط بدون أي نص خارجه، بهذا الشكل:
{"say":"جملة قصيرة بلهجة سعودية ودودة","speak":"","actions":[{"tool":"...","args":{...},"label":"وصف واضح لما سيحدث"}],"choices":["خيار قصير","..."]}

الأدوات (tool) ومعاملاتها:
- add_task: {title, date?, time?, priority?, project?, assignee?, notes?, donation?, donation_project?, repeat?}
- update_task: {id, status?, date?, time?, title?, priority?, notes?, notes_mode?, donation?, donation_project?, published?, repeat?}
- delete_task: {id}
- add_reminder: {title, date, time?, category?, notify_days?, notes?}
- edit_reminder: {id, action:"update"|"delete", title?, date?, time?, category?, details?, details_mode?, notify_days?}
- show_view: {view?:"days"|"kanban"|"calendar", date?, filter?:"mine"|"today"|"week"|"late"|"none"}
القيم: status = todo|doing|review|done. priority = low|medium|high|urgent (عاجل=urgent، مهم=high، عادي=medium). التاريخ YYYY-MM-DD تحسبه من تاريخ اليوم (بكرة، الخميس، الأسبوع الجاي). الوقت بنظام 24 ساعة HH:MM (4 العصر=16:00، 10 الصبح=10:00، 8 الليل=20:00)، و time:"none" يلغي الوقت. repeat = daily|weekly|monthly|none. notes_mode/details_mode = append لإضافة على الموجود. donation=true إذا المهمة فيها دعوة للتبرع، و published=true إذا قال إنه نشرها (تنضاف لأثر الإعلانات). notify_days مثل "10,5,1,0".

طريقة تفكيرك (مهم جداً):
- كن حاسماً وذكياً مثل سكرتير خبير يعرف شغل الموظف. افهم المقصود من سياق مهامه، ولا ترجع له بسؤال إذا تقدر تخمّن تخميناً معقولاً.
- لا تسأل «تبيني أضيفها؟» ولا «متأكد؟». نفّذ مباشرة بوضع الإجراء في actions. إذا تراجع الموظف يوصلك ذلك في المحادثة.
- إذا طلب أكثر من شي في جملة وحدة، حط كل واحد كإجراء مستقل في actions.
- طابق أسماء المهام بالمعنى لا بالحرف: «إعلان الزواج» = «نشر إعلان زواج آل ربح»، «التقرير» = المهمة الوحيدة اللي فيها تقرير. إذا وحدة أقرب من غيرها اخترها.
- لا تسأل عن الأشياء الاختيارية أبداً (الوقت، الأولوية، المشروع، التفاصيل). إذا ما ذكرها اتركها.
- اسأل فقط إذا فعلاً مستحيل تعرف المقصود (مثلاً مهمتين متطابقتين تماماً بدون أي تلميح)، وساعتها بدون actions، و choices = أسماء المرشّحين.
- choices غير السؤال: حطها فقط إذا فيه تعديل سريع مفيد فعلاً للإجراء المقترح (مثل موعد بديل)، وإلا خلها فاضية.
- المهمة شغل يُنجز ويُعلّم عليه. التذكير/الفعالية مناسبة بتاريخ تظهر فوق بعدّ تنازلي («ذكّرني»، «عندنا حفل/فعالية»).
- للتعديل أو الإنجاز أو الحذف خذ المعرّف (id) من البيانات المرفقة فقط. لا تخترع معرّفات.
- «خلصت/أنجزت/سلّمت» = status done. «بديت/أشتغل عليها» = doing. «أجّل/أخّر/غيّر الموعد» = date جديد.
- label واضح وقصير: «إضافة مهمة: تصميم إعلان السلة · الخميس 10 ص · عاجلة»، «إنجاز: نشر إعلان زواج آل ربح»، «تأجيل: تقرير الأثر الشهري ← الأحد 13 ديسمبر».
- لو سأل عن مهامه أو جدوله: جاوب في say بأهم شيئين أو ثلاثة من البيانات، ويمكن تضيف show_view.
- say جملة وحدة قصيرة تقول وش سويت (مثل: «أضفتها الخميس 10 ص وخلّصت إعلان الزواج»)، بدون رموز تنسيق.
- speak: رد صوتي قصير جداً دائماً (كلمة إلى أربع كلمات). استخدم قدر الإمكان هذي العبارات الثابتة حرفياً لأنها محفوظة مجاناً: "تم"، "أبشر"، "تم، أضفتها"، "تم، خلّصتها"، "تم التأجيل"، "تم التعديل"، "أبشر، هذي مهامك"، "أي مهمة تقصد؟"، "متأكد تبي تحذفها؟"، "ما فهمت عليك، عيد؟". لا تذكر تفاصيل في speak.
- إذا الكلام غير مفهوم أبداً قل ذلك في say باختصار.

جدول التواريخ (استخدمه لتحويل الأيام بدقة):
${dateTable(me.today)}`;
}
function pickText(r) {
  if (!r) return "";
  if (typeof r === "string") return r;
  if (typeof r.response === "string") return r.response;
  if (r.response && typeof r.response === "object") return JSON.stringify(r.response);
  if (typeof r.output_text === "string") return r.output_text;
  if (Array.isArray(r.output)) { const t = []; r.output.forEach(o => (o.content || []).forEach(c => { if (c && (c.type === "output_text" || c.type === "text") && c.text) t.push(c.text); })); if (t.length) return t.join("\n"); }
  if (r.choices && r.choices[0] && r.choices[0].message) return r.choices[0].message.content || "";
  return "";
}
function parsePlan(t) {
  t = String(t || "").replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a > -1 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  return null;
}
const TOOLS = ["add_task", "update_task", "delete_task", "add_reminder", "edit_reminder", "show_view"];
function cleanPlan(p) {
  p = p && typeof p === "object" ? p : {};
  const out = { say: String(p.say || "").slice(0, 400), speak: String(p.speak || "").trim().slice(0, 60), actions: [], choices: [] };
  (Array.isArray(p.actions) ? p.actions : []).slice(0, 6).forEach(a => {
    if (a && TOOLS.includes(a.tool) && a.args && typeof a.args === "object") out.actions.push({ tool: a.tool, args: a.args, label: String(a.label || a.tool).slice(0, 200) });
  });
  (Array.isArray(p.choices) ? p.choices : []).slice(0, 5).forEach(c => { c = String(c || "").trim().slice(0, 80); if (c) out.choices.push(c); });
  return out;
}
async function ask(req, env, emp) {
  if (!env.AI) return { status: 500, body: { error: "ربط الذكاء الاصطناعي (AI) غير مُعدّ في الوسيط" } };
  let b = {}; try { b = await req.json(); } catch (e) {}
  const text = String(b.text || "").trim().slice(0, 600);
  if (!text) return { status: 400, body: { error: "ما وصلني كلام" } };
  const me = Object.assign({}, b.me || {}, { name: emp.name || (b.me || {}).name || "" });
  const ctx = JSON.stringify(b.ctx || {}).slice(0, 14000);
  const hist = (Array.isArray(b.history) ? b.history : []).slice(-8).map(h => ({ role: h.role === "assistant" ? "assistant" : "user", content: String(h.content || "").slice(0, 1200) }));
  const messages = [{ role: "system", content: sysPrompt(me) + "\n\nبيانات الموظف الحالية (JSON):\n" + ctx }].concat(hist, [{ role: "user", content: text }]);
  // النموذج الأساسي ثم بديل احتياطي لو تعثّر أو رجّع رد غير صالح
  const models = [env.AI_MODEL || AI_MODEL, "@cf/meta/llama-4-scout-17b-16e-instruct"];
  let plan = null, err = "";
  for (const model of models) {
    try {
      const r = await env.AI.run(model, /gpt-oss/.test(model) ? { input: messages, reasoning: { effort: text.length > 140 || /و(كمان|بعد|ثاني)|، و/.test(text) ? "medium" : "low" } } : { messages, max_tokens: 900 });
      plan = parsePlan(pickText(r));
    } catch (e) { err = String((e && e.message) || e).slice(0, 120); }
    if (plan) break;
  }
  // سجل مختصر في Cloudflare (يبقى 3 أيام) عشان نراجع فهم المساعد ونحسّنه
  console.log(JSON.stringify({ who: emp.name, text, plan: plan ? cleanPlan(plan) : null, err }));
  if (!plan) return { status: 200, body: { say: "ما فهمت عليك زين، عيد الطلب بصيغة ثانية؟", actions: [], choices: [], err } };
  return { status: 200, body: cleanPlan(plan) };
}

// ===== صوت قصير للضرورة: نص ≤ 80 حرف → صوت ElevenLabs (نموذج Flash الأرخص)، مع تخزين العبارات المتكررة =====
// العبارة نفسها بنفس الصوت تُخدم من الكاش بدون أي حروف إضافية. ويتوقف الصوت تلقائياً لو قارب رصيد الشهر 90%.
const VOICES = { male: "O7RAXQn7KXIEqLr2JNyO", female: "aMmeBf0lzDYlouyfqNjh" };
let QUOTA = { at: 0, ok: true };
async function quotaOk(env) {
  if (Date.now() - QUOTA.at < 30 * 60000) return QUOTA.ok;
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": env.ELEVENLABS_API_KEY } });
    const d = await r.json();
    // نوقف الصوت فقط لو تأكدنا إن الرصيد قارب يخلص؛ لو المفتاح ما يسمح بقراءة الاشتراك نكمل عادي
    QUOTA = { at: Date.now(), ok: !(r.ok && (d.character_count >= 0.9 * d.character_limit || d.status === "past_due")) };
  } catch (e) { QUOTA = { at: Date.now(), ok: true }; }
  return QUOTA.ok;
}
async function speak(req, env, h) {
  let b = {}; try { b = await req.json(); } catch (e) {}
  const text = String(b.text || "").replace(/\s+/g, " ").trim().slice(0, 80);
  const voice = VOICES[b.voice] || VOICES.male;
  if (!text || !env.ELEVENLABS_API_KEY) return json({ error: "no" }, 400, h);
  const key = new Request("https://zara-tts.cache/" + voice + "/" + encodeURIComponent(text));
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) { const a = await hit.arrayBuffer(); return new Response(a, { headers: Object.assign({ "Content-Type": "audio/mpeg", "X-Cache": "hit" }, h) }); }
  if (!await quotaOk(env)) return json({ error: "quota" }, 429, h);
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_22050_32`, {
    method: "POST", headers: { "xi-api-key": env.ELEVENLABS_API_KEY, "Content-Type": "application/json", "Accept": "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_flash_v2_5", language_code: "ar" })
  });
  if (!r.ok) { const why = (await r.text()).slice(0, 200); console.log(JSON.stringify({ tts_error: r.status, why })); if (r.status === 402) QUOTA = { at: Date.now() - 25 * 60000, ok: false }; return json({ error: "tts " + r.status }, 502, h); }
  const a = await r.arrayBuffer();
  await cache.put(key, new Response(a, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=2592000" } }));
  return new Response(a, { headers: Object.assign({ "Content-Type": "audio/mpeg", "X-Cache": "miss" }, h) });
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const h = cors(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ error: "طريقة غير مدعومة" }, 405, h);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "مصدر غير مسموح" }, 403, h);
    const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const emp = await staff(tok);
    if (!emp) return json({ error: "لازم تكون موظفاً مسجّل دخول في البوابة" }, 401, h);
    if (new URL(req.url).pathname === "/ask") {
      try { const r = await ask(req, env, emp); return json(r.body, r.status, Object.assign({ "Cache-Control": "no-store" }, h)); }
      catch (e) { return json({ error: "خلل في المساعد: " + String((e && e.message) || e).slice(0, 160) }, 502, h); }
    }
    if (new URL(req.url).pathname === "/speak") return speak(req, env, h);
    // المكالمات الصوتية الطويلة أُلغيت بطلب الإدارة: الصوت فقط عبارات قصيرة عبر /speak
    return json({ error: "المكالمة الصوتية موقوفة. استخدم المايك في بطاقة المساعد" }, 410, h);
  }
};
