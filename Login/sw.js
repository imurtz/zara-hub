/* بوابة زارة للموظفين: خدمة الخلفية لتنبيهات الجوال (لا تحفظ الصفحات ولا تعترض أي طلب) */
self.addEventListener("install", function(){ self.skipWaiting(); });
self.addEventListener("activate", function(e){ e.waitUntil(self.clients.claim()); });

function parse(e){
  var p = {}; try{ p = e.data ? e.data.json() : {}; }catch(x){ try{ p = { data: { title: "بوابة زارة", body: e.data.text() } }; }catch(y){} }
  var d = p.data || p || {}, n = p.notification || {};
  return { title: d.title || n.title || "بوابة زارة", body: d.body || n.body || "", url: d.url || "/Login/", tag: d.tag || ("z-" + Date.now()), now: d.now === "1" };
}
var IOS = /iPhone|iPad|iPod/i.test(self.navigator && self.navigator.userAgent || "");

self.addEventListener("push", function(e){
  var m = parse(e);
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list){
    var shown = list.filter(function(c){ return c.visibilityState === "visible" && c.focused && c.url.indexOf("/Login/") > -1; });
    // البوابة مفتوحة قدامه: بطاقة التنبيه داخل الصفحة تكفي (آيفون يشترط إظهار الإشعار دائماً)
    if(shown.length && !IOS){ shown.forEach(function(c){ c.postMessage({ type: "zpush", msg: m }); }); return; }
    return self.registration.showNotification(m.title, { body: m.body, tag: m.tag, renotify: true, requireInteraction: true, icon: "/assets/pwa/icon-192.png",
      badge: "/assets/pwa/icon-192.png", dir: "rtl", lang: "ar", vibrate: m.now ? [300, 120, 300, 120, 600] : [200, 100, 200], data: { url: m.url } });
  }));
});

self.addEventListener("notificationclick", function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || "/Login/";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list){
    var c = list.find(function(x){ return x.url.indexOf("/Login/") > -1; });
    if(c){ c.postMessage({ type: "zopen", url: url }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
