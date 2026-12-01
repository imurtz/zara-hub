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

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const h = cors(origin);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    if (req.method !== "POST") return json({ error: "طريقة غير مدعومة" }, 405, h);
    if (!ALLOWED_ORIGINS.includes(origin)) return json({ error: "مصدر غير مسموح" }, 403, h);
    if (!env.ELEVENLABS_API_KEY || !env.AGENT_ID) return json({ error: "الوسيط غير مُعدّ: مفتاح ElevenLabs أو معرّف المساعد ناقص" }, 500, h);
    const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const emp = await staff(tok);
    if (!emp) return json({ error: "لازم تكون موظفاً مسجّل دخول في البوابة" }, 401, h);
    const r = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(env.AGENT_ID)}`, { headers: { "xi-api-key": env.ELEVENLABS_API_KEY } });
    if (!r.ok) return json({ error: "ElevenLabs رفض الطلب (" + r.status + ") — تأكد من المفتاح والرصيد" }, 502, h);
    const d = await r.json();
    return json({ signed_url: d.signed_url }, 200, Object.assign({ "Cache-Control": "no-store" }, h));
  }
};
