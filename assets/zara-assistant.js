// مساعد زارة: زر «مساعدي» في لوحة الموظفين — مكالمة صوتية أو محادثة كتابة مع نفس المساعد (ElevenLabs)
// التنفيذ كله عبر window.ZaraAssistant المعرّف داخل Login/index.html (صلاحيات البوابة نفسها).
// التوكن يأتي من وسيط Cloudflare (voice-token-worker) بعد التحقق من دخول الموظف؛ مفتاح ElevenLabs لا يصل للمتصفح.
(function(){
  "use strict";
  var TOKEN_URL = "https://zara-voice-token.murtada-ud.workers.dev/";
  var SDK_URL = "https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.38.0/+esm";

  var css = "" +
    "@keyframes zaFlash{0%,100%{box-shadow:0 0 0 0 rgba(176,138,90,0)}20%,60%{box-shadow:0 0 0 4px rgba(176,138,90,.85)}}" +
    ".ws-card.za-flash{animation:zaFlash 1.4s ease 2;background:#fbf6ee}" +
    "#zaBtn{position:fixed;bottom:22px;left:22px;z-index:9000;display:none;align-items:center;gap:8px;border:0;border-radius:999px;background:#517771;color:#fff;font:600 14px/1 inherit;padding:0 18px 0 14px;height:52px;box-shadow:0 12px 28px -10px rgba(31,59,55,.7);cursor:pointer}" +
    "#zaBtn svg{width:22px;height:22px}" +
    "#zaPanel{position:fixed;bottom:86px;left:22px;z-index:9001;width:min(400px,calc(100vw - 24px));height:min(580px,calc(100vh - 110px));display:none;flex-direction:column;background:#fff;border:1px solid #dce9e6;border-radius:20px;box-shadow:0 30px 60px -20px rgba(0,0,0,.35);overflow:hidden;direction:rtl;color:#1f3b37}" +
    "#zaPanel.open{display:flex}" +
    ".za-h{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:linear-gradient(120deg,#517771,#6e9a94);color:#fff}" +
    ".za-h b{font-size:15px}.za-x{border:0;background:transparent;color:#fff;font-size:18px;width:40px;height:36px;cursor:pointer}" +
    ".za-modes{display:flex;gap:6px;padding:10px 12px 0}" +
    ".za-modes button{flex:1;border:1px solid #dce9e6;background:#f4f8f7;border-radius:10px;height:38px;font:600 13px inherit;color:#1f3b37;cursor:pointer}" +
    ".za-modes button[aria-pressed=true]{background:#517771;border-color:#517771;color:#fff}" +
    ".za-voice{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 0 6px}" +
    ".za-orb{width:84px;height:84px;border-radius:50%;border:0;background:radial-gradient(circle at 35% 30%,#8fb9b3,#517771 70%);color:#fff;display:grid;place-items:center;cursor:pointer}" +
    ".za-orb svg{width:32px;height:32px}" +
    ".za-orb.listening{background:radial-gradient(circle at 35% 30%,#9ee0cf,#3e9b86 70%);animation:zaRing 1.6s infinite}" +
    ".za-orb.speaking,.za-orb.connecting{background:radial-gradient(circle at 35% 30%,#e9c79c,#b8906e 70%)}" +
    "@keyframes zaRing{0%{box-shadow:0 0 0 0 rgba(62,155,134,.45)}100%{box-shadow:0 0 0 20px rgba(62,155,134,0)}}" +
    ".za-st{font-size:13px;color:#5f7773;text-align:center}" +
    ".za-log{flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:7px;padding:10px 12px}" +
    ".za-m{padding:8px 12px;border-radius:14px;max-width:88%;white-space:pre-wrap;font-size:14px;line-height:1.7}" +
    ".za-m.ai{background:#eaf3f1;align-self:flex-start}.za-m.me{background:#b8906e;color:#fff;align-self:flex-end}" +
    ".za-m.act{background:#e3f5ef;color:#3e9b86;font-size:12.5px;font-weight:600;align-self:center}.za-m.sys{color:#5f7773;font-size:12.5px;align-self:center;text-align:center}" +
    ".za-f{display:flex;gap:6px;padding:10px;border-top:1px solid #dce9e6}" +
    ".za-f input{flex:1;min-width:0;height:44px;border:1px solid #dce9e6;border-radius:12px;padding:0 12px;font:16px inherit;background:#f4f8f7}" +
    ".za-f button{border:0;border-radius:12px;background:#517771;color:#fff;font:600 14px inherit;padding:0 14px;cursor:pointer}" +
    "@media(prefers-reduced-motion:reduce){.za-orb{animation:none!important}}";
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var btn = document.createElement("button");
  btn.id = "zaBtn"; btn.type = "button"; btn.setAttribute("aria-expanded", "false");
  btn.innerHTML = MIC + "<span>مساعدي</span>";
  var panel = document.createElement("section");
  panel.id = "zaPanel"; panel.setAttribute("aria-label", "مساعد زارة");
  panel.innerHTML =
    '<div class="za-h"><b>مساعد زارة</b><button class="za-x" type="button" aria-label="إغلاق">✕</button></div>' +
    '<div class="za-modes"><button type="button" data-m="voice" aria-pressed="true">بالصوت</button><button type="button" data-m="text" aria-pressed="false">بالكتابة</button></div>' +
    '<div class="za-voice"><button class="za-orb" type="button" aria-label="ابدأ المكالمة">' + MIC + '</button><div class="za-st">اضغط وكلّم المساعد مثل المكالمة</div></div>' +
    '<div class="za-log" aria-live="polite"></div>' +
    '<form class="za-f"><input placeholder="اكتب طلبك… مثال: عندي تقرير مالي الأحد وعاجل" autocomplete="off"><button type="submit">إرسال</button></form>';
  document.body.appendChild(btn); document.body.appendChild(panel);

  var $ = function(s){ return panel.querySelector(s); };
  var log = $(".za-log"), orb = $(".za-orb"), stx = $(".za-st"), voiceBox = $(".za-voice"), input = $(".za-f input");
  var mode = "voice", conv = null, convMode = null, starting = false, pendingText = null;

  function line(cls, t){ var d = document.createElement("div"); d.className = "za-m " + cls; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; }
  function ui(state){
    orb.className = "za-orb" + (state === "idle" ? "" : " " + state);
    stx.textContent = { idle: "اضغط وكلّم المساعد مثل المكالمة", connecting: "لحظة… أتصل", listening: "أسمعك… اضغط الدائرة لإنهاء المكالمة", speaking: "يتكلم… تقدر تقاطعه" }[state];
    orb.setAttribute("aria-label", state === "idle" ? "ابدأ المكالمة" : "إنهاء المكالمة");
  }
  function A(){ return window.ZaraAssistant; }
  // نص الرد قد يحمل وسوم نبرة للصوت مثل [happy] وتنسيق ماركداون؛ تُزال من النص المعروض
  function clean(t){ return String(t || "").replace(/\[[a-z][a-z _-]{1,30}\]\s*/gi, "").replace(/\*\*([^*]+)\*\*/g, "$1").replace(/[ \t]{2,}/g, " ").trim(); }
  // انتظار جاهزية مساحة العمل (تتحمّل بعد الدخول بثوانٍ) قبل تنفيذ الطلب
  function wsWait(fn){
    var n = 0;
    return new Promise(function(res){
      (function tick(){ var r = fn(); if(typeof r === "string" && /ما زالت تتحمّل/.test(r) && n++ < 20){ setTimeout(tick, 500); return; } res(r); })();
    });
  }

  var tools = {
    zara_get_tasks: function(p){ return wsWait(function(){ var o = A().get(p || {}); return o.ws_note ? "مساحة العمل ما زالت تتحمّل" : o; }).then(function(o){ return typeof o === "string" ? o : JSON.stringify(o); }); },
    zara_add_task: function(p){ return wsWait(function(){ return A().add(p || {}); }).then(function(r){ var ok = !/^رفض/.test(r); line(ok ? "act" : "sys", (ok ? "✓ " : "") + r.replace(/ · المعرّف .*$/, "")); var m = ok && /المعرّف (\S+)/.exec(r); if(m && A().reveal) A().reveal(m[1]); return r; }); },
    zara_update_task: function(p){ return wsWait(function(){ return A().update(p || {}); }).then(function(r){ var ok = /^تم/.test(r); line(ok ? "act" : "sys", (ok ? "✓ " : "") + r); if(ok && p && p.id && A().reveal) A().reveal(String(p.id)); return r; }); }
  };

  function getSignedUrl(){
    return A().token().then(function(idt){
      if(!idt) throw new Error("لازم تكون مسجّل دخول بحسابك في البوابة");
      return fetch(TOKEN_URL, { method: "POST", headers: { "Authorization": "Bearer " + idt, "Content-Type": "application/json" }, body: "{}" });
    }).then(function(r){
      return r.json().catch(function(){ return {}; }).then(function(j){
        if(!r.ok || !j.signed_url) throw new Error(j.error || "ما قدرت آخذ إذن الاتصال بالمساعد");
        return j.signed_url;
      });
    });
  }
  function endConv(){
    var c = conv; conv = null; convMode = null;
    if(c) try{ c.endSession(); }catch(e){}
    ui("idle");
  }
  function start(m){
    if(starting) return Promise.resolve();
    starting = true;
    if(m === "voice") ui("connecting");
    var me = A().me();
    var micReady = m === "voice" ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.resolve();
    return micReady.then(function(){ return Promise.all([getSignedUrl(), import(SDK_URL)]); }).then(function(res){
      var opts = {
        signedUrl: res[0], connectionType: "websocket",
        dynamicVariables: { employee_name: me.name, employee_role: me.role, today: A().today() },
        clientTools: tools,
        onConnect: function(){
          if(m === "voice") ui("listening");
          if(pendingText){ var t = pendingText; pendingText = null; try{ conv.sendUserMessage(t); }catch(e){} }
        },
        onDisconnect: function(){ conv = null; convMode = null; ui("idle"); },
        onError: function(e){ line("sys", "خلل في الاتصال: " + ((e && e.message) || e)); },
        onModeChange: function(x){ if(convMode === "voice") ui(x && x.mode === "speaking" ? "speaking" : "listening"); },
        onMessage: function(x){ if(!x || !x.message) return; var who = (x.source || x.role) === "user" ? "me" : "ai", txt = who === "ai" ? clean(x.message) : x.message; if(txt) line(who, txt); }
      };
      if(m === "text"){ opts.textOnly = true; opts.overrides = { conversation: { textOnly: true } }; }
      return res[1].Conversation.startSession(opts);
    }).then(function(c){ conv = c; convMode = m; }).catch(function(e){
      conv = null; convMode = null; ui("idle");
      line("sys", e && e.name === "NotAllowedError" ? "لازم تسمح للمايك من شريط العنوان ثم تضغط مرة ثانية." : ((e && e.message) || "ما قدرت أتصل بالمساعد"));
    }).then(function(){ starting = false; });
  }

  orb.addEventListener("click", function(){
    if(conv && convMode === "voice"){ endConv(); return; }
    if(conv) endConv();
    start("voice");
  });
  panel.querySelector(".za-modes").addEventListener("click", function(e){
    var b = e.target.closest("[data-m]"); if(!b || b.dataset.m === mode) return;
    mode = b.dataset.m;
    panel.querySelectorAll(".za-modes button").forEach(function(x){ x.setAttribute("aria-pressed", String(x === b)); });
    voiceBox.style.display = mode === "voice" ? "" : "none";
    if(conv) endConv();
    if(mode === "text") input.focus();
  });
  $(".za-f").addEventListener("submit", function(e){
    e.preventDefault();
    var v = input.value.trim(); if(!v) return;
    input.value = ""; line("me", v);
    if(conv){ try{ conv.sendUserMessage(v); }catch(err){ line("sys", "ما انرسلت، حاول مرة ثانية"); } return; }
    pendingText = v;
    start(mode === "voice" ? "voice" : "text");
  });
  function toggle(open){
    panel.classList.toggle("open", open);
    btn.setAttribute("aria-expanded", String(open));
    if(open && !log.childNodes.length){ var me = A() && A().me(); line("sys", "هلا " + (me ? me.name : "") + ". قل أو اكتب طلبك، والمساعد يضيفه ويصنّفه في مهامك."); }
    if(!open && conv) endConv();
  }
  btn.addEventListener("click", function(){ toggle(!panel.classList.contains("open")); });
  $(".za-x").addEventListener("click", function(){ toggle(false); });
  // يظهر الزر فقط بعد دخول الموظف
  setInterval(function(){
    var ok = !!(A() && A().me());
    btn.style.display = ok ? "flex" : "none";
    if(!ok && panel.classList.contains("open")) toggle(false);
  }, 1500);
})();
