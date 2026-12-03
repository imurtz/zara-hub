// واتساب ويب: لما تفتح «معلومات المجتمع» أو «معلومات القناة» يلتقط سطر العدد فقط (بدون أي رسائل) ويحفظه
(function () {
  const AR = "٠١٢٣٤٥٦٧٨٩", KEY = { "1": "c1", "2": "c2", "3": "c3", "١": "c1", "٢": "c2", "٣": "c3" };
  const num = (s) => +String(s).replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[,٬\s]/g, "");
  let lastSaved = "";
  function scan() {
    const main = document.querySelector("#main header"); if (!main) return;
    // العنوان مع الإيموجي (واتساب يرسم 1️⃣ كصورة فنقرأ alt و title)
    const title = ((main.innerText || "").split("\n")[0] + " " + [...main.querySelectorAll("span[title]")].map((x) => x.getAttribute("title")).join(" ") + " " + [...main.querySelectorAll("img[alt]")].map((x) => x.alt).join(" ")).replace(/[\u200e\u200f\u2066-\u2069]/g, "");
    const text = (document.body.innerText || "").replace(/[‎‏⁦-⁩؜]/g, "");
    let id = "", n = null;
    if (/مجتمع العوامية/.test(title)) {
      const d = title.match(/[1-3١-٣]/); const m = text.match(/([\d٠-٩,٬]+)\s*(?:community members|عضوًا في المجتمع|عضو في المجتمع|أعضاء المجتمع)/i);
      if (d && m) { id = KEY[d[0]]; n = num(m[1]); }
    } else if (/جمعية العوامية الخيرية/.test(title) && /Channel info|معلومات القناة/.test(text)) {
      const m = text.match(/([\d٠-٩,٬]+)\s*(?:followers|متابعًا|متابع)/i); if (m) { id = "channel"; n = num(m[1]); }
    }
    if (!id || !(n > 0)) return;
    const sig = id + ":" + n; if (sig === lastSaved) return; lastSaved = sig;
    chrome.storage.local.get(["wa"], ({ wa = {} }) => { wa[id] = { n, t: Date.now() }; chrome.storage.local.set({ wa }); });
    const tip = document.createElement("div"); tip.textContent = "زارة: انحفظ " + ({ channel: "القناة", c1: "مجتمع 1", c2: "مجتمع 2", c3: "مجتمع 3" })[id] + " — " + n.toLocaleString("en-US");
    tip.style.cssText = "position:fixed;bottom:18px;left:18px;z-index:99999;background:#324C4B;color:#fff;padding:10px 16px;border-radius:12px;font:14px Tahoma,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)";
    document.body.appendChild(tip); setTimeout(() => tip.remove(), 3500);
  }
  setInterval(scan, 2500);
})();
