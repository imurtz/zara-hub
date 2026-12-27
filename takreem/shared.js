/* دعوات حفل التكريم — أدوات مشتركة بين صفحة الضيف (/takreem/) ولوحة الإرسال (/takreem/manage/) */
(function(w){
  "use strict";
  var T = w.Takreem = {
    EV: "mafatih2",
    KEY: "AIzaSyBPos-QSrnK_x5HS742FJkNJVhXwGdq8j8",
    BASE: "https://firestore.googleapis.com/v1/projects/awamia-zara/databases/(default)/documents/",
    LINK: "https://gzara.org/takreem/?k=",
    START: "2027-01-08T19:00:00+03:00",
    OVER: "2027-01-09T00:00:00+03:00",
    VENUE: "قاعة الحوراء للمناسبات",
    CARD: "/takreem/card.jpg"
  };
  T.esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  T.full = function(g){ return ((g.title ? g.title + " " : "") + (g.name || "")).trim(); };

  // ===== المفتاح: أسنانه ورأسه من رمز الضيف، فما يتشابه مفتاحان =====
  T.keySvg = function(token, id){
    var h = 2166136261, s = String(token || "zara"), i, r = [];
    for(i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    for(i = 0; i < 9; i++){ h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; r.push(h); }
    var teeth = "", x = 66;
    for(i = 0; i < 5; i++){ var d = 9 + (r[i] % 4) * 5; teeth += '<rect x="' + x + '" y="' + (22 + i * 13) + '" width="' + d + '" height="9.5" rx="2"/>'; }
    var bows = [
      '<path fill-rule="evenodd" d="M60 122a36 36 0 1 1 0 72 36 36 0 0 1 0-72zm0 17a19 19 0 1 0 0 38 19 19 0 0 0 0-38z"/>',
      '<path fill-rule="evenodd" d="M60 120l38 38-38 38-38-38zm0 23l-15 15 15 15 15-15z"/>',
      '<path fill-rule="evenodd" d="M42 122h36a18 18 0 0 1 18 18v36a18 18 0 0 1-18 18H42a18 18 0 0 1-18-18v-36a18 18 0 0 1 18-18zm5 17a7 7 0 0 0-7 7v24a7 7 0 0 0 7 7h26a7 7 0 0 0 7-7v-24a7 7 0 0 0-7-7z"/>',
      '<path fill-rule="evenodd" d="M60 120c12 0 18 7 18 16 9-2 18 5 18 16s-8 18-18 17c0 12-8 25-18 25s-18-13-18-25c-10 1-18-6-18-17s9-18 18-16c0-9 6-16 18-16zm0 24a13 13 0 1 0 0 26 13 13 0 0 0 0-26z"/>'
    ];
    var gid = "kg" + (id || "0");
    return '<svg viewBox="0 0 120 204" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FBD987"/><stop offset=".5" stop-color="#F3B52F"/><stop offset="1" stop-color="#C98A1C"/></linearGradient></defs>' +
      '<g fill="url(#' + gid + ')"><rect x="54" y="10" width="13" height="116" rx="5"/>' + teeth + '<rect x="45" y="106" width="31" height="9" rx="3"/>' + bows[r[6] % bows.length] + '</g></svg>';
  };

  // ===== بطاقة الدعوة: التصميم المعتمد ومكتوب عليه اللقب والاسم مكان السطر المنقّط =====
  var bg = null;
  function loadBg(){ return bg || (bg = new Promise(function(ok, no){ var i = new Image(); i.onload = function(){ ok(i); }; i.onerror = function(){ bg = null; no(new Error("card")); }; i.src = T.CARD; })); }
  T.card = function(g){
    var F = '"IBM Plex Sans Arabic", Tahoma, sans-serif';
    var fonts = document.fonts ? Promise.all([document.fonts.load('700 40px ' + F, "الاسم"), document.fonts.load('500 40px ' + F, "الاسم")]).catch(function(){}) : Promise.resolve();
    return Promise.all([loadBg(), fonts]).then(function(a){
      var c = document.createElement("canvas"), x = c.getContext("2d"), k = a[0].naturalWidth / 1080;
      c.width = a[0].naturalWidth; c.height = a[0].naturalHeight; x.drawImage(a[0], 0, 0); x.scale(k, k);
      x.fillStyle = "#fff"; x.fillRect(140, 572, 706, 72); x.fillRect(845, 626, 5, 5);
      x.direction = "rtl"; x.textAlign = "right"; x.textBaseline = "alphabetic";
      var t = g.title || "", n = g.name || "", size = 44, wt, wn, gap;
      function m(sz){ x.font = "500 " + sz + "px " + F; wt = t ? x.measureText(t).width : 0; x.font = "700 " + sz + "px " + F; wn = x.measureText(n).width; gap = t ? sz * .3 : 0; return wt + wn + gap; }
      while(size > 26 && m(size) > 690) size--;
      if(m(size) <= 690){
        x.font = "500 " + size + "px " + F; x.fillStyle = "#A87B4F"; x.fillText(t, 842, 625);
        x.font = "700 " + size + "px " + F; x.fillStyle = "#17504F"; x.fillText(n, 842 - wt - gap, 625);
      } else { // اسم طويل جداً: اللقب فوق والاسم تحته
        x.font = "500 24px " + F; x.fillStyle = "#A87B4F"; x.fillText(t, 842, 592);
        size = 34; do { x.font = "700 " + size + "px " + F; } while(x.measureText(n).width > 690 && --size > 16);
        x.fillStyle = "#17504F"; x.fillText(n, 842, 634);
      }
      return c;
    });
  };
  T.saveCard = function(g){
    return T.card(g).then(function(c){ return new Promise(function(ok){ c.toBlob(ok, "image/jpeg", .93); }); }).then(function(b){
      var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "دعوة " + T.full(g).replace(/[\\/:*?"<>|()]/g, "") + ".jpg";
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 5000);
    });
  };
})(window);
