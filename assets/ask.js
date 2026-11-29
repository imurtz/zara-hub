/* «اسأل الجمعية»: مساعد عائم يجاوب من معلومات جمعية العوامية الخيرية وبوابة زارة فقط (zara-cv /api/ask) */
(function(){
  if(window.__zask) return; window.__zask = 1;
  var API = "https://zara-cv.murtada-ud.workers.dev/api/ask", hist = [], busy = false;
  var css = '.zask-b{position:fixed; z-index:90; bottom:18px; left:18px; display:inline-flex; align-items:center; gap:8px; border:none; cursor:pointer; font-family:inherit; font-size:14px; font-weight:600; color:#fff; background:linear-gradient(140deg,#58807F,#324C4B); border-radius:999px; padding:12px 18px 12px 16px; box-shadow:0 14px 34px rgba(50,76,75,.35); transition:transform .35s cubic-bezier(.22,.9,.24,1);}' +
    '.zask-b:hover{transform:translateY(-3px);} .zask-b svg{width:20px; height:20px;}' +
    '.zask-p{position:fixed; z-index:91; bottom:18px; left:18px; width:min(380px, calc(100vw - 24px)); height:min(560px, calc(100vh - 36px)); display:flex; flex-direction:column; background:#fff; border-radius:26px; box-shadow:0 30px 80px rgba(20,28,27,.3); overflow:hidden; font-family:"IBM Plex Sans Arabic",system-ui,sans-serif; direction:rtl; color:#141C1B;}' +
    '.zask-p[hidden]{display:none;} .zask-h{display:flex; align-items:center; gap:10px; padding:14px 16px; background:linear-gradient(140deg,#4B7071,#324C4B); color:#fff;}' +
    '.zask-h b{font-size:15px;} .zask-h small{display:block; font-size:11.5px; opacity:.8; font-weight:400;} .zask-h button{width:34px; height:34px; border-radius:50%; border:none; background:rgba(255,255,255,.15); color:#fff; font-size:18px; cursor:pointer;}' +
    '.zask-m{flex:1; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:10px; background:#F5F7F6;}' +
    '.zask-u,.zask-a{max-width:86%; padding:10px 13px; border-radius:18px; font-size:14px; line-height:1.85; white-space:pre-line; word-wrap:break-word;}' +
    '.zask-u{align-self:flex-start; background:#324C4B; color:#fff; border-bottom-right-radius:6px;} .zask-a{align-self:flex-end; background:#fff; border:1px solid rgba(20,28,27,.08); border-bottom-left-radius:6px;}' +
    '.zask-a a{color:#4B7071; text-decoration:underline; word-break:break-all;} .zask-dots span{display:inline-block; width:7px; height:7px; margin:0 2px; border-radius:50%; background:#9DB3B1; animation:zaskD 1s infinite;} .zask-dots span:nth-child(2){animation-delay:.15s;} .zask-dots span:nth-child(3){animation-delay:.3s;}' +
    '@keyframes zaskD{0%,100%{opacity:.3;} 50%{opacity:1;}}' +
    '.zask-s{display:flex; flex-wrap:wrap; gap:6px;} .zask-s button{border:1px solid rgba(75,112,113,.25); background:#fff; color:#324C4B; border-radius:999px; padding:6px 11px; font:inherit; font-size:12.5px; cursor:pointer;}' +
    '.zask-bk{align-self:flex-end; border:1px solid rgba(75,112,113,.25); background:#fff; color:#324C4B; border-radius:999px; padding:5px 12px; font:inherit; font-size:12.5px; cursor:pointer; margin-top:-4px;} .zask-bk:hover{background:#E6EEED;}' +
    '.zask-h .zask-menu{width:auto; padding:0 12px; border-radius:999px; font-size:12.5px; font-family:inherit;} .zask-h .zask-x{margin-inline-start:6px;}' +
    '.zask-f{display:flex; gap:8px; padding:10px; border-top:1px solid rgba(20,28,27,.07); background:#fff;} .zask-f input{flex:1; min-width:0; border:1px solid rgba(20,28,27,.12); border-radius:999px; padding:11px 14px; font:inherit; font-size:14px; outline:none;} .zask-f input:focus{border-color:#4B7071;}' +
    '.zask-f button{width:44px; height:44px; flex:none; border-radius:50%; border:none; background:#324C4B; color:#fff; cursor:pointer; font-size:18px;} .zask-n{font-size:11px; color:#7F8B88; text-align:center; padding:0 10px 8px; background:#fff;}' +
    '@media (max-width:520px){ .zask-b{bottom:14px; left:14px; padding:11px 14px; font-size:13px;} .zask-p{left:0; right:0; bottom:0; width:100%; height:86vh; border-radius:24px 24px 0 0;} }';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var b = document.createElement("button"); b.type = "button"; b.className = "zask-b"; b.setAttribute("data-zt", "اسأل الجمعية");
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.1-4.2A8.5 8.5 0 1 1 20.5 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4M12 16h.01"/></svg>اسأل الجمعية';
  var p = document.createElement("div"); p.className = "zask-p"; p.hidden = true; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "اسأل الجمعية");
  p.innerHTML = '<div class="zask-h"><div><b>اسأل الجمعية</b><small>مساعد ذكي يجاوب من معلومات الجمعية</small></div><span style="margin-inline-start:auto"></span><button type="button" class="zask-menu" aria-label="القائمة">☰ القائمة</button><button type="button" class="zask-x" aria-label="إغلاق">×</button></div>' +
    '<div class="zask-m" id="zaskM"><div class="zask-a">هلا والله 👋 أنا مساعد بوابة زارة. اسألني عن خدمات الجمعية، التبرع، الكفارات، حملة الدم، أو تسجيل المناسبات.</div><div class="zask-s"><button type="button">كيف أسجّل مولود؟</button><button type="button">متى حملة التبرع بالدم؟</button><button type="button">كم كفارة الإفطار العمد؟</button><button type="button">كيف أطلب إعانة؟</button><button type="button">وين وصلت حملة المبنى؟</button></div></div>' +
    '<form class="zask-f"><input type="text" maxlength="300" placeholder="اكتب سؤالك…" aria-label="سؤالك" /><button type="submit" aria-label="إرسال">↑</button></form><div class="zask-n">لا تكتب بيانات شخصية. المساعد قد يخطئ — للتأكيد تواصل مع الجمعية.</div>';
  function mount(){ document.body.appendChild(b); document.body.appendChild(p); }
  if(document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
  var M = function(){ return p.querySelector(".zask-m"); };
  var esc = function(t){ return String(t).replace(/[&<>"]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var linkify = function(t){ return esc(t).replace(/https?:\/\/[^\s<]+[^\s<.,،)]/g, function(u){ return '<a href="' + u + '" target="_blank" rel="noopener">' + u.replace(/^https?:\/\/(www\.)?/, "") + '</a>'; }); };
  function add(cls, html){ var d = document.createElement("div"); d.className = cls; d.innerHTML = html; M().appendChild(d); M().scrollTop = M().scrollHeight; return d; }
  var CH = ["كيف أسجّل مولود؟", "متى حملة التبرع بالدم؟", "كم كفارة الإفطار العمد؟", "كيف أطلب إعانة؟", "وين وصلت حملة المبنى؟", "كيف أتبرع لكفالة يتيم؟"];
  function menu(){
    Array.prototype.forEach.call(p.querySelectorAll(".zask-s, .zask-bk"), function(x){ x.remove(); });
    var d = document.createElement("div"); d.className = "zask-s"; d.innerHTML = CH.map(function(c){ return '<button type="button">' + esc(c) + '</button>'; }).join("");
    M().appendChild(d); M().scrollTop = M().scrollHeight;
  }
  function backBtn(){ var k = document.createElement("button"); k.type = "button"; k.className = "zask-bk"; k.textContent = "↩ رجوع للقائمة"; M().appendChild(k); M().scrollTop = M().scrollHeight; }
  function ask(q){
    q = String(q || "").trim(); if(!q || busy) return;
    Array.prototype.forEach.call(p.querySelectorAll(".zask-s, .zask-bk"), function(x){ x.remove(); });
    if(/^(رجع|ارجع|رجعني|القائمة|قائمة|المنيو|رجوع)/.test(q.replace(/\s+/g, " "))){ add("zask-u", esc(q)); menu(); return; }
    busy = true;
    add("zask-u", esc(q)); var w = add("zask-a", '<span class="zask-dots"><span></span><span></span><span></span></span>');
    if(window.zt) window.zt("سؤال للمساعد", q.slice(0, 60));
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: q, h: hist }) }).then(function(r){ return r.json(); }).then(function(j){
      var a = j.ok && j.a ? j.a : j.err === "rate" ? "وصلت للحد المسموح من الأسئلة هالساعة. جرّب بعد شوي، أو تواصل مع الجمعية واتساب 0543467704." : "ما قدرت أجاوب الحين. تواصل مع الجمعية واتساب 0543467704.";
      w.innerHTML = linkify(a); hist.push({ r: "u", t: q }, { r: "a", t: a }); hist = hist.slice(-6);
    }).catch(function(){ w.textContent = "صار خطأ في الاتصال، حاول مرة ثانية."; }).then(function(){ busy = false; backBtn(); });
  }
  b.addEventListener("click", function(){ p.hidden = false; b.style.display = "none"; setTimeout(function(){ p.querySelector("input").focus(); }, 50); });
  p.addEventListener("click", function(e){
    if(e.target.closest(".zask-x")){ p.hidden = true; b.style.display = ""; return; }
    if(e.target.closest(".zask-menu") || e.target.closest(".zask-bk")){ menu(); return; }
    var s = e.target.closest(".zask-s button"); if(s) ask(s.textContent);
  });
  p.addEventListener("submit", function(e){ e.preventDefault(); var i = p.querySelector("input"); ask(i.value); i.value = ""; });
})();
