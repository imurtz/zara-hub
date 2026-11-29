/* بوابة زارة كتطبيق: الخدمة تمرّر كل شي للشبكة كما هو؛ فقط لو انقطع النت تعرض آخر نسخة محفوظة من الصفحة الرئيسية */
var C = "zara-shell-v1";
self.addEventListener("install", function(e){ e.waitUntil(caches.open(C).then(function(c){ return c.addAll(["/"]); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener("activate", function(e){ e.waitUntil(caches.keys().then(function(ks){ return Promise.all(ks.filter(function(k){ return k !== C; }).map(function(k){ return caches.delete(k); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener("fetch", function(e){
  if(e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(function(){ return caches.match("/"); }));
});
