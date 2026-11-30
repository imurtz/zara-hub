/* انتقالات بصور المناسبات (للنماذج التجريبية v3/v4):
   [data-fx="float"]  صور مناسبات تطفو حول العنوان وتتحرك بأعماق مختلفة مع النزول
   [data-fx="river"]  نهر صور: صفّان يمشيان عكس بعض مع النزول
   [data-fx="grow"]   صورة تكبر من بطاقة صغيرة لين تملأ الشاشة، وفوقها عبارة
   الصور: منشورات المناسبات الحقيقية من حساب الجمعية + صور أخبارها من موقعها */
(function(){
  var W = "https://zara-cv.murtada-ud.workers.dev";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var clamp = function(v){ return Math.max(0, Math.min(1, v)); };
  var esc = function(t){ return String(t == null ? "" : t).replace(/[&<>"]/g, function(c){ return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var css = '' +
    '[data-fx="float"]{position:absolute; inset:0; pointer-events:none; z-index:0;}' +
    '[data-fx="float"] img{position:absolute; width:clamp(110px, 13vw, 210px); aspect-ratio:4 / 5; object-fit:cover; border-radius:18px; box-shadow:0 24px 50px rgba(20,28,27,.22); border:5px solid #fff; opacity:0; transition:opacity 1.2s ease; will-change:transform;}' +
    '[data-fx="float"] img.on{opacity:1;}' +
    '[data-fx="float"] img:nth-child(1){top:14%; left:4%; --r:-8deg;}' +
    '[data-fx="float"] img:nth-child(2){top:58%; left:13%; --r:6deg; width:clamp(90px, 10vw, 160px);}' +
    '[data-fx="float"] img:nth-child(3){top:8%; left:24%; --r:4deg; width:clamp(80px, 8vw, 130px);}' +
    '[data-fx="float"] img:nth-child(4){top:66%; left:33%; --r:-5deg; width:clamp(90px, 9vw, 150px);}' +
    '[data-fx="float"] img:nth-child(5){top:12%; right:4%; --r:7deg; width:clamp(80px, 8vw, 130px);}' +
    '[data-fx="float"] img:nth-child(6){bottom:8%; right:6%; --r:-6deg; width:clamp(80px, 8vw, 130px);}' +
    '@media (max-width:820px){ [data-fx="float"] img{width:84px !important; border-width:3px; border-radius:12px;} [data-fx="float"] img:nth-child(3), [data-fx="float"] img:nth-child(4){display:none;} [data-fx="float"] img:nth-child(1){top:12%; left:3%;} [data-fx="float"] img:nth-child(2){top:auto; bottom:10%; left:4%;} [data-fx="float"] img:nth-child(5){top:auto; bottom:22%; right:auto; left:30%;} [data-fx="float"] img:nth-child(6){bottom:6%; right:auto; left:52%;} }' +
    '[data-fx="river"]{position:relative; overflow:hidden; padding:90px 0; display:flex; flex-direction:column; gap:18px;}' +
    '[data-fx="river"] .fx-row{display:flex; gap:18px; width:max-content; will-change:transform;}' +
    '[data-fx="river"] .fx-row img{width:clamp(150px, 16vw, 250px); aspect-ratio:4 / 5; object-fit:cover; border-radius:22px; flex:none; box-shadow:0 18px 40px rgba(20,28,27,.16); background:#E6EEED;}' +
    '[data-fx="river"] .fx-row.b img{aspect-ratio:16 / 11; width:clamp(200px, 22vw, 340px);}' +
    '[data-fx="river"] .fx-cap{position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; z-index:2;}' +
    '[data-fx="river"] .fx-cap span{background:rgba(255,255,255,.92); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px); color:#141C1B; border-radius:999px; padding:16px 30px; font-size:clamp(18px, 2.2vw, 28px); font-weight:600; box-shadow:0 20px 50px rgba(20,28,27,.2); text-align:center;}' +
    '[data-fx="grow"]{position:relative; height:240vh;}' +
    '[data-fx="grow"] .fx-st{position:sticky; top:0; height:100vh; height:100svh; display:flex; align-items:center; justify-content:center; overflow:hidden;}' +
    '[data-fx="grow"] .fx-fr{position:relative; width:34vw; height:46vh; border-radius:30px; overflow:hidden; will-change:width, height; box-shadow:0 40px 90px rgba(0,0,0,.3);}' +
    '[data-fx="grow"] .fx-fr img{position:absolute; inset:0; width:100%; height:100%; object-fit:cover; transform:scale(1.15); will-change:transform;}' +
    '[data-fx="grow"] .fx-fr::after{content:""; position:absolute; inset:0; background:linear-gradient(180deg, rgba(20,28,27,.1), rgba(20,28,27,.65)); opacity:var(--o, 0);}' +
    '[data-fx="grow"] .fx-tx{position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#fff; z-index:2; padding:0 24px; opacity:0; transform:translateY(30px); will-change:opacity, transform;}' +
    '[data-fx="grow"] .fx-tx b{font-size:clamp(40px, 7vw, 104px); font-weight:800; line-height:1.1; letter-spacing:-1px;}' +
    '[data-fx="grow"] .fx-tx span{font-size:clamp(17px, 2vw, 24px); margin-top:14px; opacity:.9;}' +
    '[data-fx="grow"] .fx-mini{position:absolute; width:clamp(70px, 9vw, 140px); aspect-ratio:4 / 5; object-fit:cover; border-radius:16px; border:4px solid #fff; box-shadow:0 20px 40px rgba(0,0,0,.25); will-change:transform, opacity;}' +
    '@media (max-width:820px){ [data-fx="grow"] .fx-fr{width:62vw; height:40vh;} }';
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var floats = [], rivers = [], grows = [];
  function img(p, cls){ return '<img src="' + esc(p.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer"' + (cls ? ' class="' + cls + '"' : '') + ' />'; }
  function fill(occ, news){
    if(!occ.length) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-fx="float"]'), function(el){
      el.innerHTML = occ.slice(0, 6).map(function(p){ return img(p); }).join("");
      Array.prototype.forEach.call(el.children, function(im, i){ im.dataset.d = [.35, .7, .2, .55, .45, .9][i] || .5; setTimeout(function(){ im.classList.add("on"); }, 200 + i * 140); });
      floats.push(el);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-fx="river"]'), function(el){
      var a = occ.concat(occ).slice(0, 14), b = (news.length >= 4 ? news : occ).concat(news.length >= 4 ? news : occ).slice(0, 12);
      var cap = el.getAttribute("data-cap") || "";
      el.innerHTML = '<div class="fx-row a">' + a.map(function(p){ return img(p); }).join("") + '</div><div class="fx-row b">' + b.map(function(p){ return img(p); }).join("") + '</div>' + (cap ? '<div class="fx-cap"><span>' + esc(cap) + '</span></div>' : '');
      rivers.push(el);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-fx="grow"]'), function(el){
      var hero = (news[0] || occ[0]), minis = occ.slice(0, 4);
      el.innerHTML = '<div class="fx-st">' + minis.map(function(p, i){ return img(p, "fx-mini"); }).join("") + '<div class="fx-fr">' + img(hero) + '</div><div class="fx-tx"><b>' + esc(el.getAttribute("data-title") || "") + '</b><span>' + esc(el.getAttribute("data-sub") || "") + '</span></div></div>';
      var ms = el.querySelectorAll(".fx-mini"), pos = [[-.36, -.28], [.34, -.3], [-.32, .3], [.36, .26]];
      Array.prototype.forEach.call(ms, function(m, i){ m.dataset.x = pos[i][0]; m.dataset.y = pos[i][1]; m.style.left = "50%"; m.style.top = "50%"; });
      grows.push(el);
    });
    tick();
  }
  var ticking = false;
  function tick(){ if(!ticking){ ticking = true; requestAnimationFrame(frame); } }
  function frame(){
    ticking = false; var vh = innerHeight, vw = innerWidth;
    floats.forEach(function(el){
      var r = el.getBoundingClientRect(), k = reduce ? 0 : clamp(-r.top / vh);
      Array.prototype.forEach.call(el.children, function(im){ var d = +im.dataset.d; im.style.transform = "translateY(" + (-k * vh * d) + "px) rotate(var(--r)) scale(" + (1 - k * .15) + ")"; im.style.opacity = im.classList.contains("on") ? (1 - k * 1.1) : 0; });
    });
    rivers.forEach(function(el){
      var r = el.getBoundingClientRect(), k = reduce ? .5 : clamp((vh - r.top) / (vh + r.height));
      var a = el.querySelector(".fx-row.a"), b = el.querySelector(".fx-row.b"); if(!a) return;
      var ma = Math.max(0, a.scrollWidth - vw), mb = Math.max(0, b.scrollWidth - vw);
      a.style.transform = "translateX(" + (k * ma - ma * .1) + "px)";
      b.style.transform = "translateX(" + ((1 - k) * mb - mb * .1) + "px)";
    });
    grows.forEach(function(el){
      var r = el.getBoundingClientRect(), k = reduce ? 1 : clamp(-r.top / (el.offsetHeight - vh));
      var e = 1 - Math.pow(1 - clamp(k / .7), 3), fr = el.querySelector(".fx-fr"), tx = el.querySelector(".fx-tx"); if(!fr) return;
      var w0 = vw <= 820 ? .62 : .34, h0 = vw <= 820 ? .40 : .46;
      fr.style.width = ((w0 + (1 - w0) * e) * 100) + "vw"; fr.style.height = ((h0 + (1 - h0) * e) * 100) + (CSS.supports("height", "1svh") ? "svh" : "vh");
      fr.style.borderRadius = (30 * (1 - e)) + "px"; fr.style.setProperty("--o", e);
      fr.querySelector("img").style.transform = "scale(" + (1.15 - e * .15) + ")";
      var t = clamp((k - .55) / .25); tx.style.opacity = t; tx.style.transform = "translateY(" + (30 * (1 - t)) + "px)";
      Array.prototype.forEach.call(el.querySelectorAll(".fx-mini"), function(m, i){ var x = +m.dataset.x, y = +m.dataset.y, s = 1 + e * 1.4; m.style.transform = "translate(-50%, -50%) translate(" + (x * vw * s) + "px, " + (y * vh * s) + "px) rotate(" + ((i % 2 ? 1 : -1) * (6 + e * 10)) + "deg)"; m.style.opacity = 1 - e; });
    });
  }
  addEventListener("scroll", tick, { passive: true }); addEventListener("resize", tick);
  Promise.all([
    fetch(W + "/api/ig/feed").then(function(r){ return r.json(); }).catch(function(){ return {}; }),
    fetch(W + "/api/awamia").then(function(r){ return r.json(); }).catch(function(){ return {}; })
  ]).then(function(res){
    var f = res[0] || {}, a = res[1] || {};
    var occ = (f.posts || []).filter(function(p){ return p.img && p.type && p.type !== "condolence"; });
    var news = (a.news || []).filter(function(n){ return n.img; });
    fill(occ, news);
  });
})();
