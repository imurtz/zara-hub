/* دعوات لقاء أصحاب المفاتيح — أدوات مشتركة بين صفحة الضيف (/takreem/) ولوحة الإرسال (/takreem/manage/) */
(function(w){
  "use strict";
  var T = w.Takreem = {
    EV: "mafatih2",
    KEY: "AIzaSyBPos-QSrnK_x5HS742FJkNJVhXwGdq8j8",
    BASE: "https://firestore.googleapis.com/v1/projects/awamia-zara/databases/(default)/documents/",
    LINK: "https://gzara.org/takreem/?k=",
    START: "2027-01-08T13:30:00+03:00",
    OVER: "2027-01-09T00:00:00+03:00",
    VENUE: "قاعة الحوراء للمناسبات",
    CARD: "/takreem/card.jpg?v=2"
  };
  T.esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  T.full = function(g){ return ((g.title ? g.title + " " : "") + (g.name || "")).trim(); };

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
  T.cardBlob = function(g, type){ return T.card(g).then(function(c){ return new Promise(function(ok, no){ c.toBlob(function(b){ b ? ok(b) : no(new Error("blob")); }, type || "image/jpeg", .93); }); }); };
  T.cardName = function(g){ return "دعوة " + T.full(g).replace(/[\\/:*?"<>|()]/g, "") + ".jpg"; };
  T.saveCard = function(g){
    return T.cardBlob(g).then(function(b){
      var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = T.cardName(g);
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function(){ URL.revokeObjectURL(a.href); }, 5000);
    });
  };
})(window);
