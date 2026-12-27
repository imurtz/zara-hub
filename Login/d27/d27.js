/* =====================================================================
   محرك تصاميم 2027 — بوابة زارة
   التصاميم المعتمدة تُرسم هنا كما هي (HTML حيّ من ملفات Claude Design)،
   وتُعبّأ من السجل مباشرة، ثم تُصدَّر PNG أو PDF أو ZIP.
   - القالب: ملف في d27/t/<id>.html بصيغة x-dc (متغيرات {{x}}، وsc-if، ودالة renderVals)
   - السجل ← خصائص القالب: دالة map لكل قالب في السجل أدناه
   - الاختيار التلقائي: التصنيف + الجنس + نوع المناسبة + تاريخ المناسبة (من 1 يناير 2027)
   ===================================================================== */
(function(){
  "use strict";
  // يمكن توجيهه لنسخة تجريبية (مثلاً فرع على GitHub) قبل الدمج: window.D27_BASE
  var BASE = window.D27_BASE || "/Login/d27/";
  var START_2027 = "2027-01-01";
  var HOST = function(){ return window.D27Host || {}; };

  // ---------- أدوات عامة ----------
  function esc(s){ return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function trim(v){ return String(v == null ? "" : v).trim(); }
  function enDigits(s){ return String(s == null ? "" : s).replace(/[٠-٩]/g, function(d){ return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }); }
  function toast(m){ var h = HOST(); if(h.toast) h.toast(m); else console.log(m); }
  var HIJRI_MONTHS = ["محرم","صفر","ربيع الأول","ربيع الآخر","جمادى الأولى","جمادى الآخرة","رجب","شعبان","رمضان","شوال","ذو القعدة","ذو الحجة"];
  var GREG_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  // تاريخ اليوم (أو تاريخ معطى) هجري + ميلادي بأرقام إنجليزية: «رجب 1448هـ · ديسمبر 2026»
  function datePill(d){
    d = d || new Date();
    var hm = "", hy = "";
    try {
      var parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { year: "numeric", month: "numeric" }).formatToParts(d);
      parts.forEach(function(p){ if(p.type === "month") hm = HIJRI_MONTHS[parseInt(p.value, 10) - 1] || ""; if(p.type === "year") hy = parseInt(p.value, 10); });
    } catch(e){}
    var g = GREG_MONTHS[d.getMonth()] + " " + d.getFullYear();
    return hm && hy ? hm + " " + hy + "هـ · " + g : g;
  }
  // سطر التاريخ من حقول السجل نفسها (الشهر والسنة الهجرية والميلادية) — وإن نقصت يُحسب من التاريخ الميلادي
  function recordDatePill(rec, cat){
    var ds = cat && cat.dateSource;
    var gIso = ds && ds.field ? trim(rec[ds.field]) : "";
    var mh = ds && ds.monthHijri ? trim(rec[ds.monthHijri]) : trim(rec.graduationMonthHijri);
    var mg = ds && ds.monthGreg ? trim(rec[ds.monthGreg]) : trim(rec.graduationMonthGregorian);
    var hy = enDigits(trim(rec.hijriYear)), gy = enDigits(trim(rec.gregorianYear));
    if(mh && hy && mg && gy) return mh + " " + hy + "هـ · " + mg + " " + gy;
    if(/^\d{4}-\d{2}-\d{2}/.test(gIso)) return datePill(new Date(gIso + "T12:00:00"));
    if(mg && gy) return mg + " " + gy;
    return datePill(new Date());
  }
  function recordIsoDate(rec, cat){
    var ds = cat && cat.dateSource;
    var v = ds && ds.field ? trim(rec[ds.field]) : "";
    if(/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    var gy = parseInt(enDigits(rec.gregorianYear), 10);
    if(gy){
      var mg = trim(ds && ds.monthGreg ? rec[ds.monthGreg] : rec.graduationMonthGregorian);
      var mi = GREG_MONTHS.indexOf(mg);
      return gy + "-" + ("0" + ((mi > -1 ? mi : 0) + 1)).slice(-2) + "-01";
    }
    return "";
  }
  function femaleOf(rec){ return /أنثى|انثى/.test(trim(rec.gender)); }

  // ---------- سجل القوالب ----------
  // kind: post (1080×1350) أو rollup (850×2000، يُصدَّر PDF بمقاسه الحقيقي 85×200 سم)
  // cat: تصنيف السجل في البوابة، أو "quick" للتصميم السريع بدون سجل
  // match(rec): يحدد هل القالب يناسب السجل (يُختار الأنسب تلقائياً)
  // slots: صور السجل ← خانات الصور في القالب (محددة بالنص البديل alt)
  var T = [
    { id: "births-m", file: "Newborn4", label: "قدوم مولود", cat: "births", kind: "post",
      match: function(r){ return !femaleOf(r); },
      slots: { photo: "صورة الأب" },
      map: function(r, c){ return { babyName: trim(r.fullName), baby: "مولود", photo: r.photo ? "صورة الأب" : "صورة افتراضية", dadName: trim(r.fatherName), momPhrase: trim(r.motherPhrase) || "وحرمه كريمة الحاج", momFather: trim(r.motherName), date: recordDatePill(r, c) }; } },
    { id: "births-f", file: "NewbornGirl", label: "قدوم مولودة", cat: "births", kind: "post",
      match: function(r){ return femaleOf(r); },
      slots: { photo: "صورة الأب" },
      map: function(r, c){ return { babyName: trim(r.fullName), baby: "مولودة", photo: r.photo ? "صورة الأب" : "صورة افتراضية", dadName: trim(r.fatherName), momPhrase: trim(r.motherPhrase) || "وحرمه كريمة الحاج", momFather: trim(r.motherName), date: recordDatePill(r, c) }; } },
    { id: "grad-m", file: "GradPortraitV3", label: "تخرج — خريج", cat: "graduates", kind: "post",
      match: function(r){ return !femaleOf(r); },
      slots: { photo: "صورة الخريج", universityLogo: "شعار الجامعة" }, hideEmpty: ["universityLogo"],
      map: function(r, c){ return gradProps(r, c, false); } },
    { id: "grad-f", file: "GradGirl27", label: "تخرج — خريجة", cat: "graduates", kind: "post",
      match: function(r){ return femaleOf(r); },
      slots: { photo: "صورة الخريج", universityLogo: "شعار الجامعة" }, hideEmpty: ["universityLogo"],
      map: function(r, c){ return gradProps(r, c, true); } },
    { id: "qiran", file: "Qiran2027C", label: "عقد قران", cat: "marriages", kind: "post",
      match: function(){ return true; },
      slots: { photo: "صورة العريس" },
      map: function(r, c){ return { husband: trim(r.husbandName), wifePhrase: "على " + (trim(r.wifeGuardianPhrase) || "كريمة"), wifeName: trim(r.wifeGuardian), date: recordDatePill(r, c), photo: r.photo ? "صورة حقيقية" : "بدون صورة" }; } },
    { id: "congrats-m", file: "TahniaDoctor", label: "تهنئة فردية", cat: "congrats", kind: "post",
      match: function(r){ return trim(r.gender) === "ذكر" && !isWedding(r); },
      slots: { photo: "صورة المحتفى به" },
      map: function(r, c){ return congratsProps(r, c); } },
    { id: "congrats-f", file: "TahniaWoman", label: "تهنئة فردية — نسائية", cat: "congrats", kind: "post",
      match: function(r){ return femaleOf(r) && !isWedding(r); },
      slots: { photo: "صورة المحتفى بها" },
      map: function(r, c){ var p = congratsProps(r, c); p.photo = r.photo ? "صورة حقيقية" : "صورة افتراضية"; return p; } },
    { id: "congrats-org", file: "TahniaOrg", label: "تهنئة جهة / مؤسسة", cat: "congrats", kind: "post",
      match: function(r){ return /جهة|مؤسسة/.test(trim(r.gender)); },
      slots: { chair: "صورة الرئيس", vice: "صورة النائب", m1: "صورة العضو 1", m2: "صورة العضو 2", m3: "صورة العضو 3", m4: "صورة العضو 4", m5: "صورة العضو 5", m6: "صورة العضو 6" },
      map: function(r, c){ return { org: trim(r.fullName), occasion: trim(r.suggestedWording) || trim(r.details) || trim(r.occasionType), date: recordDatePill(r, c), month: monthLine(r, c) }; } },
    { id: "congrats-wed", file: "TahniaZawaj", label: "تهنئة زواج", cat: "congrats", kind: "post",
      match: function(r){ return isWedding(r); },
      slots: { photo: "صورة المهنَّأ" },
      map: function(r, c){ return { title: trim(r.title), name: trim(r.fullName), role: "", son: "", date: recordDatePill(r, c) }; } },
    // ----- التصميم السريع (بدون سجل) -----
    { id: "q-taziya", file: "Taziya27", label: "تعزية ومواساة", cat: "quick", kind: "post" },
    { id: "q-taziya-multi", file: "TaziyaMulti27", label: "تعزية — أكثر من مُعزّى", cat: "quick", kind: "post" },
    { id: "q-naai", file: "Naai27", label: "نعي فقيد من الجمعية", cat: "quick", kind: "post", slots: { photo: "صورة الفقيد" } },
    { id: "q-shukr", file: "Shukr27", label: "شكر وعرفان", cat: "quick", kind: "post" },
    { id: "q-taziya-roll", file: "TaziyaRoll", label: "رول أب تعزية", cat: "quick", kind: "rollup" },
    { id: "q-taziya-multi-roll", file: "TaziyaMultiRoll", label: "رول أب تعزية — أكثر من مُعزّى", cat: "quick", kind: "rollup" },
    { id: "q-naai-roll", file: "NaaiRoll", label: "رول أب نعي", cat: "quick", kind: "rollup", slots: { photo: "صورة الفقيد" } }
  ];
  function isWedding(r){ return /زواج|زفاف/.test(trim(r.occasionType)); }
  function monthLine(r, c){ var p = recordDatePill(r, c).split("·"); return trim(p[p.length - 1]); }
  function gradProps(r, c, girl){
    var honor = trim(r.honor);
    return { gender: girl ? "خريجة" : "خريج", photo: r.photo ? "صورة حقيقية" : "بدون صورة", gradName: trim(r.fullName),
      degree: trim(r.degree).replace(/^ال/, "") || "بكالوريوس", major: trim(r.specialization), uni: trim(r.university),
      honors: honor === "بدون" ? "" : honor, year: enDigits(trim(r.gregorianYear)) || "2027", date: recordDatePill(r, c) };
  }
  function congratsProps(r, c){
    return { title: trim(r.title), name: trim(r.fullName), occasion: trim(r.occasionType),
      body: trim(r.suggestedWording) || trim(r.details), month: monthLine(r, c), date: recordDatePill(r, c), photo: r.photo ? "صورة حقيقية" : "بدون صورة" };
  }
  function byId(id){ return T.find(function(t){ return t.id === id; }); }
  function templatesFor(cat){ return T.filter(function(t){ return t.cat === cat; }); }
  function supports(cat){ return T.some(function(t){ return t.cat === cat; }); }
  function pick(rec){ var l = templatesFor(rec.category); return l.find(function(t){ return !t.match || t.match(rec); }) || l[0] || null; }
  // تصميم 2027 هو الافتراضي لكل سجل تاريخ مناسبته 1 يناير 2027 أو بعده
  function prefers(rec, cat){
    if(!rec || !supports(rec.category)) return false;
    var iso = recordIsoDate(rec, cat);
    return !!iso && iso >= START_2027;
  }

  // ---------- تحميل القالب وتحليله ----------
  var _cache = {}, _fontsCss = null;
  function loadTpl(t){
    if(_cache[t.file]) return Promise.resolve(_cache[t.file]);
    return fetch(BASE + "t/" + t.file + ".html", { cache: "no-cache" }).then(function(r){ if(!r.ok) throw new Error("tpl " + r.status); return r.text(); }).then(function(src){
      var helmet = (src.match(/<helmet>([\s\S]*?)<\/helmet>/) || [,""])[1];
      var styles = (helmet.match(/<style>([\s\S]*?)<\/style>/g) || []).map(function(s){ return s.replace(/<\/?style>/g, ""); }).join("\n");
      var xdc = src.slice(src.indexOf("<x-dc>") + 6, src.indexOf("</x-dc>")).replace(/<helmet>[\s\S]*?<\/helmet>/, "");
      var pm = src.match(/data-props=(['"])([\s\S]*?)\1/);
      var pj = pm ? pm[2] : "{}";
      if(pm && pm[1] === '"') pj = pj.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
      var props = JSON.parse(pj);
      var code = (src.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/) || [,""])[1];
      var Comp = new Function("DCLogic", code + "\n;return Component;")(function DCLogic(p){ this.props = p || {}; });
      var size = props.$preview || { width: 1080, height: 1350 };
      if(BASE !== "/Login/d27/"){ styles = styles.split("/Login/d27/").join(BASE); xdc = xdc.split("/Login/d27/").join(BASE); }
      var o = { styles: styles, body: xdc, props: props, Comp: Comp, W: size.width, H: size.height };
      _cache[t.file] = o;
      return o;
    });
  }
  function defaultsOf(tp){ var d = {}; Object.keys(tp.props).forEach(function(k){ if(k !== "$preview" && tp.props[k].default != null) d[k] = tp.props[k].default; }); return d; }
  function computeVals(tp, props){
    var C = tp.Comp, inst = new C(props); C.prototype.constructor = C;
    if(!inst.props) inst.props = props;
    return inst.renderVals();
  }
  function fill(body, vals){
    var re = /<sc-if value="\{\{(\w+)\}\}"[^>]*>((?:(?!<sc-if)[\s\S])*?)<\/sc-if>/;
    var guard = 0;
    while(re.test(body) && guard++ < 500) body = body.replace(re, function(_, k, inner){ return vals[k] ? inner : ""; });
    return body.replace(/\{\{(\w+)\}\}/g, function(_, k){ return vals[k] == null ? "" : esc(vals[k]); });
  }

  // ---------- الكشيدة التلقائية للفقرات المتغيرة ----------
  // عنصر عليه data-justify="عرض": يُقسَّم نصه أسطراً على هذا العرض، وكل سطر (عدا الأخير القصير) يُمدَّد بالكشيدة
  var DUAL = "بتثجحخسشصضطظعغفقكلمنهيئ";
  function kashidaFit(ctx, line, width){
    var w = ctx.measureText(line).width;
    if(w >= width - 2) return line;
    var words = line.split(" "), slots = [];
    words.forEach(function(wd, wi){
      if(wd.replace(/[ًٌٍَُِّْـ]/g, "").length < 4 || /الله/.test(wd)) return;
      for(var i = 0; i < wd.length - 1; i++){
        var a = wd[i], b = wd[i + 1];
        if(DUAL.indexOf(a) > -1 && /[آ-ي]/.test(b) && b !== "ء" && !(a === "ل" && "اأإآ".indexOf(b) > -1) && i > 0) slots.push({ w: wi, i: i });
      }
    });
    if(!slots.length) return line;
    var counts = slots.map(function(){ return 0; }), k = 0, guard = 0, best = line;
    while(guard++ < 400){
      counts[k % slots.length]++; k++;
      var ws = words.slice(), add = {};
      slots.forEach(function(s, si){ if(counts[si]){ (add[s.w] = add[s.w] || []).push({ i: s.i, n: counts[si] }); } });
      Object.keys(add).forEach(function(wi){
        var wd = ws[wi], ins = add[wi].sort(function(a, b){ return b.i - a.i; });
        ins.forEach(function(x){ wd = wd.slice(0, x.i + 1) + new Array(x.n + 1).join("ـ") + wd.slice(x.i + 1); });
        ws[wi] = wd;
      });
      var cand = ws.join(" ");
      if(ctx.measureText(cand).width > width) break;
      best = cand;
    }
    return best;
  }
  function applyJustify(doc){
    var els = doc.querySelectorAll("[data-justify]");
    if(!els.length) return;
    var cv = doc.createElement("canvas"), ctx = cv.getContext("2d");
    Array.prototype.forEach.call(els, function(el){
      var width = parseFloat(el.getAttribute("data-justify")) || el.clientWidth;
      var maxLines = parseInt(el.getAttribute("data-lines") || "0", 10);
      var text = trim(el.getAttribute("data-text") || el.textContent).replace(/ـ/g, "").replace(/\s+/g, " ");
      el.setAttribute("data-text", text);
      var cs = doc.defaultView.getComputedStyle(el);
      var size = parseFloat(cs.fontSize), minSize = parseFloat(el.getAttribute("data-min") || size * 0.75);
      var lines = [];
      for(var guard = 0; guard < 30; guard++){
        ctx.font = cs.fontWeight + " " + size + "px " + cs.fontFamily;
        lines = []; var cur = "";
        text.split(" ").forEach(function(wd){
          var t = cur ? cur + " " + wd : wd;
          if(!cur || ctx.measureText(t).width <= width) cur = t; else { lines.push(cur); cur = wd; }
        });
        if(cur) lines.push(cur);
        if(!maxLines || lines.length <= maxLines || size <= minSize) break;
        size -= 1;
      }
      el.style.fontSize = size + "px";
      ctx.font = cs.fontWeight + " " + size + "px " + cs.fontFamily;
      el.innerHTML = lines.map(function(l, i){
        var last = i === lines.length - 1, lw = ctx.measureText(l).width;
        var fit = (!last || lw >= width * 0.8) ? kashidaFit(ctx, l, width) : l;
        var just = !last || lw >= width * 0.8;
        return '<div style="white-space:nowrap;width:' + width + 'px;' + (just ? "text-align:justify;text-align-last:justify;" : "") + '">' + esc(fit) + "</div>";
      }).join("");
    });
  }

  // ---------- بناء مستند التصميم ----------
  function fontsCss(){
    if(_fontsCss) return Promise.resolve(_fontsCss);
    return fetch(BASE + "fonts.css").then(function(r){ return r.text(); }).then(function(c){ _fontsCss = c.replace(/url\(f\//g, "url(" + BASE + "f/"); return _fontsCss; });
  }
  function docHtml(tp, bodyHtml, css){
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>' + css + "\nhtml,body{margin:0;padding:0;background:#fff}\n" + tp.styles + "</style></head><body>" + bodyHtml + "</body></html>";
  }
  // state: { t, tp, props, images:{slotKey:url}, pan:{slotKey:{z,x,y}} }
  function buildBody(st){
    var p = Object.assign({}, defaultsOf(st.tp), st.props || {});
    var vals = computeVals(st.tp, p);
    return fill(st.tp.body, vals);
  }
  function applySlots(doc, st){
    var slots = st.t.slots || {};
    Object.keys(slots).forEach(function(k){
      var url = st.images && st.images[k];
      var imgs = doc.querySelectorAll('img[alt="' + slots[k] + '"]');
      Array.prototype.forEach.call(imgs, function(img){
        if(url) img.src = url;
        else if((st.t.hideEmpty || []).indexOf(k) > -1 && img.parentElement) img.parentElement.style.display = "none";
        var pan = st.pan && st.pan[k];
        if(pan){
          img.style.objectPosition = (50 + (pan.x || 0)) + "% " + (50 + (pan.y || 0)) + "%";
          if(pan.z && pan.z !== 1){ img.style.transform = "scale(" + pan.z + ")"; img.style.transformOrigin = (50 + (pan.x || 0)) + "% " + (50 + (pan.y || 0)) + "%"; }
        }
      });
    });
  }
  function waitDoc(doc){
    var imgs = Array.prototype.slice.call(doc.images);
    var ps = imgs.map(function(i){ return i.complete ? Promise.resolve() : new Promise(function(r){ i.onload = i.onerror = r; }); });
    var f = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    return Promise.all(ps.concat([f])).then(function(){ return new Promise(function(r){ setTimeout(r, 60); }); });
  }
  // يرسم الحالة داخل iframe (للمعاينة والتصدير)
  function renderInto(iframe, st){
    return fontsCss().then(function(css){
      return new Promise(function(res){
        iframe.onload = function(){
          var doc = iframe.contentDocument;
          applySlots(doc, st);
          waitDoc(doc).then(function(){ applyJustify(doc); return waitDoc(doc); }).then(function(){ res(doc); });
        };
        iframe.srcdoc = docHtml(st.tp, buildBody(st), css);
      });
    });
  }
  // تنبيهات: نص يخرج عن حدود التصميم، صورة ناقصة
  function warningsOf(doc, st){
    var w = [], W = st.tp.W, H = st.tp.H;
    Array.prototype.forEach.call(doc.body.querySelectorAll("div,span"), function(el){
      if(el.children.length || !trim(el.textContent)) return;
      var r = el.getBoundingClientRect();
      if(r.width && (r.left < -2 || r.right > W + 2)) w.push("نص يخرج عن حدود التصميم: «" + trim(el.textContent).slice(0, 30) + "»");
      else if(el.scrollWidth > el.clientWidth + 4 && doc.defaultView.getComputedStyle(el).overflow === "hidden") w.push("نص أطول من مكانه: «" + trim(el.textContent).slice(0, 30) + "»");
    });
    var slots = st.t.slots || {};
    if(slots.photo && st.wantsPhoto && !(st.images && st.images.photo)) w.push("ما فيه صورة مرفوعة — استُخدمت الصورة الافتراضية");
    if(slots.universityLogo && !(st.images && st.images.universityLogo)) w.push("ما فيه شعار جامعة لهذا السجل — أُخفي مكانه، وتقدر ترفعه من «شعار الجامعة»");
    if(st.t.id === "congrats-org" && !trim(st.props.chair) && !trim(st.props.m1)) w.push("اكتب أسماء أعضاء المجلس وارفع صورهم من القائمة");
    if(st.t.id === "congrats-wed" && !trim(st.props.son)) w.push("اكتب اسم الابن");
    if(/^congrats-(m|f)$/.test(st.t.id) && !trim(st.props.body)) w.push("نص التهنئة فاضي — اكتبه في «نص التهنئة»");
    return w.filter(function(x, i, a){ return a.indexOf(x) === i; }).slice(0, 8);
  }

  // ---------- التصدير ----------
  function toDataUrl(url){
    if(!url || /^data:/.test(url)) return Promise.resolve(url);
    return fetch(url, { mode: "cors", cache: "force-cache" }).then(function(r){ if(!r.ok) throw new Error("img"); return r.blob(); }).then(function(b){
      return new Promise(function(res){ var fr = new FileReader(); fr.onload = function(){ res(fr.result); }; fr.readAsDataURL(b); });
    }).catch(function(){ return url; });
  }
  function inlineCssUrls(css){
    var urls = {}, re = /url\(["']?([^"')]+)["']?\)/g, m;
    while((m = re.exec(css))) if(!/^data:/.test(m[1])) urls[m[1]] = 1;
    var list = Object.keys(urls);
    return Promise.all(list.map(toDataUrl)).then(function(datas){
      list.forEach(function(u, i){ css = css.split(u).join(datas[i]); });
      return css;
    });
  }
  // تُدمج الخطوط المستعملة فعلاً فقط
  function usedFontsCss(doc){
    var fams = {};
    Array.prototype.forEach.call(doc.body.querySelectorAll("*"), function(el){
      doc.defaultView.getComputedStyle(el).fontFamily.split(",").forEach(function(f){ fams[trim(f).replace(/["']/g, "")] = 1; });
    });
    return _fontsCss.split("\n").filter(function(l){ var m = l.match(/font-family:'([^']+)'/); return m && fams[m[1]]; }).join("\n");
  }
  function snapshotSvg(doc, st){
    var body = doc.body.cloneNode(true);
    var imgs = Array.prototype.slice.call(body.querySelectorAll("img"));
    var styled = Array.prototype.slice.call(body.querySelectorAll("[style*='url(']"));
    return Promise.all(imgs.map(function(i){ return toDataUrl(i.getAttribute("src")).then(function(d){ i.setAttribute("src", d); }); }).concat(
      styled.map(function(el){ return inlineCssUrls(el.getAttribute("style")).then(function(s){ el.setAttribute("style", s); }); }),
      [inlineCssUrls(usedFontsCss(doc) + "\n" + st.tp.styles)]
    )).then(function(rs){
      var css = rs[rs.length - 1];
      var xml = new XMLSerializer().serializeToString(body).replace(/^<body/, "<div").replace(/<\/body>$/, "</div>");
      var W = st.tp.W, H = st.tp.H;
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><foreignObject x="0" y="0" width="100%" height="100%">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" dir="rtl" style="width:' + W + "px;height:" + H + 'px;margin:0;background:#fff"><style>' + css.replace(/</g, "\\3c ") + "</style>" + xml + "</div></foreignObject></svg>";
    });
  }
  function svgToCanvas(svg, W, H, scale){
    return new Promise(function(res, rej){
      var img = new Image();
      img.onload = function(){
        var cv = document.createElement("canvas"); cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
        var ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        // سفاري يحتاج رسمة أولى حتى يجهّز الصور داخل SVG، ثم رسمة ثانية صحيحة
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        setTimeout(function(){ ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height); res(cv); }, 250);
      };
      img.onerror = function(){ rej(new Error("svg")); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  function exportPng(st, doc, scale){
    return snapshotSvg(doc, st).then(function(svg){ return svgToCanvas(svg, st.tp.W, st.tp.H, scale || 2); }).then(function(cv){
      return new Promise(function(res){ cv.toBlob(function(b){ res(b); }, "image/png"); });
    });
  }
  // PDF للرول أب: نافذة طباعة بمقاس 85×200 سم (النص يبقى نصاً حاداً، لا صورة)
  function printPdf(st, doc){
    var w = window.open("", "_blank");
    if(!w){ toast("المتصفح منع فتح نافذة الطباعة — اسمح بالنوافذ المنبثقة"); return; }
    var mmW = st.t.kind === "rollup" ? 850 : 216, mmH = st.t.kind === "rollup" ? 2000 : 270;
    var zoom = (mmW * 96 / 25.4) / st.tp.W;
    var html = doc.documentElement.outerHTML.replace("</head>", "<style>@page{size:" + mmW + "mm " + mmH + "mm;margin:0}html,body{width:" + st.tp.W + "px;height:" + st.tp.H + "px;overflow:hidden}body{zoom:" + zoom + "}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head>");
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(function(){ w.focus(); w.print(); }, 1200);
  }
  function download(blob, name){
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  // ZIP بلا ضغط (الصور PNG مضغوطة أصلاً)
  var _crc = null;
  function crc32(u8){
    if(!_crc){ _crc = []; for(var n = 0; n < 256; n++){ var c = n; for(var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; _crc[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF; for(var i = 0; i < u8.length; i++) crc = _crc[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files){
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    files.forEach(function(f){
      var name = enc.encode(f.name), data = f.data, crc = crc32(data);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    });
    var csize = central.reduce(function(a, b){ return a + b.length; }, 0);
    var e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(central, [new Uint8Array(e.buffer)]), { type: "application/zip" });
  }
  function safeName(s){ return trim(s).replace(/[\\/:*?"<>|#&']/g, "").replace(/\s+/g, " ").slice(0, 60) || "تصميم"; }

  // ---------- الحالة من السجل ----------
  function stateForRecord(rec, t){
    var h = HOST(), cat = (h.categories || []).find(function(c){ return c.key === rec.category; });
    return loadTpl(t).then(function(tp){
      var saved = (rec.d27 && rec.d27[t.id]) || {};
      var props = Object.assign({}, t.map ? t.map(rec, cat) : {}, saved.props || {});
      var images = {};
      var slots = t.slots || {};
      if(slots.photo && rec.photo) images.photo = rec.photo;
      if(slots.universityLogo){ var lg = h.imageValue ? h.imageValue("universityLogo", rec) : rec.universityLogo; if(lg) images.universityLogo = lg; }
      Object.keys(saved.images || {}).forEach(function(k){ images[k] = saved.images[k]; });
      return { t: t, tp: tp, props: props, images: images, pan: Object.assign({}, saved.pan || {}), rec: rec, wantsPhoto: !!rec.photo || slots.photo && !femaleOf(rec) };
    });
  }
  function stateQuick(t, keep){
    return loadTpl(t).then(function(tp){
      var props = Object.assign(defaultsOf(tp), keep || {});
      if("date" in tp.props) props.date = datePill(new Date());
      // بدون صورة مرفوعة: الصورة الرمزية حسب الجنس، وتتحول للحقيقية أول ما ترفع صورة
      if(tp.props.photo && (tp.props.photo.options || []).indexOf("صورة رمزية") > -1) props.photo = "صورة رمزية";
      return { t: t, tp: tp, props: props, images: {}, pan: {}, rec: null };
    });
  }
  function fileNameFor(st){
    var r = st.rec, nm = r ? (r.fullName || r.husbandName || r.deceasedName) : (st.props.dName || st.props.name || st.props.rName || st.props.r1Name);
    return safeName(st.t.label + " - " + (nm || ""));
  }

  // ---------- الواجهة ----------
  var CSS = ".d27-ov{position:fixed;inset:0;z-index:9000;background:rgba(20,30,28,.55);display:flex;align-items:center;justify-content:center;direction:rtl;font-family:inherit}" +
    ".d27-box{background:#fff;border-radius:18px;width:min(1180px,96vw);height:min(860px,94vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.25)}" +
    ".d27-head{display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid #e8ecea}.d27-head h3{margin:0;font-size:17px;color:#1C3633}.d27-head p{margin:0;font-size:13px;color:#7a8684}.d27-x{margin-inline-start:auto;border:0;background:#f1f4f3;border-radius:10px;width:34px;height:34px;font-size:18px;cursor:pointer}" +
    ".d27-main{flex:1;display:flex;min-height:0}.d27-side{width:360px;max-width:44%;overflow:auto;padding:14px 16px;border-inline-end:1px solid #e8ecea;background:#fafbfb}" +
    ".d27-stage{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px;min-width:0;background:#eef1f0}.d27-frame{flex:none;background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.12);overflow:hidden;position:relative}.d27-frame iframe{border:0;transform-origin:0 0;position:absolute;left:0;top:0;pointer-events:none}" +
    ".d27-sec{font-size:12px;color:#517671;font-weight:700;margin:14px 0 6px}.d27-f{display:block;margin-bottom:9px}.d27-f span{display:block;font-size:12px;color:#5a6664;margin-bottom:3px}.d27-f input,.d27-f select,.d27-f textarea{width:100%;box-sizing:border-box;border:1px solid #d5dcda;border-radius:9px;padding:7px 9px;font:inherit;font-size:14px;background:#fff}.d27-f textarea{min-height:74px;resize:vertical}" +
    ".d27-row{display:flex;gap:8px;flex-wrap:wrap}.d27-btn{border:0;border-radius:10px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer;background:#517671;color:#fff;display:inline-flex;align-items:center;gap:6px}.d27-btn.sec{background:#eef2f1;color:#1C3633}.d27-btn:disabled{opacity:.55;cursor:wait}" +
    ".d27-foot{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px;border-top:1px solid #e8ecea;align-items:center}.d27-grow{flex:1}.d27-warn{background:#fff7e6;border:1px solid #f3d9a4;color:#7a5a12;border-radius:10px;padding:8px 10px;font-size:12.5px;margin:8px 0;line-height:1.6}" +
    ".d27-ok{background:#ecf6f1;border:1px solid #bfe0cf;color:#24553d;border-radius:10px;padding:8px 10px;font-size:12.5px;margin:8px 0}.d27-range{width:100%}.d27-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.d27-card{border:1px solid #dfe5e3;border-radius:12px;padding:12px;cursor:pointer;background:#fff;text-align:center;font-size:14px}.d27-card:hover{border-color:#517671}" +
    ".d27-hint{font-size:12px;color:#7a8684;line-height:1.6}@media(max-width:760px){.d27-main{flex-direction:column-reverse}.d27-side{width:auto;max-width:none;border:0;border-top:1px solid #e8ecea;max-height:46%}.d27-box{width:100vw;height:100vh;border-radius:0}}";
  function ensureCss(){ if(document.getElementById("d27css")) return; var s = document.createElement("style"); s.id = "d27css"; s.textContent = CSS; document.head.appendChild(s); }
  var UI = null;
  function close(){ if(UI && UI.ov) UI.ov.remove(); UI = null; }
  function shell(title, sub){
    ensureCss(); close();
    var ov = document.createElement("div"); ov.className = "d27-ov";
    ov.innerHTML = '<div class="d27-box"><div class="d27-head"><div><h3>' + esc(title) + "</h3>" + (sub ? "<p>" + esc(sub) + "</p>" : "") + '</div><button type="button" class="d27-x" title="إغلاق">×</button></div><div class="d27-main"><div class="d27-side"></div><div class="d27-stage"><div class="d27-frame"><iframe title="معاينة"></iframe></div><div class="d27-hint" style="margin-top:8px"></div></div></div><div class="d27-foot"></div></div>';
    document.body.appendChild(ov);
    ov.querySelector(".d27-x").onclick = close;
    ov.addEventListener("click", function(e){ if(e.target === ov) close(); });
    UI = { ov: ov, side: ov.querySelector(".d27-side"), stage: ov.querySelector(".d27-stage"), frame: ov.querySelector(".d27-frame"), iframe: ov.querySelector("iframe"), foot: ov.querySelector(".d27-foot"), hint: ov.querySelector(".d27-stage .d27-hint") };
    return UI;
  }
  function fitFrame(st){
    var sw = UI.stage.clientWidth - 28, sh = UI.stage.clientHeight - 92;
    var s = Math.min(sw / st.tp.W, sh / st.tp.H, 1);
    UI.frame.style.width = Math.round(st.tp.W * s) + "px"; UI.frame.style.height = Math.round(st.tp.H * s) + "px";
    UI.iframe.style.width = st.tp.W + "px"; UI.iframe.style.height = st.tp.H + "px"; UI.iframe.style.transform = "scale(" + s + ")";
  }
  // نموذج الحقول من خصائص القالب نفسه (الألوان مخفية تحت «متقدم»)
  function formHtml(st){
    var P = st.tp.props, h = "", lastSec = null, adv = "";
    Object.keys(P).forEach(function(k){
      if(k === "$preview") return;
      var d = P[k], v = st.props[k] != null ? st.props[k] : (d.default != null ? d.default : "");
      var lab = d.label || LABELS[k] || k;
      var ctl;
      if(d.editor === "enum") ctl = '<select data-k="' + k + '">' + d.options.map(function(o){ return "<option" + (o === v ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
      else if(d.editor === "color") ctl = '<input type="color" data-k="' + k + '" value="' + esc(v) + '">';
      else if(LONG[k]) ctl = '<textarea data-k="' + k + '">' + esc(v) + "</textarea>";
      else ctl = '<input type="text" data-k="' + k + '" value="' + esc(v) + '">';
      var row = '<label class="d27-f"><span>' + esc(lab) + "</span>" + ctl + "</label>";
      if(d.editor === "color"){ adv += row; return; }
      if(d.section && d.section !== lastSec){ h += '<div class="d27-sec">' + esc(d.section) + "</div>"; lastSec = d.section; }
      h += row;
    });
    var slots = st.t.slots || {};
    Object.keys(slots).forEach(function(k){
      var pan = st.pan[k] || { z: 1, x: 0, y: 0 };
      h += '<div class="d27-sec">' + esc(slots[k]) + '</div><div class="d27-row"><label class="d27-btn sec" style="cursor:pointer">رفع صورة<input type="file" accept="image/*" data-up="' + k + '" hidden></label>' +
        (st.images[k] ? '<button type="button" class="d27-btn sec" data-clear="' + k + '">إزالة</button>' : "") + "</div>" +
        '<label class="d27-f"><span>تكبير</span><input class="d27-range" type="range" min="1" max="2.5" step="0.02" data-pan="' + k + '" data-p="z" value="' + (pan.z || 1) + '"></label>' +
        '<label class="d27-f"><span>يمين / يسار</span><input class="d27-range" type="range" min="-50" max="50" step="1" data-pan="' + k + '" data-p="x" value="' + (pan.x || 0) + '"></label>' +
        '<label class="d27-f"><span>فوق / تحت</span><input class="d27-range" type="range" min="-50" max="50" step="1" data-pan="' + k + '" data-p="y" value="' + (pan.y || 0) + '"></label>';
    });
    if(adv) h += '<details style="margin-top:12px"><summary class="d27-sec" style="cursor:pointer">الألوان (متقدم)</summary>' + adv + "</details>";
    return h;
  }
  var LABELS = { date: "التاريخ (هجري · ميلادي)", momPhrase: "صيغة ذكر الأم", body: "نص التهنئة", occasion: "المناسبة", month: "الشهر أعلى التصميم", husband: "اسم الزوج", wifePhrase: "الصيغة قبل اسم الزوجة", wifeName: "اسم ولي الزوجة", org: "اسم الجهة", son: "اسم الابن", role: "الصفة", title: "اللقب", name: "الاسم",
    gender: "الجنس", photo: "الصورة", gradName: "اسم الخريج", degree: "الدرجة", major: "التخصص", uni: "الجامعة", honors: "مرتبة الشرف", year: "سنة الدفعة",
    babyName: "اسم المولود", baby: "مولود / مولودة", dadTitle: "لقب الأب", dadName: "اسم الأب", momFather: "اسم الأم أو وليّها",
    rHon: "لقب المُعزّى", rName: "اسم المُعزّى", rRole: "صفة المُعزّى", relation: "صلة القرابة بالفقيد", dGender: "جنس الفقيد", dHon: "مسمى الفقيد", dName: "اسم الفقيد",
    hon: "المسمى", family: "العائلة", r1Hon: "اللقب", r1Name: "الاسم", r1Rel: "صلته بالفقيد", r2Hon: "اللقب", r2Name: "الاسم", r2Rel: "صلته بالفقيد", r3Hon: "اللقب", r3Name: "الاسم", r3Rel: "صلته بالفقيد" };
  var LONG = { body: 1, occasion: 1 };
  var _rt = null, _busy = 0;
  function rerender(st){
    clearTimeout(_rt);
    _rt = setTimeout(function(){
      var my = ++_busy;
      renderInto(UI.iframe, st).then(function(doc){
        if(my !== _busy || !UI) return;
        st.doc = doc;
        var w = warningsOf(doc, st);
        UI.hint.innerHTML = w.length ? '<div class="d27-warn">' + w.map(esc).join("<br>") + "</div>" : '<div class="d27-ok">جاهز للتصدير</div>';
      }).catch(function(e){ console.error(e); UI.hint.innerHTML = '<div class="d27-warn">تعذّر رسم التصميم</div>'; });
    }, 180);
  }
  function readImage(file){ return new Promise(function(res){ var fr = new FileReader(); fr.onload = function(){ res(fr.result); }; fr.readAsDataURL(file); }); }
  function bindForm(st, onChange){
    UI.side.oninput = UI.side.onchange = function(e){
      var el = e.target;
      if(el.dataset.k){ st.props[el.dataset.k] = el.value; st.dirty = true; rerender(st); }
      else if(el.dataset.pan){ var k = el.dataset.pan; st.pan[k] = st.pan[k] || { z: 1, x: 0, y: 0 }; st.pan[k][el.dataset.p] = parseFloat(el.value); st.dirty = true; rerender(st); }
      else if(el.dataset.up && el.files && el.files[0] && e.type === "change"){
        var key = el.dataset.up, file = el.files[0];
        readImage(file).then(function(d){
          st.images[key] = d; st.dirty = true; st.uploaded = st.uploaded || {}; st.uploaded[key] = d;
          if(key === "photo" && "photo" in st.tp.props){ var opt = (st.tp.props.photo.options || [])[0]; if(opt) st.props.photo = opt; }
          onChange();
        });
      }
    };
    UI.side.onclick = function(e){ var b = e.target.closest("[data-clear]"); if(!b) return; delete st.images[b.dataset.clear]; st.dirty = true; onChange(); };
  }
  function exportButtons(st, extra){
    var h = '<button type="button" class="d27-btn" data-ex="png">تنزيل PNG</button>';
    if(st.t.kind === "rollup") h += '<button type="button" class="d27-btn" data-ex="pdf">PDF للمطبعة (85×200 سم)</button>';
    h += '<button type="button" class="d27-btn sec" data-ex="share">مشاركة</button>';
    UI.foot.innerHTML = (extra || "") + '<span class="d27-grow"></span>' + h;
    UI.foot.onclick = function(e){
      var b = e.target.closest("[data-ex],[data-act]"); if(!b) return;
      if(b.dataset.act && UI.onAct) return UI.onAct(b.dataset.act, b);
      if(!st.doc) return;
      var ex = b.dataset.ex, orig = b.textContent; b.disabled = true; b.textContent = "جارٍ التجهيز…";
      var done = function(){ b.disabled = false; b.textContent = orig; };
      if(ex === "pdf"){ printPdf(st, st.doc); done(); return; }
      exportPng(st, st.doc, st.t.kind === "rollup" ? 3 : 2).then(function(blob){
        var name = fileNameFor(st) + ".png";
        if(ex === "share"){
          var f = new File([blob], name, { type: "image/png" });
          if(navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(function(){});
          else { download(blob, name); toast("نزّلت الصورة — شاركها يدوياً"); }
        } else download(blob, name);
        done();
      }).catch(function(err){ console.error(err); toast("تعذّر التصدير"); done(); });
    };
  }
  function showState(st, sideTop){
    UI.side.innerHTML = (sideTop || "") + formHtml(st);
    bindForm(st, function(){ showState(st, sideTop); });
    fitFrame(st);
    rerender(st);
  }

  // ---------- فتح تصميم لسجل ----------
  function openForRecord(recId, tplId){
    var h = HOST(), rec = (h.records ? h.records() : []).find(function(r){ return r.id === recId; });
    if(!rec){ toast("السجل غير موجود"); return; }
    var list = templatesFor(rec.category);
    if(!list.length){ toast("ما فيه تصميم 2027 لهذا التصنيف"); return; }
    var t = (tplId && byId(tplId)) || ((rec.d27 && rec.d27._tpl && byId(rec.d27._tpl)) || pick(rec));
    var nm = rec.fullName || rec.husbandName || rec.deceasedName || "";
    shell("تصميم 2027", nm);
    stateForRecord(rec, t).then(function(st){
      var top = "";
      if(list.length > 1) top += '<label class="d27-f"><span>التصميم</span><select data-tpl>' + list.map(function(x){ return '<option value="' + x.id + '"' + (x.id === t.id ? " selected" : "") + ">" + esc(x.label) + "</option>"; }).join("") + "</select></label>";
      top += '<p class="d27-hint">البيانات تتعبى من السجل. أي تعديل هنا يخص هذا التصميم بس، والسجل نفسه ما يتغير إلا إذا ضغطت «حفظ التعديلات».</p>';
      showState(st, top);
      UI.side.addEventListener("change", function(e){ if(e.target.matches("[data-tpl]")) openForRecord(recId, e.target.value); });
      var canSave = !!h.updateRecord;
      exportButtons(st, (canSave ? '<button type="button" class="d27-btn sec" data-act="save">حفظ التعديلات</button>' : "") + '<button type="button" class="d27-btn sec" data-act="reset">رجوع لبيانات السجل</button>');
      UI.onAct = function(act, b){
        if(act === "reset"){ var cp = Object.assign({}, rec); if(cp.d27){ cp.d27 = Object.assign({}, cp.d27); delete cp.d27[t.id]; } stateForRecord(cp, t).then(function(s2){ st = s2; showState(st, top); exportButtons(st); }); return; }
        if(act === "save") saveOverrides(st, b);
      };
    }).catch(function(e){ console.error(e); toast("تعذّر تحميل التصميم"); close(); });
  }
  // يُحفظ في السجل الفرق عن بياناته فقط (مع رفع الصور الجديدة لمخزن الوسائط)
  function saveOverrides(st, btn){
    var h = HOST(), rec = st.rec, cat = (h.categories || []).find(function(c){ return c.key === rec.category; });
    var base = st.t.map ? st.t.map(rec, cat) : {}, diff = {};
    Object.keys(st.props).forEach(function(k){ if(String(st.props[k]) !== String(base[k] == null ? "" : base[k])) diff[k] = st.props[k]; });
    btn.disabled = true;
    var ups = Object.keys(st.uploaded || {}).map(function(k){
      return new Promise(function(res){ if(!h.upload) return res([k, null]); h.upload(st.uploaded[k], "d27", function(url){ res([k, url || null]); }); });
    });
    Promise.all(ups).then(function(pairs){
      var images = {}; pairs.forEach(function(p){ if(p[1]) images[p[0]] = p[1]; });
      var d27 = Object.assign({}, rec.d27 || {});
      d27[st.t.id] = { props: diff, pan: st.pan, images: Object.assign({}, ((rec.d27 || {})[st.t.id] || {}).images || {}, images) };
      d27._tpl = st.t.id;
      return h.updateRecord(rec.id, { d27: JSON.parse(JSON.stringify(d27)) });
    }).then(function(){ btn.disabled = false; st.dirty = false; toast("حُفظت تعديلات التصميم لهذا السجل"); })
      .catch(function(e){ console.error(e); btn.disabled = false; toast("تعذّر الحفظ"); });
  }

  // ---------- التصميم السريع ----------
  function openQuick(){
    shell("تصميم سريع", "تصاميم الجمعية بدون سجل: تعزية، نعي، شكر، رول أب");
    var list = templatesFor("quick");
    UI.side.innerHTML = '<p class="d27-hint">اختر التصميم، عبّ البيانات، وصدّره. التاريخ يتعبى بتاريخ اليوم تلقائياً.</p><div class="d27-list">' +
      list.map(function(t){ return '<div class="d27-card" data-q="' + t.id + '">' + esc(t.label) + (t.kind === "rollup" ? '<div class="d27-hint">85×200 سم</div>' : '<div class="d27-hint">منشور 1080×1350</div>') + "</div>"; }).join("") + "</div>";
    UI.foot.innerHTML = "";
    UI.side.onclick = function(e){ var c = e.target.closest("[data-q]"); if(c) openQuickTpl(c.dataset.q); };
    UI.frame.style.display = "none";
  }
  var _lastQuick = {};
  function openQuickTpl(id, keep){
    var t = byId(id);
    UI.frame.style.display = "";
    stateQuick(t, keep || _lastQuick).then(function(st){
      var top = '<div class="d27-row" style="margin-bottom:8px"><button type="button" class="d27-btn sec" data-back>← كل التصاميم</button></div>';
      // المشترك بين التصاميم (اسم الفقيد، المسمى، الجنس) ينتقل معك لو بدّلت التصميم
      var share = function(){ _lastQuick = {}; ["dGender", "dHon", "dName", "gender", "hon", "name", "date", "rHon", "rName", "rRole", "relation", "r1Hon", "r1Name", "r1Rel", "r2Hon", "r2Name", "r2Rel", "r3Hon", "r3Name", "r3Rel", "family"].forEach(function(k){ if(st.props[k] != null) _lastQuick[k] = st.props[k]; }); };
      showState(st, top);
      UI.side.onclick = function(e){ if(e.target.closest("[data-back]")){ share(); openQuick(); } var b = e.target.closest("[data-clear]"); if(b){ delete st.images[b.dataset.clear]; showState(st, top); } };
      var sib = list2(t);
      exportButtons(st, sib);
      UI.onAct = function(act){ if(act.indexOf("sw:") === 0){ share(); openQuickTpl(act.slice(3)); } };
    });
  }
  // أزرار التبديل السريع بين المنشور والرول أب لنفس النوع
  function list2(t){
    var pairs = { "q-taziya": "q-taziya-roll", "q-taziya-roll": "q-taziya", "q-taziya-multi": "q-taziya-multi-roll", "q-taziya-multi-roll": "q-taziya-multi", "q-naai": "q-naai-roll", "q-naai-roll": "q-naai" };
    var o = pairs[t.id]; if(!o) return "";
    return '<button type="button" class="d27-btn sec" data-act="sw:' + o + '">' + (byId(o).kind === "rollup" ? "نفس البيانات ← رول أب" : "نفس البيانات ← منشور") + "</button>";
  }

  // ---------- توليد جماعي ----------
  function bulk(recIds){
    var h = HOST(), all = h.records ? h.records() : [];
    var recs = recIds.map(function(id){ return all.find(function(r){ return r.id === id; }); }).filter(function(r){ return r && supports(r.category); });
    if(!recs.length){ toast("ما فيه سجلات بتصاميم 2027"); return Promise.resolve(); }
    var ifr = document.createElement("iframe"); ifr.style.cssText = "position:fixed;left:-99999px;top:0;width:1080px;height:2000px;border:0"; document.body.appendChild(ifr);
    var files = [], used = {}, i = 0;
    toast("جارٍ تجهيز " + recs.length + " تصميم…");
    var next = function(){
      if(i >= recs.length) return Promise.resolve();
      var r = recs[i++], t = (r.d27 && r.d27._tpl && byId(r.d27._tpl)) || pick(r);
      return stateForRecord(r, t).then(function(st){
        ifr.style.width = st.tp.W + "px"; ifr.style.height = st.tp.H + "px";
        return renderInto(ifr, st).then(function(doc){ return exportPng(st, doc, 2); }).then(function(b){ return b.arrayBuffer(); }).then(function(ab){
          var nm = fileNameFor(st), n = nm, k = 2; while(used[n]) n = nm + " (" + (k++) + ")"; used[n] = 1;
          files.push({ name: n + ".png", data: new Uint8Array(ab) });
        });
      }).catch(function(e){ console.error(e); }).then(next);
    };
    return next().then(function(){ ifr.remove(); if(files.length) download(zip(files), "تصاميم 2027 - " + files.length + ".zip"); toast("جاهز: " + files.length + " تصميم"); });
  }

  // صورة تصميم 2027 لسجل (للمشاركة من البوابة)
  function renderBlob(recId){
    var h = HOST(), rec = (h.records ? h.records() : []).find(function(r){ return r.id === recId; });
    if(!rec) return Promise.reject(new Error("no record"));
    var t = (rec.d27 && rec.d27._tpl && byId(rec.d27._tpl)) || pick(rec);
    var ifr = document.createElement("iframe"); ifr.style.cssText = "position:fixed;left:-99999px;top:0;border:0"; document.body.appendChild(ifr);
    return stateForRecord(rec, t).then(function(st){
      ifr.style.width = st.tp.W + "px"; ifr.style.height = st.tp.H + "px";
      return renderInto(ifr, st).then(function(doc){ return exportPng(st, doc, 2); });
    }).then(function(b){ ifr.remove(); return b; }, function(e){ ifr.remove(); throw e; });
  }
  window.D27 = { renderBlob: renderBlob, templates: T, supports: supports, prefers: prefers, pick: pick, openForRecord: openForRecord, openQuick: openQuick, bulk: bulk, datePill: datePill,
    _test: { loadTpl: loadTpl, stateForRecord: stateForRecord, stateQuick: stateQuick, renderInto: renderInto, exportPng: exportPng, warningsOf: warningsOf, byId: byId } };
  // المحرك يُحمَّل بعد الصفحة: لو قسم المناسبات انرسم قبله، يُعاد رسمه حتى تظهر أزرار تصاميم 2027
  try { if(window.D27Host && window.D27Host.refresh) window.D27Host.refresh(); } catch(e){}
})();
