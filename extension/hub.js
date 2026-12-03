// جسر بين بوابة زارة والإضافة: يعلن عن وجود الإضافة ويسلّم الأرقام المجمّعة للصفحة
(function () {
  const V = chrome.runtime.getManifest().version, O = location.origin;
  const say = (m) => window.postMessage(Object.assign({ zaraExt: 1, v: V }, m), O);
  chrome.runtime.sendMessage({ get: 1 }, (r) => say({ type: "hello", last: r && r.last, pending: r && r.pending }));
  window.addEventListener("message", (e) => {
    if (e.source !== window || !e.data || !e.data.zaraHub) return;
    const d = e.data;
    if (d.type === "run") chrome.runtime.sendMessage({ run: 1, reason: "hub" }, (r) => say({ type: "result", run: r }));
    if (d.type === "ack") chrome.runtime.sendMessage({ ack: d.t });
    if (d.type === "ping") chrome.runtime.sendMessage({ get: 1 }, (r) => say({ type: "hello", last: r && r.last, pending: r && r.pending }));
  });
})();
