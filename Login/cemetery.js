/* ===== المقبرة الرقمية — قسم لوحة الموظفين (gzara.org/Login) =====
   خريطة لمقبرة العوامية مبنية على صورة جوية (درون): يحدد الموظف موضع كل قبر بنقرة، ويربطه بسجل
   الوفاة من قسم المناسبات (اللي يتزامن تلقائياً من موقع الجمعية) أو يدخل بياناته يدوياً، ويرفع صورة القبر والشاهد.

   البيانات (Firestore — مشروع awamia-zara):
     cemeteryMeta/map   { image, w, h, v, name, gateLat, gateLng, updatedAt, by }
     graves/{id}        { id, fx, fy, mapV, eventId, name, deathDate, plot, photo, notes, createdAt, updatedAt, by, _m }
   fx/fy موضع القبر كنسبة من عرض وطول الصورة (0..1)، فتبديل الصورة بنفس الإطار يحافظ على المواضع.
   mapV رقم نسخة الصورة اللي انحدد عليها القبر — لو تغيّرت الصورة تظهر هذي القبور كـ«تحتاج مراجعة».

   يعتمد على الجسر window.ZaraCem المعرّف في Login/index.html (db، المستخدم، الصلاحيات، الرفع). */
(function(){
  "use strict";
  var Z = window.ZaraCem;
  var LEAFLET_CSS = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css";
  var LEAFLET_JS = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
  var DUA = "﴿رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ﴾";
  var GIVE_URL = "https://www.awamiach.sa/projects/?utm_source=gzara&utm_medium=cemetery&utm_campaign=deaths";

  var S = {
    started: false, meta: null, metaReady: false, graves: [], gravesReady: false, deaths: null, deathsErr: false,
    mode: "edit",          // edit | visit
    tab: "graves",         // graves | pending
    q: "", dq: "",
    sel: null,             // id القبر المحدد
    draft: null,           // قبر جديد/قيد التعديل { ... }
    placing: null,         // null | { eventId } — وضع تحديد موضع بالنقر
    busy: false, uploading: "",
    map: null, layer: null, markers: {}, tmpMarker: null, imgKey: ""
  };
  var unsubG = null, unsubM = null;

  // ---------- أدوات ----------
  function e(s){ return Z.esc(s); }
  function db(){ return Z.db(); }
  function me(){ var u = Z.user(); return u ? (u.email || u.name || "") : ""; }
  function canEdit(){ return Z.can("cemetery.edit") || Z.can("cemetery.manage"); }
  function canManage(){ return Z.can("cemetery.manage"); }
  function uid(){ return "grv-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function deathName(d){ return ((d.honorific ? d.honorific + " " : "") + (d.deceasedName || d.title || d.name || "")).trim(); }
  function deathDate(d){ return d.deathDateHijri || d.deathDateGregorian || d.gregorianYear || ""; }
  function deathById(id){ return id && S.deaths ? S.deaths.find(function(d){ return d.id === id; }) : null; }
  function gName(g){ var d = deathById(g.eventId); return d ? deathName(d) : (g.name || "بدون اسم"); }
  function gDate(g){ var d = deathById(g.eventId); return (d && deathDate(d)) || g.deathDate || ""; }
  function norm(s){ return String(s || "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ً-ْ]/g, "").toLowerCase(); }
  function stale(g){ return S.meta && S.meta.image && (g.mapV || 0) !== (S.meta.v || 0); }
  function graveOf(eventId){ return S.graves.find(function(g){ return g.eventId === eventId; }); }

  function loadCss(href){ if(document.querySelector('link[href="' + href + '"]')) return; var l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.appendChild(l); }
  function loadJs(src){ return new Promise(function(ok, bad){ if(window.L) return ok(); var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); }

  // ---------- مخطط تجريبي: يظهر لين ترتفع صورة الدرون ----------
  var DEMO = (function(){
    var W = 2400, H = 1600, r = [];
    r.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">');
    r.push('<rect width="100%" height="100%" fill="#E7DDCB"/>');
    r.push('<rect x="40" y="40" width="' + (W - 80) + '" height="' + (H - 80) + '" rx="10" fill="#E2D6C0" stroke="#B9A887" stroke-width="22"/>');
    var blocks = [[110, 110, 1040, 600], [1250, 110, 1040, 600], [110, 890, 1040, 600], [1250, 890, 1040, 600]];
    blocks.forEach(function(b){
      for(var y = b[1]; y + 46 <= b[1] + b[3]; y += 62){
        for(var x = b[0]; x + 24 <= b[0] + b[2]; x += 36){
          if(((x * 7 + y * 3) % 11) === 0) continue;   // فراغات طبيعية
          r.push('<rect x="' + x + '" y="' + y + '" width="24" height="44" rx="4" fill="#CBBB9C"/><rect x="' + (x + 6) + '" y="' + (y + 3) + '" width="12" height="6" rx="2" fill="#A8977A"/>');
        }
      }
    });
    r.push('<path d="M' + (W / 2) + ' 40V' + (H - 40) + 'M40 ' + (H / 2) + 'H' + (W - 40) + '" stroke="#F3ECE0" stroke-width="90"/>');
    r.push('<circle cx="' + (W / 2) + '" cy="' + (H / 2) + '" r="70" fill="#D6C8AE"/>');
    r.push('<rect x="' + (W / 2 - 90) + '" y="' + (H - 62) + '" width="180" height="44" rx="10" fill="#4B7071"/>');
    r.push('<text x="' + (W / 2) + '" y="' + (H - 32) + '" font-family="sans-serif" font-size="26" fill="#fff" text-anchor="middle">GATE</text>');
    r.push('</svg>');
    return { image: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(r.join("")), w: W, h: H, v: 0, demo: true };
  })();
  function mapInfo(){ return S.meta && S.meta.image ? S.meta : DEMO; }

  // ---------- الأنماط ----------
  function css(){
    if(document.getElementById("cemCss")) return;
    var st = document.createElement("style"); st.id = "cemCss";
    st.textContent = [
      "#cemRoot{--cm-teal:#4B7071;--cm-deep:#324C4B;--cm-tan:#B88D66;--cm-tan-soft:#F6EEE5;--cm-line:rgba(20,28,27,.1)}",
      "#cemRoot .cm-head{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;margin-bottom:14px}",
      "#cemRoot .cm-head h2{font-size:22px;margin:0 0 4px}",
      "#cemRoot .cm-head p{margin:0;color:var(--ink-soft,#5d6b68);font-size:13px;line-height:1.8}",
      "#cemRoot .cm-dua{font-size:14px;color:var(--cm-tan);font-weight:600}",
      "#cemRoot .cm-btns{display:flex;gap:8px;flex-wrap:wrap}",
      "#cemRoot .cm-b{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--cm-line);background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-size:13px;cursor:pointer;color:var(--cm-deep);font-weight:600}",
      "#cemRoot .cm-b:hover{border-color:var(--cm-teal)}",
      "#cemRoot .cm-b.pri{background:var(--cm-deep);color:#fff;border-color:var(--cm-deep)}",
      "#cemRoot .cm-b.on{background:var(--cm-teal);color:#fff;border-color:var(--cm-teal)}",
      "#cemRoot .cm-b.del{color:#b3453f}",
      "#cemRoot .cm-b[disabled]{opacity:.5;cursor:default}",
      "#cemRoot .cm-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}",
      "#cemRoot .cm-kpi{background:#fff;border:1px solid var(--cm-line);border-radius:16px;padding:12px 14px}",
      "#cemRoot .cm-kpi b{display:block;font-size:22px;color:var(--cm-deep)}",
      "#cemRoot .cm-kpi span{font-size:12.5px;color:#6b7774}",
      "#cemRoot .cm-kpi.warn b{color:#a5632c}",
      "#cemRoot .cm-note{background:var(--cm-tan-soft);border:1px solid rgba(184,141,102,.3);color:#7a5a3a;border-radius:14px;padding:10px 14px;font-size:13px;line-height:1.8;margin-bottom:12px}",
      "#cemRoot .cm-main{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:12px;align-items:stretch}",
      "#cemRoot .cm-mapw{position:relative;border-radius:20px;overflow:hidden;border:1px solid var(--cm-line);background:#EDE6D9;min-height:560px;height:calc(100vh - 260px)}",
      "#cemRoot .cm-mapw:fullscreen{border-radius:0;height:100vh}",
      "#cemRoot .cm-map{position:absolute;inset:0;background:#EDE6D9}",
      "#cemRoot .cm-tool{position:absolute;top:12px;right:12px;z-index:500;display:flex;gap:6px;flex-wrap:wrap;direction:rtl}",
      "#cemRoot .cm-tool .cm-b{box-shadow:0 4px 14px rgba(0,0,0,.12)}",
      "#cemRoot .cm-banner{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);z-index:500;background:rgba(30,49,48,.92);color:#fff;border-radius:999px;padding:9px 16px;font-size:13px;white-space:nowrap;direction:rtl}",
      "#cemRoot .cm-banner button{background:none;border:0;color:#E6CCAA;font:inherit;font-weight:700;cursor:pointer;margin-inline-start:10px}",
      "#cemRoot .cm-demo{position:absolute;top:12px;left:12px;z-index:500;background:rgba(255,255,255,.92);border-radius:12px;padding:7px 12px;font-size:12px;color:#7a5a3a;direction:rtl;max-width:260px;line-height:1.7}",
      "#cemRoot .cm-map.placing,#cemRoot .cm-map.placing .leaflet-interactive{cursor:crosshair!important}",
      "#cemRoot .cm-side{background:#fff;border:1px solid var(--cm-line);border-radius:20px;display:flex;flex-direction:column;min-height:560px;height:calc(100vh - 260px);overflow:hidden}",
      "#cemRoot .cm-tabs{display:flex;gap:4px;padding:8px;border-bottom:1px solid var(--cm-line)}",
      "#cemRoot .cm-tabs button{flex:1;border:0;background:none;border-radius:12px;padding:8px;font:inherit;font-size:13px;cursor:pointer;color:#5d6b68;font-weight:600}",
      "#cemRoot .cm-tabs button.on{background:#E6EEED;color:var(--cm-deep)}",
      "#cemRoot .cm-search{padding:10px 10px 6px}",
      "#cemRoot .cm-search input,#cemRoot .cm-f input,#cemRoot .cm-f textarea{width:100%;box-sizing:border-box;border:1px solid var(--cm-line);border-radius:12px;padding:9px 12px;font:inherit;font-size:13.5px;background:#fff}",
      "#cemRoot .cm-list{flex:1;overflow:auto;padding:4px 8px 10px}",
      "#cemRoot .cm-it{display:flex;gap:10px;align-items:center;width:100%;text-align:start;border:1px solid transparent;background:none;border-radius:14px;padding:8px;font:inherit;cursor:pointer}",
      "#cemRoot .cm-it:hover{background:#F5F6F5}",
      "#cemRoot .cm-it.on{border-color:var(--cm-teal);background:#F1F6F5}",
      "#cemRoot .cm-th{width:44px;height:44px;border-radius:10px;flex:none;background:#EDE6D9 center/cover no-repeat;display:grid;place-items:center;font-size:18px;color:#a8977a}",
      "#cemRoot .cm-it b{display:block;font-size:13.5px;color:#141C1B}",
      "#cemRoot .cm-it small{display:block;font-size:12px;color:#7F8B88;margin-top:2px}",
      "#cemRoot .cm-it .cm-go{margin-inline-start:auto;font-size:12px;color:var(--cm-teal);font-weight:700;white-space:nowrap}",
      "#cemRoot .cm-flag{display:inline-block;font-size:10.5px;font-weight:700;border-radius:999px;padding:1px 7px;margin-inline-start:4px;vertical-align:1px}",
      "#cemRoot .cm-flag.lk{background:#E6EEED;color:var(--cm-deep)}",
      "#cemRoot .cm-flag.mn{background:var(--cm-tan-soft);color:#8F6A45}",
      "#cemRoot .cm-flag.st{background:#FDECDC;color:#a5632c}",
      "#cemRoot .cm-empty{padding:26px 14px;text-align:center;color:#7F8B88;font-size:13px;line-height:1.9}",
      "#cemRoot .cm-f{flex:1;overflow:auto;padding:14px}",
      "#cemRoot .cm-f h3{font-size:16px;margin:0 0 10px}",
      "#cemRoot .cm-f label{display:block;font-size:12.5px;font-weight:700;color:#47534F;margin:12px 0 5px}",
      "#cemRoot .cm-f .hint{font-size:11.5px;color:#7F8B88;font-weight:400}",
      "#cemRoot .cm-link{border:1px solid var(--cm-teal);background:#F1F6F5;border-radius:12px;padding:9px 12px;display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:13px}",
      "#cemRoot .cm-link button{border:0;background:none;color:#b3453f;font:inherit;font-size:12px;cursor:pointer}",
      "#cemRoot .cm-res{border:1px solid var(--cm-line);border-radius:12px;margin-top:6px;max-height:190px;overflow:auto}",
      "#cemRoot .cm-res button{display:block;width:100%;text-align:start;border:0;border-bottom:1px solid var(--cm-line);background:#fff;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer}",
      "#cemRoot .cm-res button:hover{background:#F5F6F5}",
      "#cemRoot .cm-res small{color:#7F8B88;margin-inline-start:6px}",
      "#cemRoot .cm-ph{border:1.5px dashed rgba(20,28,27,.18);border-radius:14px;min-height:130px;display:grid;place-items:center;text-align:center;color:#7F8B88;font-size:12.5px;cursor:pointer;background:#FAFAF9 center/cover no-repeat;position:relative;overflow:hidden}",
      "#cemRoot .cm-ph.has{border-style:solid;min-height:190px}",
      "#cemRoot .cm-ph.has span{position:absolute;bottom:8px;inset-inline-start:8px;background:rgba(255,255,255,.92);border-radius:999px;padding:4px 10px;color:#324C4B;font-weight:600}",
      "#cemRoot .cm-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;padding-top:12px;border-top:1px solid var(--cm-line)}",
      "#cemRoot .cm-acts .del{margin-inline-start:auto}",
      ".cm-pin{display:block;width:16px;height:16px;border-radius:50%;background:#4B7071;border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.45);transition:transform .15s}",
      ".cm-pin.mn{background:#B88D66}.cm-pin.st{background:#d9822b}",
      ".cm-pin.on{transform:scale(1.55);background:#1E3130;box-shadow:0 0 0 5px rgba(75,112,113,.35),0 1px 5px rgba(0,0,0,.45)}",
      ".cm-pin.tmp{background:#E6CCAA;border-color:#1E3130;animation:cmPulse 1.2s ease-in-out infinite}",
      "@keyframes cmPulse{50%{transform:scale(1.35)}}",
      ".cm-pop{direction:rtl;text-align:right;font-family:'IBM Plex Sans Arabic',system-ui,sans-serif;width:230px}",
      ".cm-pop .im{height:130px;border-radius:10px;background:#EDE6D9 center/cover no-repeat;margin-bottom:8px}",
      ".cm-pop b{display:block;font-size:14.5px;color:#141C1B}",
      ".cm-pop small{display:block;color:#6b7774;font-size:12px;margin-top:3px}",
      ".cm-pop .du{font-size:12px;color:#8F6A45;margin-top:8px;line-height:1.7}",
      ".cm-pop .ln{display:flex;gap:10px;margin-top:8px;font-size:12px;font-weight:700}",
      ".cm-pop .ln a{color:#324C4B}",
      /* معاينة الزائر */
      "#cemRoot .cm-visit{display:grid;grid-template-columns:330px minmax(0,1fr);gap:12px}",
      "#cemRoot .cm-vside{background:linear-gradient(170deg,#2C4443,#1E3130);color:#EEF3F2;border-radius:20px;padding:18px;display:flex;flex-direction:column;min-height:560px;height:calc(100vh - 210px);overflow:hidden}",
      "#cemRoot .cm-vside h3{font-size:19px;margin:0;color:#fff;font-weight:700}",
      "#cemRoot .cm-vside .ay{font-size:14px;line-height:2;color:#F3E6D3;margin:10px 0 4px}",
      "#cemRoot .cm-vside .sub{font-size:12px;color:#A9BBB8}",
      "#cemRoot .cm-vside input{width:100%;box-sizing:border-box;margin:14px 0 10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.08);color:#fff;border-radius:12px;padding:10px 12px;font:inherit;font-size:13.5px}",
      "#cemRoot .cm-vside input::placeholder{color:#A9BBB8}",
      "#cemRoot .cm-vside .lt{font-size:12.5px;font-weight:700;color:#E6CCAA;margin:6px 0 6px}",
      "#cemRoot .cm-vlist{flex:1;overflow:auto;margin:0 -6px;padding:0 6px}",
      "#cemRoot .cm-vi{display:flex;gap:10px;align-items:center;width:100%;text-align:start;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:9px;margin-bottom:7px;font:inherit;color:inherit;cursor:pointer}",
      "#cemRoot .cm-vi:hover{background:rgba(255,255,255,.1)}",
      "#cemRoot .cm-vi[disabled]{cursor:default;opacity:.6}",
      "#cemRoot .cm-vi .cm-th{background-color:rgba(255,255,255,.1);color:#E6CCAA}",
      "#cemRoot .cm-vi b{display:block;font-size:13.5px;color:#fff}",
      "#cemRoot .cm-vi small{display:block;font-size:11.5px;color:#A9BBB8;margin-top:2px}",
      "#cemRoot .cm-visit .cm-mapw{height:calc(100vh - 210px)}",
      "#cemRoot .cm-vtag{position:absolute;top:12px;right:12px;z-index:500;background:#fff;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;color:#324C4B;box-shadow:0 4px 14px rgba(0,0,0,.12);direction:rtl}",
      "#cemRoot .leaflet-container{font-family:inherit;background:#EDE6D9}",
      "@media (max-width:1000px){#cemRoot .cm-main,#cemRoot .cm-visit{grid-template-columns:1fr}#cemRoot .cm-side,#cemRoot .cm-vside{height:auto;max-height:70vh;min-height:0}#cemRoot .cm-mapw,#cemRoot .cm-visit .cm-mapw{height:62vh;min-height:380px}#cemRoot .cm-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  // ---------- التحميل والمزامنة ----------
  function start(){
    if(S.started) return; S.started = true;
    unsubM = db().collection("cemeteryMeta").doc("map").onSnapshot(function(d){
      S.meta = d.exists ? d.data() : null; S.metaReady = true;
      render();
    }, function(err){ console.error("cemetery meta", err); S.metaReady = true; render(); });
    unsubG = db().collection("graves").onSnapshot(function(snap){
      S.graves = snap.docs.map(function(d){ return d.data(); });
      S.gravesReady = true;
      if(S.sel && !S.graves.some(function(g){ return g.id === S.sel; })) S.sel = null;
      render();
    }, function(err){ console.error("graves", err); S.gravesReady = true; Z.toast("تعذّر تحميل القبور"); render(); });
    loadDeaths();
  }
  function loadDeaths(){
    S.deathsErr = false;
    return db().collection("events").where("category", "==", "deaths").get().then(function(snap){
      S.deaths = snap.docs.map(function(d){ var x = d.data(); x.id = x.id || d.id; return x; })
        .filter(function(x){ return x.status !== "rejected"; })
        .sort(function(a, b){ return (b.createdAt || 0) - (a.createdAt || 0); });
      render();
    }).catch(function(err){ console.error("deaths", err); S.deathsErr = true; S.deaths = S.deaths || []; render(); });
  }

  // ---------- الرسم ----------
  function render(){
    var root = document.getElementById("cemRoot"); if(!root) return;
    var keepMap = S.map && root.querySelector(".cm-map") && root.getAttribute("data-mode") === S.mode;
    if(keepMap){ renderSide(); renderTop(); syncMarkers(); return; }
    destroyMap();
    root.setAttribute("data-mode", S.mode);
    root.innerHTML = '<div class="cm-top"></div>' + (S.mode === "visit"
      ? '<div class="cm-visit"><aside class="cm-vside"></aside><div class="cm-mapw"><div class="cm-map" dir="ltr"></div><span class="cm-vtag">👁 معاينة: هكذا يراها الزائر</span></div></div>'
      : '<div class="cm-main"><div class="cm-mapw"><div class="cm-map" dir="ltr"></div><div class="cm-tool"></div><div class="cm-demo" hidden></div><div class="cm-banner" hidden></div></div><aside class="cm-side"></aside></div>');
    renderTop(); renderSide(); buildMap();
  }

  function renderTop(){
    var t = document.querySelector("#cemRoot .cm-top"); if(!t) return;
    var linked = S.graves.filter(function(g){ return g.eventId; }).length;
    var located = {}; S.graves.forEach(function(g){ if(g.eventId) located[g.eventId] = 1; });
    var pending = S.deaths ? S.deaths.filter(function(d){ return !located[d.id]; }).length : "…";
    var noPhoto = S.graves.filter(function(g){ return !g.photo; }).length;
    var nStale = S.graves.filter(stale).length;
    var h = '<div class="cm-head"><div><h2>🕊️ المقبرة الرقمية — مقبرة العوامية</h2>' +
      '<p class="cm-dua">' + DUA + '</p>' +
      '<p>حدّد موضع كل قبر على الصورة الجوية واربطه بسجل الوفاة، عشان يوصل ذوو المتوفى للقبر بسهولة. <b>القسم غير ظاهر للعامة حالياً</b> — في الصفحة الرئيسية يظهر «قريباً» فقط.</p></div>' +
      '<div class="cm-btns">' +
        '<button type="button" class="cm-b' + (S.mode === "edit" ? " on" : "") + '" data-cm="mode" data-v="edit">🗺️ تحرير الخريطة</button>' +
        '<button type="button" class="cm-b' + (S.mode === "visit" ? " on" : "") + '" data-cm="mode" data-v="visit">👁 معاينة الزائر</button>' +
        (canManage() ? '<button type="button" class="cm-b" data-cm="img">🛰️ ' + (S.meta && S.meta.image ? "تبديل صورة الدرون" : "رفع صورة الدرون") + '</button>' : '') +
        (canManage() ? '<button type="button" class="cm-b" data-cm="gate">📍 موقع البوابة</button>' : '') +
      '</div></div>';
    if(S.mode === "edit"){
      h += '<div class="cm-kpis">' +
        '<div class="cm-kpi"><b>' + S.graves.length + '</b><span>قبر محدد على الخريطة</span></div>' +
        '<div class="cm-kpi"><b>' + linked + '</b><span>مربوط بسجل وفاة</span></div>' +
        '<div class="cm-kpi' + (pending ? " warn" : "") + '"><b>' + pending + '</b><span>وفاة بدون موقع قبر</span></div>' +
        '<div class="cm-kpi"><b>' + noPhoto + '</b><span>قبر بدون صورة شاهد</span></div>' +
      '</div>';
      if(nStale) h += '<div class="cm-note">⚠️ ' + nStale + ' قبر انحدد على صورة سابقة للمقبرة — تأكد من مواضعها (لونها برتقالي) وحرّكها إذا لزم، ثم احفظ.</div>';
      if(S.uploading) h += '<div class="cm-note">⏳ ' + e(S.uploading) + '</div>';
    }
    t.innerHTML = h;
  }

  function thumb(url, ico){ return '<span class="cm-th"' + (url ? ' style="background-image:url(' + e(url) + ')"' : '') + '>' + (url ? "" : (ico || "🪦")) + '</span>'; }

  function renderSide(){
    if(S.mode === "visit") return renderVisitSide();
    var side = document.querySelector("#cemRoot .cm-side"); if(!side) return;
    renderMapChrome();
    if(S.draft){ side.innerHTML = formHTML(); bindForm(); return; }
    var h = '<div class="cm-tabs">' +
      '<button type="button" class="' + (S.tab === "graves" ? "on" : "") + '" data-cm="tab" data-v="graves">القبور (' + S.graves.length + ')</button>' +
      '<button type="button" class="' + (S.tab === "pending" ? "on" : "") + '" data-cm="tab" data-v="pending">وفيات بلا موقع</button></div>';
    if(S.tab === "graves"){
      h += '<div class="cm-search"><input type="search" data-cmq="q" value="' + e(S.q) + '" placeholder="ابحث بالاسم أو رمز الموقع…" /></div><div class="cm-list">';
      if(!S.gravesReady) h += '<div class="cm-empty">جارٍ التحميل…</div>';
      else {
        var q = norm(S.q), list = S.graves.filter(function(g){ return !q || norm(gName(g) + " " + (g.plot || "")).indexOf(q) > -1; })
          .sort(function(a, b){ return (b.updatedAt || 0) - (a.updatedAt || 0); });
        if(!list.length) h += '<div class="cm-empty">' + (S.graves.length ? "ما فيه نتائج." : (canEdit() ? "ما انحدد أي قبر للحين.<br>اضغط «＋ تحديد قبر» فوق الخريطة، أو افتح «وفيات بلا موقع» واختر المتوفى." : "ما انحدد أي قبر للحين.")) + '</div>';
        list.slice(0, 300).forEach(function(g){
          var fl = stale(g) ? '<span class="cm-flag st">راجِع الموضع</span>' : g.eventId ? '<span class="cm-flag lk">مربوط</span>' : '<span class="cm-flag mn">يدوي</span>';
          h += '<button type="button" class="cm-it' + (S.sel === g.id ? " on" : "") + '" data-cm="sel" data-id="' + e(g.id) + '">' + thumb(g.photo) + '<span><b>' + e(gName(g)) + fl + '</b><small>' + e([gDate(g), g.plot].filter(Boolean).join(" · ") || "—") + '</small></span></button>';
        });
      }
      h += '</div>';
    } else {
      h += '<div class="cm-search"><input type="search" data-cmq="dq" value="' + e(S.dq) + '" placeholder="ابحث في الوفيات…" /></div><div class="cm-list">';
      if(!S.deaths) h += '<div class="cm-empty">جارٍ تحميل سجلات الوفيات…</div>';
      else {
        if(S.deathsErr) h += '<div class="cm-empty">تعذّر تحميل الوفيات. <button type="button" class="cm-b" data-cm="reloadDeaths">إعادة المحاولة</button></div>';
        var dq = norm(S.dq), loc = {}; S.graves.forEach(function(g){ if(g.eventId) loc[g.eventId] = 1; });
        var dl = S.deaths.filter(function(d){ return !loc[d.id] && (!dq || norm(deathName(d)).indexOf(dq) > -1); });
        if(!dl.length && !S.deathsErr) h += '<div class="cm-empty">' + (S.dq ? "ما فيه نتائج." : "كل الوفيات المسجلة لها موقع قبر ✔") + '</div>';
        dl.slice(0, 300).forEach(function(d){
          h += '<div class="cm-it">' + thumb(d.photo, "🕊️") + '<span><b>' + e(deathName(d)) + '</b><small>' + e(deathDate(d) || "—") + '</small></span>' +
            (canEdit() ? '<button type="button" class="cm-b" style="margin-inline-start:auto;padding:5px 10px;font-size:12px" data-cm="placeFor" data-id="' + e(d.id) + '">حدّد موقعه</button>' : '') + '</div>';
        });
      }
      h += '</div>';
    }
    side.innerHTML = h; bindSearch(side);
  }

  function renderMapChrome(){
    var tool = document.querySelector("#cemRoot .cm-tool"), ban = document.querySelector("#cemRoot .cm-banner"), demo = document.querySelector("#cemRoot .cm-demo");
    if(tool) tool.innerHTML = (canEdit() && !S.draft && !S.placing ? '<button type="button" class="cm-b pri" data-cm="place">＋ تحديد قبر</button>' : '') + '<button type="button" class="cm-b" data-cm="fs" title="ملء الشاشة">⛶</button>';
    if(ban){
      var p = S.placing, pd = p && p.eventId ? deathById(p.eventId) : null;
      ban.hidden = !p;
      if(p) ban.innerHTML = 'انقر على موضع قبر ' + (pd ? "«" + e(deathName(pd)) + "»" : "المتوفى") + ' في الخريطة <button type="button" data-cm="cancelPlace">إلغاء</button>';
    }
    if(demo){
      var isDemo = !(S.meta && S.meta.image);
      demo.hidden = !isDemo;
      if(isDemo) demo.innerHTML = "<b>مخطط تجريبي</b> — للتجربة فقط لين نرفع صورة الدرون الحقيقية للمقبرة.";
    }
  }

  function renderVisitSide(){
    var side = document.querySelector("#cemRoot .cm-vside"); if(!side) return;
    var q = norm(S.dq), h = '<h3>المقبرة الرقمية</h3><p class="ay">' + DUA + '</p><p class="sub">ابحث عن اسم الفقيد، واضغط عليه ليظهر لك موضع قبره على الخريطة.</p>' +
      '<input type="search" data-cmq="dq" value="' + e(S.dq) + '" placeholder="اكتب اسم المتوفى…" />' +
      '<div class="lt">' + (q ? "نتائج البحث" : "آخر المتوفين") + '</div><div class="cm-vlist">';
    var rows = [];
    if(S.deaths){
      S.deaths.forEach(function(d){ if(!q || norm(deathName(d)).indexOf(q) > -1) rows.push({ d: d, g: graveOf(d.id) }); });
      if(q) S.graves.forEach(function(g){ if(!g.eventId && norm(g.name).indexOf(q) > -1) rows.push({ d: null, g: g }); });
    }
    if(!S.deaths) h += '<p class="sub">جارٍ التحميل…</p>';
    else if(!rows.length) h += '<p class="sub">ما لقينا اسم مطابق.</p>';
    rows.slice(0, q ? 60 : 12).forEach(function(r){
      var g = r.g, nm = r.d ? deathName(r.d) : g.name, dt = r.d ? deathDate(r.d) : g.deathDate;
      h += '<button type="button" class="cm-vi" ' + (g ? 'data-cm="fly" data-id="' + e(g.id) + '"' : 'disabled') + '>' + thumb((g && g.photo) || (r.d && r.d.photo), "🕊️") +
        '<span><b>' + e(nm) + '</b><small>' + e(dt || "") + (g ? (g.plot ? " · " + e(g.plot) : "") + " · 📍 على الخريطة" : " · لم يُحدَّد القبر بعد") + '</small></span></button>';
    });
    h += '</div>';
    side.innerHTML = h; bindSearch(side);
  }

  function bindSearch(scope){
    Array.prototype.forEach.call(scope.querySelectorAll("[data-cmq]"), function(inp){
      inp.oninput = function(){
        S[inp.getAttribute("data-cmq")] = inp.value;
        clearTimeout(S._qt); S._qt = setTimeout(function(){
          renderSide();
          var n = document.querySelector('#cemRoot [data-cmq="' + inp.getAttribute("data-cmq") + '"]');
          if(n){ n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
        }, 200);
      };
    });
  }

  // ---------- نموذج القبر ----------
  function formHTML(){
    var g = S.draft, d = deathById(g.eventId), isNew = !S.graves.some(function(x){ return x.id === g.id; });
    var h = '<div class="cm-f"><h3>' + (isNew ? "قبر جديد" : "بيانات القبر") + '</h3>';
    h += '<label>سجل الوفاة <span class="hint">— من قسم المناسبات (يتزامن من موقع الجمعية)</span></label>';
    if(d) h += '<div class="cm-link"><span>🕊️ <b>' + e(deathName(d)) + '</b><br><small>' + e(deathDate(d)) + '</small></span>' + (canEdit() ? '<button type="button" data-cm="unlink">فك الربط</button>' : '') + '</div>';
    else {
      h += '<input type="search" id="cmLinkQ" placeholder="ابحث باسم المتوفى لربطه…" autocomplete="off" /><div class="cm-res" id="cmLinkRes" hidden></div>';
      h += '<label>اسم المتوفى <span class="hint">— إذا ما له سجل (وفيات قديمة مثلاً)</span></label><input id="cmName" value="' + e(g.name || "") + '" placeholder="الاسم الكامل" />';
      h += '<label>تاريخ الوفاة <span class="hint">— اختياري</span></label><input id="cmDate" value="' + e(g.deathDate || "") + '" placeholder="مثال: 12 رجب 1440 هـ" />';
    }
    h += '<label>رمز الموقع <span class="hint">— اختياري: القطعة / الصف / الرقم</span></label><input id="cmPlot" value="' + e(g.plot || "") + '" placeholder="مثال: القطعة ب — الصف 7" />';
    h += '<label>صورة القبر والشاهد</label><div class="cm-ph' + (g.photo ? " has" : "") + '" data-cm="pickPhoto"' + (g.photo ? ' style="background-image:url(' + e(g.photo) + ')"' : '') + '>' + (g.photo ? '<span>تغيير الصورة</span>' : (S.uploading ? "جارٍ الرفع…" : "<span>📷 اضغط لإضافة صورة القبر مع الشاهد<br><small>واضحة ومن قريب، والكتابة على الشاهد مقروءة</small></span>")) + '</div>';
    h += '<label>ملاحظات <span class="hint">— تساعد في الوصول (علامة قريبة، اتجاه…)</span></label><textarea id="cmNotes" rows="3">' + e(g.notes || "") + '</textarea>';
    h += '<p class="hint" style="margin-top:10px;font-size:12px;color:#7F8B88">💡 تقدر تسحب الدبوس على الخريطة لتعديل الموضع بدقة.</p>';
    h += '<div class="cm-acts"><button type="button" class="cm-b pri" data-cm="save"' + (S.busy || S.uploading ? " disabled" : "") + '>' + (S.busy ? "جارٍ الحفظ…" : "حفظ") + '</button><button type="button" class="cm-b" data-cm="cancel">إلغاء</button>' +
      (!isNew && canManage() ? '<button type="button" class="cm-b del" data-cm="del">حذف</button>' : '') + '</div></div>';
    return h;
  }
  function readForm(){
    var g = S.draft; if(!g) return;
    ["Name:name", "Date:deathDate", "Plot:plot", "Notes:notes"].forEach(function(p){ var k = p.split(":"), el = document.getElementById("cm" + k[0]); if(el) g[k[1]] = el.value.trim(); });
  }
  function bindForm(){
    var q = document.getElementById("cmLinkQ"), res = document.getElementById("cmLinkRes");
    if(!q) return;
    q.oninput = function(){
      var v = norm(q.value.trim());
      if(!v || !S.deaths){ res.hidden = true; return; }
      var taken = {}; S.graves.forEach(function(g){ if(g.eventId && g.id !== S.draft.id) taken[g.eventId] = 1; });
      var m = S.deaths.filter(function(d){ return norm(deathName(d)).indexOf(v) > -1; }).slice(0, 25);
      res.hidden = false;
      res.innerHTML = m.length ? m.map(function(d){ return '<button type="button" data-cm="link" data-id="' + e(d.id) + '">' + e(deathName(d)) + '<small>' + e(deathDate(d)) + (taken[d.id] ? " · له قبر محدد" : "") + '</small></button>'; }).join("") : '<div class="cm-empty" style="padding:10px">ما فيه سجل بهذا الاسم — اكتب البيانات يدوياً تحت.</div>';
    };
  }

  // ---------- الخريطة ----------
  function toLL(fx, fy){ var m = mapInfo(); return [m.h * (1 - fy), m.w * fx]; }
  function fromLL(ll){ var m = mapInfo(); return { fx: Math.min(1, Math.max(0, ll.lng / m.w)), fy: Math.min(1, Math.max(0, 1 - ll.lat / m.h)) }; }

  function buildMap(){
    var el = document.querySelector("#cemRoot .cm-map"); if(!el) return;
    loadCss(LEAFLET_CSS);
    loadJs(LEAFLET_JS).then(function(){
      if(!el.isConnected) return;
      var m = mapInfo(), b = [[0, 0], [m.h, m.w]];
      S.map = L.map(el, { crs: L.CRS.Simple, minZoom: -5, maxZoom: 4, zoomSnap: 0.25, zoomDelta: 0.5, attributionControl: false, maxBoundsViscosity: 0.8 });
      S.layer = L.imageOverlay(m.image, b).addTo(S.map);
      S.imgKey = m.image + "|" + m.w + "|" + m.h;
      S.map.fitBounds(b);
      S.map.setMaxBounds(L.latLngBounds(b).pad(0.25));
      S.map.on("click", onMapClick);
      S.markers = {};
      syncMarkers();
      if(S.sel){ var g = S.graves.find(function(x){ return x.id === S.sel; }); if(g) S.map.setView(toLL(g.fx, g.fy), Math.max(S.map.getZoom(), 1)); }
    }).catch(function(){ el.innerHTML = '<div class="cm-empty">تعذّر تحميل مكتبة الخرائط — تأكد من الاتصال وحدّث الصفحة.</div>'; });
  }
  function destroyMap(){ if(S.map){ try{ S.map.remove(); }catch(x){} } S.map = null; S.layer = null; S.markers = {}; S.tmpMarker = null; }

  function pinIcon(cls){ return L.divIcon({ className: "", html: '<span class="cm-pin ' + cls + '"></span>', iconSize: [16, 16], iconAnchor: [8, 8], popupAnchor: [0, -10] }); }

  function syncMarkers(){
    if(!S.map) return;
    var m = mapInfo(), key = m.image + "|" + m.w + "|" + m.h;
    if(key !== S.imgKey){ destroyMap(); render(); return; }
    var seen = {}, visit = S.mode === "visit", editing = S.draft && S.draft.id;
    S.graves.forEach(function(g){
      if(editing === g.id) return;   // القبر قيد التعديل يرسمه tmpMarker
      seen[g.id] = 1;
      var cls = (S.sel === g.id ? "on " : "") + (stale(g) && !visit ? "st" : g.eventId ? "" : "mn");
      var mk = S.markers[g.id];
      if(!mk){
        mk = L.marker(toLL(g.fx, g.fy), { icon: pinIcon(cls), keyboard: false });
        mk.on("click", function(ev){ L.DomEvent.stopPropagation(ev); onPin(g.id); });
        mk.addTo(S.map); S.markers[g.id] = mk; mk._cls = cls;
      } else {
        mk.setLatLng(toLL(g.fx, g.fy));
        if(mk._cls !== cls){ mk.setIcon(pinIcon(cls)); mk._cls = cls; }
      }
      mk.unbindTooltip(); mk.bindTooltip(gName(g), { direction: "top", offset: [0, -8] });
    });
    Object.keys(S.markers).forEach(function(id){ if(!seen[id]){ S.map.removeLayer(S.markers[id]); delete S.markers[id]; } });
    // الدبوس المؤقت (قبر جديد أو قيد التعديل) — قابل للسحب
    if(S.draft && S.mode === "edit"){
      var ll = toLL(S.draft.fx, S.draft.fy);
      if(!S.tmpMarker){
        S.tmpMarker = L.marker(ll, { icon: pinIcon("tmp"), draggable: canEdit(), keyboard: false, zIndexOffset: 1000 }).addTo(S.map);
        S.tmpMarker.on("dragend", function(){ var p = fromLL(S.tmpMarker.getLatLng()); S.draft.fx = p.fx; S.draft.fy = p.fy; });
      } else S.tmpMarker.setLatLng(ll);
    } else if(S.tmpMarker){ S.map.removeLayer(S.tmpMarker); S.tmpMarker = null; }
    var el = document.querySelector("#cemRoot .cm-map"); if(el) el.classList.toggle("placing", !!S.placing);
  }

  function popupHTML(g){
    var d = deathById(g.eventId), gate = S.meta && S.meta.gateLat ? "https://www.google.com/maps/dir/?api=1&destination=" + S.meta.gateLat + "," + S.meta.gateLng : "";
    var fem = (d && d.gender === "أنثى") || /^(الحاجة|المرحومة|الشابة|الطفلة|السيدة)/.test(g.name || "");
    return '<div class="cm-pop">' + (g.photo ? '<div class="im" style="background-image:url(' + e(g.photo) + ')"></div>' : '') + '<b>' + e(gName(g)) + '</b><small>' + e([gDate(g), g.plot].filter(Boolean).join(" · ")) + '</small>' +
      (g.notes ? '<small>' + e(g.notes) + '</small>' : '') +
      '<p class="du">' + (fem ? "اللهم ارحمها واغفر لها" : "اللهم ارحمه واغفر له") + ' — رحم الله من قرأ سورة الفاتحة' + (fem ? " لروحها" : " لروحه") + '.</p>' +
      '<div class="ln">' + (gate ? '<a href="' + gate + '" target="_blank" rel="noopener">🧭 الاتجاهات للمقبرة</a>' : '') + '<a href="' + GIVE_URL + '" target="_blank" rel="noopener">🤲 صدقة جارية</a></div></div>';
  }

  function onPin(id){
    if(S.placing) return;
    var g = S.graves.find(function(x){ return x.id === id; }); if(!g) return;
    if(S.mode === "visit"){ flyTo(g, true); return; }
    if(S.draft) return;
    S.sel = id;
    if(canEdit()){ S.draft = JSON.parse(JSON.stringify(g)); }
    render();
  }
  function flyTo(g, pop){
    if(!S.map) return;
    S.sel = g.id; syncMarkers();
    S.map.flyTo(toLL(g.fx, g.fy), Math.max(S.map.getZoom(), 0), { duration: 0.6 });
    if(pop) setTimeout(function(){ L.popup({ maxWidth: 260, closeButton: true }).setLatLng(toLL(g.fx, g.fy)).setContent(popupHTML(g)).openOn(S.map); }, 450);
  }
  function onMapClick(ev){
    if(!S.placing || S.mode !== "edit") return;
    var p = fromLL(ev.latlng), m = mapInfo();
    S.draft = { id: uid(), fx: p.fx, fy: p.fy, mapV: m.v || 0, eventId: S.placing.eventId || "", name: "", deathDate: "", plot: "", photo: "", notes: "" };
    S.placing = null; S.sel = null;
    render();
  }

  // ---------- الحفظ والرفع ----------
  function save(){
    readForm();
    var g = S.draft; if(!g) return;
    if(!g.eventId && !g.name){ Z.toast("اربط القبر بسجل وفاة أو اكتب اسم المتوفى"); return; }
    var d = deathById(g.eventId), now = Date.now(), isNew = !S.graves.some(function(x){ return x.id === g.id; });
    var rec = {
      id: g.id, fx: +g.fx.toFixed(6), fy: +g.fy.toFixed(6), mapV: (mapInfo().v || 0),
      eventId: g.eventId || "", name: d ? deathName(d) : (g.name || ""), deathDate: d ? deathDate(d) : (g.deathDate || ""),
      plot: g.plot || "", photo: g.photo || "", notes: g.notes || "",
      updatedAt: now, by: me(), _m: now
    };
    if(isNew){ rec.createdAt = now; rec.createdBy = me(); }
    S.busy = true; renderSide();
    db().collection("graves").doc(g.id).set(rec, { merge: true }).then(function(){
      S.busy = false; S.draft = null; S.sel = g.id; Z.toast(isNew ? "انحفظ القبر على الخريطة ✔" : "انحفظت التعديلات ✔"); render();
    }).catch(function(err){ console.error(err); S.busy = false; renderSide(); Z.toast("تعذّر الحفظ — تأكد من صلاحيتك والاتصال"); });
  }
  function del(){
    var g = S.draft; if(!g || !canManage()) return;
    if(!confirm("حذف هذا القبر من الخريطة؟ (سجل الوفاة نفسه ما يتأثر)")) return;
    db().collection("graves").doc(g.id).delete().then(function(){ S.draft = null; S.sel = null; Z.toast("انحذف القبر من الخريطة"); render(); })
      .catch(function(){ Z.toast("تعذّر الحذف"); });
  }

  function pickFile(accept, cb){ var i = document.createElement("input"); i.type = "file"; i.accept = accept; i.onchange = function(){ if(i.files && i.files[0]) cb(i.files[0]); }; i.click(); }
  function imgSize(file){ return new Promise(function(ok, bad){ var u = URL.createObjectURL(file), im = new Image(); im.onload = function(){ ok({ w: im.naturalWidth, h: im.naturalHeight, im: im, u: u }); }; im.onerror = function(){ URL.revokeObjectURL(u); bad(new Error("img")); }; im.src = u; }); }
  // صورة الشاهد: تُصغَّر لـ2400px (كافية جداً للقراءة) عشان تفتح بسرعة على الجوال
  function shrink(file, max){
    return imgSize(file).then(function(s){
      var k = Math.min(1, max / Math.max(s.w, s.h));
      if(k >= 1 && file.size < 3 * 1048576){ URL.revokeObjectURL(s.u); return file; }
      var c = document.createElement("canvas"); c.width = Math.round(s.w * k); c.height = Math.round(s.h * k);
      c.getContext("2d").drawImage(s.im, 0, 0, c.width, c.height); URL.revokeObjectURL(s.u);
      return new Promise(function(ok){ c.toBlob(function(b){ ok(b || file); }, "image/jpeg", 0.86); });
    });
  }
  function uploadGravePhoto(){
    if(S.uploading) return;
    readForm();
    pickFile("image/*", function(f){
      S.uploading = "جارٍ رفع صورة القبر…"; renderSide(); renderTop();
      shrink(f, 2400).then(Z.upload).then(function(url){ if(S.draft) S.draft.photo = url; S.uploading = ""; renderSide(); renderTop(); })
        .catch(function(err){ console.error(err); S.uploading = ""; renderSide(); renderTop(); Z.toast("تعذّر رفع الصورة"); });
    });
  }
  function uploadDrone(){
    if(!canManage() || S.uploading) return;
    var had = S.meta && S.meta.image;
    if(had && S.graves.length && !confirm("تبديل صورة المقبرة؟\nالقبور المحددة تبقى بنفس نسبتها من الصورة، فإذا كانت الصورة الجديدة بنفس الإطار تبقى في مكانها، وإلا راح تظهر بلون برتقالي لمراجعتها.")) return;
    pickFile("image/jpeg,image/png,image/webp", function(f){
      if(f.size > 95 * 1048576){ Z.toast("الصورة أكبر من 95 ميجا — أرسلها لنا ونجهّزها"); return; }
      S.uploading = "جارٍ رفع صورة الدرون (" + (f.size / 1048576).toFixed(1) + " ميجا) — لا تقفل الصفحة…"; renderTop();
      imgSize(f).then(function(s){
        URL.revokeObjectURL(s.u);
        return Z.upload(f).then(function(url){
          var v = ((S.meta && S.meta.v) || 0) + 1, now = Date.now();
          return db().collection("cemeteryMeta").doc("map").set({ image: url, w: s.w, h: s.h, v: v, name: "مقبرة العوامية", updatedAt: now, by: me() }, { merge: true });
        });
      }).then(function(){ S.uploading = ""; Z.toast("انرفعت صورة المقبرة ✔"); render(); })
        .catch(function(err){ console.error(err); S.uploading = ""; renderTop(); Z.toast("تعذّر رفع صورة الدرون"); });
    });
  }
  function setGate(){
    if(!canManage()) return;
    var cur = S.meta && S.meta.gateLat ? S.meta.gateLat + "," + S.meta.gateLng : "";
    var v = prompt("إحداثيات بوابة المقبرة (من خرائط جوجل: اضغط مطولاً على البوابة وانسخ الرقمين)\nمثال: 26.5800, 49.9900", cur);
    if(v == null) return;
    var m = v.replace(/[٠-٩]/g, function(c){ return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).match(/(-?\d+(?:\.\d+)?)\s*[,،\s]\s*(-?\d+(?:\.\d+)?)/);
    if(!m){ Z.toast("الصيغة غير صحيحة"); return; }
    db().collection("cemeteryMeta").doc("map").set({ gateLat: +m[1], gateLng: +m[2], updatedAt: Date.now(), by: me() }, { merge: true })
      .then(function(){ Z.toast("انحفظ موقع البوابة ✔ — يظهر للزائر زر «الاتجاهات»"); }).catch(function(){ Z.toast("تعذّر الحفظ"); });
  }

  // ---------- الأحداث ----------
  document.addEventListener("click", function(ev){
    var b = ev.target.closest && ev.target.closest("#cemRoot [data-cm]"); if(!b) return;
    var a = b.getAttribute("data-cm"), id = b.getAttribute("data-id");
    if(a === "mode"){ S.mode = b.getAttribute("data-v"); S.draft = null; S.placing = null; render(); }
    else if(a === "tab"){ S.tab = b.getAttribute("data-v"); renderSide(); }
    else if(a === "sel"){ var g = S.graves.find(function(x){ return x.id === id; }); if(g){ S.sel = id; if(canEdit()) S.draft = JSON.parse(JSON.stringify(g)); render(); if(S.map) S.map.panTo(toLL(g.fx, g.fy)); } }
    else if(a === "fly"){ var g2 = S.graves.find(function(x){ return x.id === id; }); if(g2) flyTo(g2, true); }
    else if(a === "place"){ S.placing = {}; S.sel = null; renderSide(); syncMarkers(); }
    else if(a === "placeFor"){ S.placing = { eventId: id }; renderSide(); syncMarkers(); }
    else if(a === "cancelPlace"){ S.placing = null; renderSide(); syncMarkers(); }
    else if(a === "link"){ readForm(); S.draft.eventId = id; renderSide(); }
    else if(a === "unlink"){ readForm(); var dd = deathById(S.draft.eventId); if(dd){ S.draft.name = deathName(dd); S.draft.deathDate = deathDate(dd); } S.draft.eventId = ""; renderSide(); }
    else if(a === "pickPhoto"){ if(canEdit()) uploadGravePhoto(); }
    else if(a === "save") save();
    else if(a === "cancel"){ S.draft = null; render(); }
    else if(a === "del") del();
    else if(a === "img") uploadDrone();
    else if(a === "gate") setGate();
    else if(a === "reloadDeaths"){ S.deaths = null; renderSide(); loadDeaths(); }
    else if(a === "fs"){ var w = b.closest(".cm-mapw"); if(document.fullscreenElement) document.exitFullscreen(); else if(w && w.requestFullscreen) w.requestFullscreen(); setTimeout(function(){ if(S.map) S.map.invalidateSize(); }, 250); }
  });
  document.addEventListener("keydown", function(ev){ if(ev.key === "Escape" && S.placing){ S.placing = null; renderSide(); syncMarkers(); } });
  window.addEventListener("resize", function(){ if(S.map) S.map.invalidateSize(); });

  window.ZaraCemApp = {
    open: function(){
      css();
      var root = document.getElementById("cemRoot"); if(!root) return;
      start();
      if(!root.querySelector(".cm-map")) render();
      else setTimeout(function(){ if(S.map) S.map.invalidateSize(); }, 60);
    }
  };
})();
