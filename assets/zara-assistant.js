// مساعد زارة: بطاقة في أعلى قسم «المهام الوظيفية». الموظف يضغط المايك ويتكلم (تحويل الكلام في المتصفح مجاناً)،
// والنموذج (Cloudflare Workers AI عبر الوسيط /ask) يقترح إجراءات تظهر كأزرار: نفّذ / عدّل بالصوت / إلغاء + خيارات بنقرة.
// المكالمة الصوتية الكاملة (ElevenLabs) باقية للأدمن فقط كزر جانبي.
// التنفيذ كله عبر window.ZaraAssistant المعرّف داخل Login/index.html (صلاحيات البوابة نفسها).
// التوكن يأتي من وسيط Cloudflare (voice-token-worker) بعد التحقق من دخول الموظف؛ مفتاح ElevenLabs لا يصل للمتصفح.
(function(){
  "use strict";
  var TOKEN_URL = "https://zara-voice-token.murtada-ud.workers.dev/";
  var ASK_URL = TOKEN_URL + "ask", SPEAK_URL = TOKEN_URL + "speak";
  var SDK_URL = "https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.38.0/+esm";

  var css = "" +
    "@keyframes zaFlash{0%,100%{box-shadow:0 0 0 0 rgba(176,138,90,0)}20%,60%{box-shadow:0 0 0 4px rgba(176,138,90,.85)}}" +
    ".ws-card.za-flash{animation:zaFlash 1.4s ease 2;background:#fbf6ee}" +
    "#zaCard{display:none;direction:rtl;color:#1f3b37;max-width:760px;margin:4px auto 22px;background:linear-gradient(180deg,#fff,#f7faf9);border:1px solid #dce9e6;border-radius:22px;padding:18px 18px 14px;box-shadow:0 18px 40px -28px rgba(31,59,55,.55)}" +
    ".za-top{display:flex;align-items:center;gap:12px}" +
    ".za-orb{flex-shrink:0;width:58px;height:58px;border-radius:50%;border:0;background:radial-gradient(circle at 35% 30%,#8fb9b3,#517771 70%);color:#fff;display:grid;place-items:center;cursor:pointer;transition:transform .15s}" +
    ".za-orb:hover{transform:scale(1.05)}.za-orb svg{width:26px;height:26px}" +
    ".za-orb.listening{background:radial-gradient(circle at 35% 30%,#9ee0cf,#3e9b86 70%);animation:zaRing 1.6s infinite}" +
    ".za-orb.speaking,.za-orb.connecting{background:radial-gradient(circle at 35% 30%,#e9c79c,#b8906e 70%)}" +
    "@keyframes zaRing{0%{box-shadow:0 0 0 0 rgba(62,155,134,.45)}100%{box-shadow:0 0 0 16px rgba(62,155,134,0)}}" +
    ".za-f{flex:1;display:flex;align-items:center;gap:6px;min-width:0;background:#f1f6f5;border:1px solid #dce9e6;border-radius:16px;padding:5px 5px 5px 6px}" +
    ".za-f input{flex:1;min-width:0;height:44px;border:0;background:transparent;padding:0 10px;font:16px inherit;color:#1f3b37;outline:none}" +
    ".za-f button{flex-shrink:0;border:0;border-radius:12px;background:#517771;color:#fff;font:600 14px inherit;height:44px;padding:0 18px;cursor:pointer}" +
    ".za-hirow{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}" +
    ".za-opts{display:flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end}" +
    ".za-tt{height:32px;border:1px solid #dce9e6;background:#f1f6f5;border-radius:999px;font:600 12.5px inherit;color:#1f3b37;padding:0 10px;cursor:pointer}" +
    ".za-vt{flex-shrink:0;display:inline-flex;background:#f1f6f5;border:1px solid #dce9e6;border-radius:999px;padding:3px;gap:2px}" +
    ".za-vt button{border:0;background:transparent;border-radius:999px;font:600 12.5px inherit;color:#5f7773;padding:5px 12px;cursor:pointer}" +
    ".za-vt button.on{background:#fff;color:#1f3b37;box-shadow:0 1px 3px rgba(31,59,55,.15)}" +
    ".za-st{font-size:12.5px;color:#7a908c;margin:8px 4px 0}.za-st:empty{display:none}" +
    ".za-hi{font-size:15px;font-weight:700;margin:0 4px 12px;color:#1f3b37}.za-hi small{display:block;font-size:12.5px;font-weight:500;color:#7a908c;margin-top:2px}" +
    ".za-log{display:none;flex-direction:column;gap:7px;max-height:240px;overflow-y:auto;margin-top:10px;padding-top:10px;border-top:1px dashed #dce9e6}" +
    ".za-log.on{display:flex}" +
    ".za-m{padding:8px 12px;border-radius:14px;max-width:88%;white-space:pre-wrap;font-size:14px;line-height:1.7}" +
    ".za-m.ai{background:#eaf3f1;align-self:flex-start}.za-m.me{background:#b8906e;color:#fff;align-self:flex-end}" +
    ".za-m.act{background:#e3f5ef;color:#3e9b86;font-size:12.5px;font-weight:600;align-self:center}.za-m.sys{color:#5f7773;font-size:12.5px;align-self:center;text-align:center}" +
    ".za-end{display:none;margin:8px auto 0;border:1px solid #dce9e6;background:#fff;border-radius:999px;font:600 12.5px inherit;color:#5f7773;padding:6px 14px;cursor:pointer}" +
    "#zaCard.live .za-end{display:block}" +
    ".za-prop{align-self:stretch;background:#fff;border:1px solid #dce9e6;border-radius:16px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}" +
    ".za-prop .za-pl{font-size:14px;line-height:1.7;color:#1f3b37;padding-right:18px;position:relative}.za-prop .za-pl:before{content:'•';position:absolute;right:4px;color:#b8906e}" +
    ".za-prop .za-pb{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}" +
    ".za-prop button,.za-ch button{border:1px solid #dce9e6;background:#f1f6f5;border-radius:999px;font:600 13.5px inherit;color:#1f3b37;padding:8px 14px;cursor:pointer;min-height:40px}" +
    ".za-prop button.go{background:#517771;border-color:#517771;color:#fff}.za-prop button.no{color:#8a6d5a}" +
    ".za-prop.done{opacity:.6}.za-prop.done .za-pb{display:none}" +
    ".za-ch{align-self:stretch;display:flex;gap:6px;flex-wrap:wrap}.za-ch.used{display:none}" +
    ".za-live{font-size:14px;color:#1f3b37;margin:8px 4px 0;min-height:0}.za-live:empty{display:none}" +
    ".za-call{display:none;height:32px;border:1px solid #dce9e6;background:#f1f6f5;border-radius:999px;font:600 12.5px inherit;color:#1f3b37;padding:0 12px;cursor:pointer}" +
    "#zaCard.admin .za-call{display:inline-block}" +
    ".za-note{font-size:11.5px;color:#93a6a2;margin:6px 4px 0}" +
    "@media(max-width:560px){.za-hirow{flex-direction:column;align-items:stretch;gap:8px}.za-opts{justify-content:flex-start}.za-hi{margin-bottom:4px}#zaCard{padding:14px 12px 12px}.za-orb{width:50px;height:50px}.za-f button{padding:0 12px}}" +
    "@media(prefers-reduced-motion:reduce){.za-orb{animation:none!important}}";
  // صوت المساعد: يختاره الموظف (رجل/امرأة) ويُحفظ على جهازه
  var VOICES = { male: "O7RAXQn7KXIEqLr2JNyO", female: "aMmeBf0lzDYlouyfqNjh" };
  function voicePref(){ try{ return localStorage.getItem("zaraHub.voice") === "female" ? "female" : "male"; }catch(e){ return "male"; } }
  // لقب الموظف اللي يناديه فيه المساعد (يختاره مرة ويُحفظ على جهازه)
  var TITLES = ["أستاذ", "أستاذة", "مهندس", "مهندسة", "دكتور", "دكتورة", "شيخ"];
  function titlePref(){ try{ var t = localStorage.getItem("zaraHub.title") || ""; return TITLES.indexOf(t) > -1 ? t : ""; }catch(e){ return ""; } }
  var MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';

  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  // البطاقة مثبّتة في أعلى قسم «المهام الوظيفية» وسط الصفحة: مايك للكلام + خانة للكتابة، بدون نوافذ جانبية
  var panel = document.createElement("section");
  panel.id = "zaCard"; panel.setAttribute("aria-label", "مساعد زارة");
  panel.innerHTML =
    '<div class="za-hirow"><div class="za-hi"></div><div class="za-opts"><select class="za-tt" aria-label="ينادينيّ المساعد بـ"><option value="">ناديني بـ…</option>' + TITLES.map(function(t){ return '<option>' + t + '</option>'; }).join("") + '</select><button type="button" class="za-snd za-tt"></button><button type="button" class="za-call">📞 مكالمة صوتية</button><div class="za-vt" role="group" aria-label="صوت المساعد"><button type="button" data-v="male">صوت رجل</button><button type="button" data-v="female">صوت امرأة</button></div></div></div>' +
    '<div class="za-top"><button class="za-orb" type="button" aria-label="كلّم المساعد">' + MIC + '</button>' +
    '<form class="za-f"><input placeholder="اضغط المايك وتكلّم، أو اكتب هنا" autocomplete="off"><button type="submit">أرسل</button></form></div>' +
    '<div class="za-note">المساعد يرد كتابة ويعطيك خيارات، ويتكلم للضرورة بس وبجملة قصيرة</div><div class="za-st"></div><div class="za-live"></div>' +
    '<div class="za-log" aria-live="polite"></div>' +
    '<button class="za-end" type="button">إنهاء المحادثة</button>';
  function mount(){
    var host = document.getElementById("view-tasks");
    if(host && panel.parentNode !== host) host.insertBefore(panel, host.firstChild);
  }
  mount();

  var $ = function(s){ return panel.querySelector(s); };
  var log = $(".za-log"), orb = $(".za-orb"), stx = $(".za-st"), input = $(".za-f input");
  var conv = null, convMode = null, starting = false, pendingText = null;

  function line(cls, t){ log.classList.add("on"); var d = document.createElement("div"); d.className = "za-m " + cls; d.textContent = t; log.appendChild(d); log.scrollTop = log.scrollHeight; }
  function ui(state){
    orb.className = "za-orb" + (state === "idle" ? "" : " " + state);
    stx.textContent = { idle: "", connecting: "لحظة… أتصل", listening: "أسمعك… اضغط المايك مرة ثانية عشان تنهي", speaking: "يتكلم… تقدر تقاطعه" }[state];
    orb.setAttribute("aria-label", state === "idle" ? "كلّم المساعد" : "إنهاء المكالمة");
    panel.classList.toggle("live", state !== "idle" || !!conv);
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
    zara_add_reminder: function(p){ return wsWait(function(){ return A().addEvent ? A().addEvent(p || {}) : "رفض: غير متاح"; }).then(function(r){ var ok = /^تم/.test(r); line(ok ? "act" : "sys", (ok ? "🔔 " : "") + r); return r; }); },
    zara_edit_reminder: function(p){ return wsWait(function(){ return A().editEvent ? A().editEvent(p || {}) : "رفض: غير متاح"; }).then(function(r){ var ok = /^تم/.test(r); line(ok ? "act" : "sys", (ok ? "🔔 " : "") + r); return r; }); },
    zara_show_view: function(p){ var r = A().show ? A().show(p || {}) : "رفض: غير متاح"; return r; },
    zara_delete_task: function(p){ return wsWait(function(){ return A().del ? A().del(p || {}) : "رفض: الحذف غير متاح"; }).then(function(r){ var ok = /^تم/.test(r); line(ok ? "act" : "sys", (ok ? "🗑 " : "") + r); return r; }); },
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
    var me = A().me(), first = String(me.name || "").trim().split(/\s+/)[0] || "";
    var micReady = m === "voice" ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.resolve();
    return micReady.then(function(){ return Promise.all([getSignedUrl(), import(SDK_URL)]); }).then(function(res){
      var opts = {
        signedUrl: res[0], connectionType: "websocket",
        dynamicVariables: { employee_name: me.name, employee_first: first, employee_title: titlePref(), employee_greet: (titlePref() ? titlePref() + " " : "") + first, employee_role: me.role, today: A().today(), assistant_gender: voicePref() === "female" ? "أنثى" : "ذكر" },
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
      else opts.overrides = { tts: { voiceId: VOICES[voicePref()] } };
      return res[1].Conversation.startSession(opts);
    }).then(function(c){ conv = c; convMode = m; panel.classList.add("live"); }).catch(function(e){
      conv = null; convMode = null; ui("idle");
      line("sys", e && e.name === "NotAllowedError" ? "لازم تسمح للمايك من شريط العنوان ثم تضغط مرة ثانية." : ((e && e.message) || "ما قدرت أتصل بالمساعد"));
    }).then(function(){ starting = false; });
  }


  // ===== وضع الخيارات: كلام → نص (المتصفح) → اقتراح من النموذج → أزرار =====
  var live = $(".za-live"), hist = [], histAt = 0, rec = null, busy = false;
  function chat(){ if(Date.now() - histAt > 15 * 60000) hist = []; histAt = Date.now(); return hist; }
  function ctx(){
    var o = A().get({}) || {};
    var tasks = (o.ws_tasks || []).filter(function(t){ return t.status_key !== "done"; }).slice(0, 60).map(function(t){
      var x = { id: t.id, title: t.title, status: t.status_key };
      if(t.due) x.due = t.due; if(t.time) x.time = t.time; if(t.priority) x.priority = t.priority; if(t.project) x.project = t.project;
      if(t.late) x.late = true; if(t.assignee) x.assignee = t.assignee; if(t.donation) x.donation = t.donation; return x;
    });
    var doneRecent = (o.ws_tasks || []).filter(function(t){ return t.status_key === "done"; }).slice(0, 10).map(function(t){ return { id: t.id, title: t.title, status: "done" }; });
    return { tasks: tasks.concat(doneRecent), projects: o.ws_projects || [], reminders: (o.reminders || []).map(function(e){ return { id: e.id, title: e.title, date: e.date, time: e.time, left: e.left }; }),
      donation_projects: o.donation_projects || [], employees: o.employees || [], can_add_reminders: !!o.can_add_reminders, note: o.ws_note || "" };
  }
  function weekday(){ return ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"][new Date().getDay()]; }
  var RUN = { add_task: "zara_add_task", update_task: "zara_update_task", delete_task: "zara_delete_task", add_reminder: "zara_add_reminder", edit_reminder: "zara_edit_reminder", show_view: "zara_show_view" };
  function runActs(acts){
    return acts.reduce(function(pr, a){ return pr.then(function(){ var f = tools[RUN[a.tool]]; return f ? Promise.resolve(f(a.args)).then(function(r){ if(a.tool === "show_view") line("act", r); return r; }) : null; }); }, Promise.resolve());
  }
  function choicesEl(list){
    if(!list || !list.length) return;
    var d = document.createElement("div"); d.className = "za-ch";
    list.forEach(function(c){ var b = document.createElement("button"); b.type = "button"; b.textContent = c; b.onclick = function(){ d.classList.add("used"); send(c); }; d.appendChild(b); });
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function soundOn(){ try{ return localStorage.getItem("zaraHub.sound") !== "off"; }catch(e){ return true; } }
  var sndBtn = $(".za-snd");
  function paintSnd(){ sndBtn.textContent = soundOn() ? "🔊 صوت قصير" : "🔇 بدون صوت"; sndBtn.setAttribute("aria-pressed", soundOn()); }
  paintSnd();
  sndBtn.addEventListener("click", function(){ try{ localStorage.setItem("zaraHub.sound", soundOn() ? "off" : "on"); }catch(e){} paintSnd(); });
  var audio = null;
  function say(t){
    t = String(t || "").trim(); if(!t || !soundOn()) return;
    A().token().then(function(idt){
      if(!idt) return null;
      return fetch(SPEAK_URL, { method: "POST", headers: { "Authorization": "Bearer " + idt, "Content-Type": "application/json" }, body: JSON.stringify({ text: t, voice: voicePref() }) });
    }).then(function(r){ return r && r.ok ? r.blob() : null; }).then(function(b){
      if(!b) return;
      try{ if(audio) audio.pause(); audio = new Audio(URL.createObjectURL(b)); audio.play().catch(function(){}); }catch(e){}
    }).catch(function(){});
  }
  function propose(plan){
    if(plan.speak) say(plan.speak);
    var acts = plan.actions || [], view = acts.filter(function(a){ return a.tool === "show_view"; }), rest = acts.filter(function(a){ return a.tool !== "show_view"; });
    if(plan.say) line("ai", clean(plan.say));
    if(view.length) runActs(view);
    if(rest.length){
      var card = document.createElement("div"); card.className = "za-prop";
      rest.forEach(function(a){ var l = document.createElement("div"); l.className = "za-pl"; l.textContent = a.label; card.appendChild(l); });
      var bar = document.createElement("div"); bar.className = "za-pb";
      var go = document.createElement("button"); go.type = "button"; go.className = "go"; go.textContent = "✓ نفّذ";
      var ed = document.createElement("button"); ed.type = "button"; ed.textContent = "🎤 عدّل بالصوت";
      var no = document.createElement("button"); no.type = "button"; no.className = "no"; no.textContent = "✕ إلغاء";
      go.onclick = function(){ card.classList.add("done"); hist.push({ role: "user", content: "نفّذ" }); runActs(rest); };
      ed.onclick = function(){ listen(); };
      no.onclick = function(){ card.classList.add("done"); hist.push({ role: "user", content: "ألغِ الاقتراح السابق" }); line("sys", "ألغيت"); };
      bar.appendChild(go); bar.appendChild(ed); bar.appendChild(no); card.appendChild(bar);
      log.classList.add("on"); log.appendChild(card); log.scrollTop = log.scrollHeight;
    }
    choicesEl(plan.choices);
  }
  function send(text){
    text = String(text || "").trim(); if(!text || busy) return;
    if(!(A() && A().me())) return;
    line("me", text); busy = true; stx.textContent = "لحظة… أفكّر"; orb.classList.add("connecting");
    // تقفل الاقتراحات والخيارات السابقة لأن الطلب الجديد يحل محلها
    [].forEach.call(log.querySelectorAll(".za-ch:not(.used)"), function(d){ d.classList.add("used"); });
    var h = chat().slice(), me = A().me(), first = String(me.name || "").trim().split(/\s+/)[0] || "";
    var payload = { text: text, history: h, me: { role: me.role, today: A().today(), weekday: weekday(), greet: (titlePref() ? titlePref() + " " : "") + first } };
    wsWait(function(){ var c = ctx(); return c.note ? "مساحة العمل ما زالت تتحمّل" : c; }).then(function(c){
      payload.ctx = typeof c === "string" ? {} : c;
      return A().token();
    }).then(function(idt){
      if(!idt) throw new Error("لازم تكون مسجّل دخول بحسابك في البوابة");
      return fetch(ASK_URL, { method: "POST", headers: { "Authorization": "Bearer " + idt, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok) throw new Error(j.error || "ما قدرت أوصل للمساعد"); return j; }); })
    .then(function(plan){
      hist.push({ role: "user", content: text });
      hist.push({ role: "assistant", content: JSON.stringify({ say: plan.say, actions: (plan.actions || []).map(function(a){ return { tool: a.tool, args: a.args, label: a.label }; }), choices: plan.choices }) });
      propose(plan);
    }).catch(function(e){ line("sys", (e && e.message) || "صار خلل، جرّب مرة ثانية"); })
    .then(function(){ busy = false; orb.classList.remove("connecting"); stx.textContent = ""; });
  }
  function listen(){
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if(!SR){ line("sys", "متصفحك ما يدعم تحويل الكلام. جرّب كروم أو سفاري، أو اكتب طلبك."); input.focus(); return; }
    if(rec){ try{ rec.stop(); }catch(e){} return; }
    if(conv) endConv();
    var said = "";
    rec = new SR(); rec.lang = "ar-SA"; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onstart = function(){ ui("listening"); stx.textContent = "أسمعك… تكلّم، ولما تسكت أرسل لحالي"; };
    rec.onresult = function(ev){ var t = ""; for(var i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; said = t; live.textContent = t; };
    rec.onerror = function(ev){ if(ev.error === "not-allowed" || ev.error === "service-not-allowed") line("sys", "لازم تسمح للمايك من شريط العنوان ثم تضغط مرة ثانية."); else if(ev.error === "no-speech") stx.textContent = "ما سمعت شي، اضغط المايك وتكلّم"; else if(ev.error !== "aborted") line("sys", "ما قدرت أسمع (" + ev.error + ")"); };
    rec.onend = function(){ rec = null; ui("idle"); live.textContent = ""; if(said.trim()) send(said); };
    try{ rec.start(); }catch(e){ rec = null; ui("idle"); }
  }

  orb.addEventListener("click", function(){
    if(conv && convMode === "voice"){ endConv(); return; }
    listen();
  });
  $(".za-call").addEventListener("click", function(){ if(conv){ endConv(); return; } start("voice"); });
  function paintVoice(){ var v = voicePref(); [].forEach.call(panel.querySelectorAll(".za-vt button"), function(b){ b.classList.toggle("on", b.dataset.v === v); b.setAttribute("aria-pressed", b.dataset.v === v); }); }
  paintVoice();
  var tsel = $(".za-tt"); tsel.value = titlePref();
  tsel.addEventListener("change", function(){ try{ localStorage.setItem("zaraHub.title", tsel.value); }catch(err){} if(conv) line("sys", "اللقب يتطبّق من المحادثة الجاية"); });
  $(".za-vt").addEventListener("click", function(e){
    var b = e.target.closest("button"); if(!b) return;
    try{ localStorage.setItem("zaraHub.voice", b.dataset.v); }catch(err){}
    paintVoice();
    if(conv && convMode === "voice"){ endConv(); line("sys", "تغيّر الصوت. اضغط المايك عشان تكمل بالصوت الجديد"); }
  });
  $(".za-end").addEventListener("click", function(){ endConv(); });
  $(".za-f").addEventListener("submit", function(e){
    e.preventDefault();
    var v = input.value.trim(); if(!v) return;
    input.value = "";
    if(conv && convMode === "voice"){ line("me", v); try{ conv.sendUserMessage(v); }catch(err){ line("sys", "ما انرسلت، حاول مرة ثانية"); } return; }
    send(v);
  });
  // تظهر البطاقة فقط بعد دخول الموظف، وتبقى في أعلى قسم المهام
  setInterval(function(){
    var ok = !!(A() && A().me());
    mount();
    panel.style.display = ok ? "block" : "none";
    panel.classList.toggle("admin", ok && /^أدمن/.test(A().me().role || ""));
    if(ok){ var nm = (A().me().name || "").split(" ")[0], hi = $(".za-hi"), want = "هلا " + (titlePref() ? titlePref() + " " : "") + nm + "، وش نضيف لمهامك؟"; var sumNow = JSON.stringify((A().summary && A().summary()) || {}); if(hi.firstChild === null || hi.firstChild.nodeValue !== want || hi.dataset.sum !== sumNow) hi.innerHTML = ""; if(!hi.firstChild){ hi.appendChild(document.createTextNode(want)); var sm = document.createElement("small"); var sum = A().summary && A().summary(); sm.textContent = sum ? ("اليوم عندك " + (sum.today === 0 ? "ولا مهمة" : sum.today === 1 ? "مهمة وحدة" : sum.today === 2 ? "مهمتين" : sum.today + " مهام") + (sum.late ? " · متأخر " + sum.late : "") + (sum.next ? " · «" + sum.next.title + "» باقي " + sum.next.left : "")) : "اضغط المايك وتكلّم، وأعطيك خيارات تنقر عليها"; hi.dataset.sum = JSON.stringify(sum || {}); hi.appendChild(sm); } }
    if(!ok && conv) endConv();
  }, 1500);
})();
