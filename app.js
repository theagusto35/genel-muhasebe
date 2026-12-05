"use strict";
(() => {
  // ================= yardımcılar =================
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (n) => {
    if (n === "" || n == null) return "";
    const frac = Math.abs(n % 1) > 1e-9;
    return n.toLocaleString("tr-TR", { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 });
  };
  const todayStr = (offset = 0) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* depolama kapalı */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* yok say */ } },
  };

  // ================= simgeler =================
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    program: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    cards: '<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/>',
    tests: '<path d="M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2"/><rect x="8" y="2.5" width="8" height="3.5" rx="1"/><path d="M8.5 13l2.5 2.5 4.5-5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    theme: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    ledger: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 8v13M4 8h16"/>',
    repeat: '<path d="M4 11a7 7 0 0 1 12.5-4.3L19 9M19 4v5h-5"/><path d="M20 13a7 7 0 0 1-12.5 4.3L5 15M5 20v-5h5"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    scale: '<path d="M12 4v16M6 20h12M5 7h14M7 7l-3 6a3 3 0 0 0 6 0zM17 7l-3 6a3 3 0 0 0 6 0z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  };
  const ic = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  // ================= şifre çözme =================
  let KEY = null, DATA = null, VAULT = null;
  async function deriveKey(pw, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  }
  const decryptWith = (key, iv, ct) => crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(iv) }, key, b64(ct));
  const openVault = async (key) => JSON.parse(new TextDecoder().decode(await decryptWith(key, VAULT.iv, VAULT.ct)));
  async function tryRemembered() {
    const raw = store.get("gm_key"); if (!raw) return false;
    try {
      const key = await crypto.subtle.importKey("raw", b64(raw), "AES-GCM", true, ["decrypt"]);
      DATA = await openVault(key); KEY = key; return true;
    } catch { store.del("gm_key"); return false; }
  }

  // ================= durum =================
  const S = Object.assign({ done: {}, goals: {}, leitner: {}, tests: {}, guide: false }, store.get("gm_state", {}));
  const save = () => store.set("gm_state", S);
  const INTERVAL = { 1: 1, 2: 3, 3: 7 };
  const WEEKS = { 1: [1, 7], 2: [8, 14], 3: [15, 21], 4: [22, 30] };
  const REVIEW_TEST = { 7: 0, 21: 2, 29: 3 }, DAY_TEST = { 14: 1 }, WEEK_TEST = { 1: 0, 2: 1, 3: 2, 4: 3 };

  // ================= tema =================
  function applyTheme() {
    const t = store.get("gm_theme", null) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = t;
    $('meta[name="theme-color"]').setAttribute("content", t === "dark" ? "#0F1011" : "#2A2D31");
  }
  applyTheme();

  // ================= veri yardımcıları =================
  const dayById = (n) => DATA.days.find((d) => d.no === n);
  const reviewById = (n) => DATA.reviews.find((r) => r.no === n);
  const planOf = (n) => DATA.plan.find((p) => p[0] === n);
  const weekOf = (n) => +Object.keys(WEEKS).find((w) => n >= WEEKS[w][0] && n <= WEEKS[w][1]);
  const doneCount = () => DATA.plan.filter(([n]) => S.done[n]).length;
  const nextDay = () => { for (const [n] of DATA.plan) if (!S.done[n]) return n; return null; };
  const weekDone = (w) => { const [a, b] = WEEKS[w]; let c = 0; for (let i = a; i <= b; i++) if (S.done[i]) c++; return [c, b - a + 1]; };
  function allCards() {
    const out = [];
    DATA.days.forEach((d) => d.cards.forEach((c, i) => out.push({ id: `d${d.no}-${i}`, day: d.no, week: d.week, q: c[0], a: c[1] })));
    return out;
  }
  function dueCards() {
    const today = todayStr(), unlocked = nextDay() || 30;
    return allCards().filter((c) => { const L = S.leitner[c.id]; return L ? L.due <= today : c.day <= unlocked; });
  }
  const dayTitle = (n) => { const d = dayById(n) || reviewById(n); return d ? d.title : n === 30 ? "Final Denemesi" : planOf(n)[2]; };

  // ================= kabuk: başlık, yol, sekmeler =================
  const view = $("#view");
  const TABS = { home: ["home", "Ana Sayfa"], program: ["program", "Program"], cards: ["cards", "Kartlar"], tests: ["tests", "Testler"], menu: ["menu", "Menü"] };
  document.querySelectorAll(".tab").forEach((b) => {
    const [i, l] = TABS[b.dataset.tab]; b.innerHTML = ic(i) + l;
    b.onclick = () => go("#" + b.dataset.tab);
  });
  $("#backBtn").innerHTML = ic("back"); $("#themeBtn").innerHTML = ic("theme");
  $("#themeBtn").onclick = () => { store.set("gm_theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark"); applyTheme(); };
  let PARENT = "#home";
  $("#backBtn").onclick = () => go(PARENT);
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

  // trail: [[etiket, hash], ...] — son öğe bulunulan sayfadır
  function shell(tab, title, trail = []) {
    document.querySelectorAll(".tab").forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle("active", on); b.setAttribute("aria-current", on ? "page" : "false"); });
    $("#title").textContent = title; document.title = title + " · Genel Muhasebe";
    const full = [["Ana Sayfa", "#home"], ...trail];
    const deep = trail.length > 0;
    $("#backBtn").classList.toggle("hidden", !deep);
    PARENT = deep ? full[full.length - 2][1] : "#home";
    $("#crumbs").innerHTML = deep ? full.map(([l, h], i) => i === full.length - 1 ? `<span class="cur">${esc(l)}</span>` : `<a href="${h}">${esc(l)}</a><span class="sep">›</span>`).join("") : "";
    requestAnimationFrame(() => document.documentElement.style.setProperty("--top-h", $("#topbar").offsetHeight + "px"));
  }

  function route() {
    if (!DATA) return;
    const [r, arg] = (location.hash.slice(1) || "home").split("/");
    window.scrollTo(0, 0);
    const map = { home, program, week: () => weekView(+arg), day: () => dayView(+arg), cards, study: () => studyView(arg),
      tests, test: () => testIntro(+arg), menu, glossary, thp, mevzuat, howto };
    (map[r] || home)();
    bindGo();
  }
  addEventListener("hashchange", route);
  function bindGo(root = view) {
    root.querySelectorAll("[data-go]").forEach((el) => (el.onclick = (e) => { if (el.disabled) return; e.preventDefault(); go(el.dataset.go); }));
  }

  // ================= ANA SAYFA =================
  function greet() { const h = new Date().getHours(); return h < 6 ? "İyi geceler" : h < 12 ? "Günaydın" : h < 18 ? "İyi günler" : "İyi akşamlar"; }
  function home() {
    shell("home", "Ana Sayfa");
    const done = doneCount(), nx = nextDay(), due = dueCards().length;
    const dateStr = new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
    const ticks = DATA.plan.map(([n]) => `<i class="${S.done[n] ? "on" : n === nx ? "next" : ""} ${[8, 15, 22].includes(n) ? "wk" : ""}" title="Gün ${n}"></i>`).join("");
    const cont = nx
      ? `<button class="continue" data-go="#day/${nx}"><div class="t"><small>${done ? "Kaldığınız yerden devam edin" : "Başlamak için ilk günü açın"} · Gün ${nx}</small><b>${esc(dayTitle(nx))}</b></div><span class="go">${ic("arrow")}</span></button>`
      : `<button class="continue" data-go="#tests"><div class="t"><small>30 günün hepsini tamamladınız</small><b>Test sonuçlarınızı görün</b></div><span class="go">${ic("arrow")}</span></button>`;
    const wk = nx ? weekOf(nx) : 4, wt = WEEK_TEST[wk], wtRes = S.tests[wt];
    view.innerHTML = `
      <div class="hello"><h2>${greet()}</h2><p>${dateStr.charAt(0).toLocaleUpperCase("tr") + dateStr.slice(1)}</p></div>
      <section class="taccount" aria-label="İlerleme">
        <div class="tname">Program defteri</div>
        <div class="tcols">
          <div class="tcol"><div class="side">Borç · tamamlanan</div><div class="big">${done}</div><div class="unit">gün</div></div>
          <div class="tcol"><div class="side">Alacak · kalan</div><div class="big">${30 - done}</div><div class="unit">gün</div></div>
        </div>
        <div class="ticks" aria-hidden="true">${ticks}</div>
        <div class="weeklegend" aria-hidden="true"><span>1. hafta</span><span>2. hafta</span><span>3. hafta</span><span>4. hafta</span></div>
      </section>
      ${cont}
      <h3 class="section-t">Bugün</h3>
      <div class="rows">
        <button class="rowlink" data-go="#study/due" ${due ? "" : "disabled"}>${ic("repeat")}<div class="t">Kart tekrarı<small>${due ? `${due} kart sizi bekliyor` : "Bugünlük tekrar edilecek kart kalmadı"}</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" data-go="#test/${wt}">${ic("tests")}<div class="t">${esc(DATA.tests[wt].title)}<small>${wtRes ? `En iyi sonucunuz: ${wtRes.best.correct}/${DATA.tests[wt].qs.length}` : "Haftanın sonunda çözün"}</small></div><span class="chev">${ic("chev")}</span></button>
      </div>
      <h3 class="section-t">Haftalar</h3>
      <div class="rows">${[1, 2, 3, 4].map((w) => { const [c, t] = weekDone(w); return `
        <button class="rowlink week" data-go="#week/${w}"><span class="wn">${w}</span><div class="t"><b>${["Temeller", "Dönen varlıklar", "Duran varlıklar ve borçlar", "Özkaynaklar ve dönem sonu"][w - 1]}</b><small>${c}/${t} gün tamamlandı</small><div class="bar wbar"><i style="width:${(c / t) * 100}%"></i></div></div><span class="chev">${ic("chev")}</span></button>`; }).join("")}
      </div>
      <h3 class="section-t">Hızlı erişim</h3>
      <div class="quick">
        <button data-go="#glossary">${ic("book")}<div><b>Kısaltmalar</b><small>KDV, VUK, THP…</small></div></button>
        <button data-go="#thp">${ic("ledger")}<div><b>Hesap planı</b><small>Kod veya ad ile ara</small></div></button>
        <button data-go="#mevzuat">${ic("scale")}<div><b>2026 rakamları</b><small>Hadler ve oranlar</small></div></button>
        <button data-go="#howto">${ic("info")}<div><b>Nasıl çalışılır?</b><small>Yöntem ve rehber</small></div></button>
      </div>
      <p class="footer-note">Kaybolursanız alttaki <b>Ana Sayfa</b> düğmesi sizi her zaman buraya getirir.</p>`;
    if (!S.guide) setTimeout(showGuide, 300);
  }

  // ================= karşılama rehberi =================
  const GUIDE = [
    ["program", "Her gün bir konu", "Ana sayfadaki koyu düğme sizi o günün konusuna götürür. Konuyu okuyun, kartları çözün, en altta <b>Günü tamamladım</b>'a dokunun."],
    ["cards", "Kartlar kendini tekrar eder", "Kartın cevabını görmek için ona dokunun. <b>Bildim</b> derseniz kart daha seyrek, <b>Bilemedim</b> derseniz ertesi gün yeniden gelir."],
    ["tests", "Haftayı testle bitirin", "Her haftanın sonunda bir test, 30. günde final denemesi var. Her cevaptan sonra açıklamayı okuyun."],
    ["home", "Yolunuzu kaybetmeyin", "Üstteki satır nerede olduğunuzu gösterir, ona dokunarak geri dönebilirsiniz. Alttaki <b>Ana Sayfa</b> sizi her zaman başlangıca getirir."],
  ];
  function showGuide(step = 0) {
    const ov = $("#overlay"), [i, t, p] = GUIDE[step], last = step === GUIDE.length - 1;
    ov.classList.remove("hidden");
    ov.innerHTML = `<div class="guide" role="dialog" aria-modal="true" aria-labelledby="gt">
      <div class="pic">${ic(i).replace('class="i"', 'class="i" style="width:46px;height:46px;stroke:var(--amber)"')}</div>
      <div class="dots">${GUIDE.map((_, k) => `<i class="${k === step ? "on" : ""}"></i>`).join("")}</div>
      <h3 id="gt">${t}</h3><p>${p}</p>
      <div class="row"><button class="btn" id="gSkip">${last ? "Geri" : "Atla"}</button><button class="btn amber" id="gNext">${last ? "Başlayalım" : "İleri"}</button></div></div>`;
    const close = () => { ov.classList.add("hidden"); ov.innerHTML = ""; S.guide = true; save(); };
    $("#gNext").onclick = () => (last ? close() : showGuide(step + 1));
    $("#gSkip").onclick = () => (last ? showGuide(step - 1) : close());
    $("#gNext").focus();
  }

  // ================= PROGRAM =================
  function program() {
    shell("program", "Program", [["Program", "#program"]]);
    const nx = nextDay();
    view.innerHTML = [1, 2, 3, 4].map((w) => {
      const [a, b] = WEEKS[w], [c, t] = weekDone(w);
      let rows = "";
      for (let n = a; n <= b; n++) rows += dayRow(n, nx);
      return `<h3 class="section-t">${w}. hafta<small>${c}/${t} gün tamamlandı</small></h3><div class="rows">${rows}</div>`;
    }).join("");
  }
  function dayRow(n, nx) {
    const p = planOf(n), special = /TEKRAR|FİNAL/.test(p[2]);
    const tag = S.done[n] ? `<span class="tag green">Tamamlandı</span>` : n === nx ? `<span class="tag amber">Sıradaki</span>` : special ? `<span class="tag">Test</span>` : "";
    return `<button class="rowlink" data-go="#day/${n}"><span class="daynum ${S.done[n] ? "done" : n === nx ? "next" : ""}">${S.done[n] ? ic("check") : n}</span>
      <div class="t">${esc(dayTitle(n))}<small>Gün ${n}</small></div>${tag}</button>`;
  }
  function weekView(w) {
    if (!WEEKS[w]) return program();
    shell("program", `${w}. Hafta`, [["Program", "#program"], [`${w}. hafta`, `#week/${w}`]]);
    const [a, b] = WEEKS[w], [c, t] = weekDone(w), nx = nextDay();
    let rows = ""; for (let n = a; n <= b; n++) rows += dayRow(n, nx);
    view.innerHTML = `<div class="sheet"><b class="serif" style="font-size:20px">${["Temeller", "Dönen varlıklar", "Duran varlıklar ve borçlar", "Özkaynaklar ve dönem sonu"][w - 1]}</b>
      <p class="hint">${c}/${t} gün tamamlandı</p><div class="bar"><i style="width:${(c / t) * 100}%"></i></div></div>
      <h3 class="section-t">Günler</h3><div class="rows">${rows}</div>
      <h3 class="section-t">Bu hafta için</h3>
      <div class="rows">
        <button class="rowlink" data-go="#study/w${w}">${ic("cards")}<div class="t">Haftanın kartlarını tekrar et<small>${allCards().filter((x) => x.week === w).length} kart</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" data-go="#test/${WEEK_TEST[w]}">${ic("tests")}<div class="t">${esc(DATA.tests[WEEK_TEST[w]].title)}<small>${DATA.tests[WEEK_TEST[w]].qs.length} soru</small></div><span class="chev">${ic("chev")}</span></button>
      </div>`;
  }

  // ================= GÜN =================
  function blocksHtml(blocks) {
    let hi = 0;
    return blocks.map(([k, v]) => {
      if (k === "h") return `<h3 id="h${hi++}">${v}</h3>`;
      if (k === "p") return `<p>${v}</p>`;
      if (k === "bullets") return `<ul>${v.map((x) => `<li>${x}</li>`).join("")}</ul>`;
      if (k === "note") return `<div class="note">${v}</div>`;
      if (k === "warn") return `<div class="warn">${v}</div>`;
      if (k === "formula") return `<div class="formula">${v}</div>`;
      if (k === "steps") return `<ol class="steps">${v.map((x) => `<li>${x}</li>`).join("")}</ol>`;
      if (k === "table") return `<div class="tbl-wrap"><table><thead><tr>${v.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${v.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      if (k === "journal") {
        let tb = 0, ta = 0;
        const rows = v.rows.map(([s, acc, amt]) => {
          if (s === "B") { tb += amt; return `<tr><td>${acc}</td><td class="n">${fmt(amt)}</td><td class="n"></td></tr>`; }
          ta += amt; return `<tr><td class="cr">${acc}</td><td class="n"></td><td class="n">${fmt(amt)}</td></tr>`;
        }).join("");
        return `<div class="journal"><div class="jt">${v.title}</div><table><thead><tr><th>Hesap</th><th class="n">Borç</th><th class="n">Alacak</th></tr></thead><tbody>${rows}<tr class="tot"><td>Toplam</td><td class="n">${fmt(tb)}</td><td class="n">${fmt(ta)}</td></tr></tbody></table></div>`;
      }
      return "";
    }).join("");
  }
  const flipHtml = (q, a, big) => `<div class="flip ${big ? "big" : ""}" role="button" tabindex="0" aria-label="Kartı çevir"><div class="flip-inner">
      <div class="face front"><span class="lbl">Soru</span><div class="q">${q}</div></div>
      <div class="face back"><span class="lbl">Cevap</span><div class="a">${a}</div></div></div></div>`;
  function bindFlips(root = view) {
    root.querySelectorAll(".flip").forEach((f) => {
      const inner = f.querySelector(".flip-inner"), h = Math.max(f.querySelector(".front").scrollHeight, f.querySelector(".back").scrollHeight);
      inner.style.minHeight = Math.max(h, f.classList.contains("big") ? 320 : 120) + "px";
      const t = () => f.classList.toggle("on");
      f.onclick = t; f.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); t(); } };
    });
  }
  function dayFoot(n) {
    return `<div class="dayfoot">
      <button class="btn ${S.done[n] ? "" : "amber"} block" id="doneBtn">${S.done[n] ? ic("check") + " Tamamlandı · geri almak için dokunun" : "Günü tamamladım"}</button>
      <div class="pager">
        <button class="btn" ${n <= 1 ? "disabled" : ""} data-go="#day/${n - 1}">${ic("back")}<span>Gün ${n - 1}</span></button>
        <button class="btn" ${n >= 30 ? "disabled" : ""} data-go="#day/${n + 1}"><span>Gün ${n + 1}</span>${ic("chev")}</button>
      </div></div>`;
  }
  function bindDone(n) {
    $("#doneBtn").onclick = () => {
      S.done[n] = !S.done[n]; save();
      if (S.done[n] && n < 30) go(`#day/${n + 1}`); else route();
    };
  }
  function jumpBar(items) {
    return `<div class="jump" id="jump">${items.map(([id, l], i) => `<button data-j="${id}" class="${i ? "" : "on"}">${l}</button>`).join("")}</div>`;
  }
  function bindJump() {
    const bar = $("#jump"); if (!bar) return;
    bar.querySelectorAll("button").forEach((b) => (b.onclick = () => {
      const el = document.getElementById(b.dataset.j);
      const off = $("#topbar").offsetHeight + bar.offsetHeight + 8;
      window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - off, behavior: "smooth" });
    }));
    const ids = [...bar.querySelectorAll("button")].map((b) => b.dataset.j);
    const onScroll = () => {
      const off = $("#topbar").offsetHeight + bar.offsetHeight + 40; let cur = ids[0];
      ids.forEach((id) => { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top - off <= 0) cur = id; });
      bar.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.j === cur));
    };
    window.onscroll = onScroll;
  }

  function dayView(n) {
    window.onscroll = null;
    if (!(n >= 1 && n <= 30)) return program();
    const w = weekOf(n);
    shell("program", `Gün ${n}`, [["Program", "#program"], [`${w}. hafta`, `#week/${w}`], [`Gün ${n}`, `#day/${n}`]]);
    const d = dayById(n);
    if (d) {
      view.innerHTML = `<div class="dayhead"><div class="meta">${w}. hafta · yaklaşık ${esc(d.sure)}</div><h2>${d.title}</h2></div>
        ${jumpBar([["s-goal", "Hedefler"], ["s-body", "Konu"], ["s-cards", `Kartlar (${d.cards.length})`], ["s-task", "Görev"]])}
        <div class="goals" id="s-goal"><div class="gt">Bugünün hedefleri</div>${d.hedef.map((h, i) => `<label><input type="checkbox" data-g="${n}-${i}" ${S.goals[`${n}-${i}`] ? "checked" : ""}><span>${h}</span></label>`).join("")}</div>
        <div class="content" id="s-body">${blocksHtml(d.blocks)}</div>
        <h3 class="section-t" id="s-cards">Çalışma kartları<small>Cevabı görmek için karta dokunun.</small></h3>
        <div class="cardgrid">${d.cards.map((c) => flipHtml(c[0], c[1])).join("")}</div>
        <h3 class="section-t" id="s-task">Mini görev</h3><div class="task">${d.gorev}</div>
        ${DAY_TEST[n] != null ? `<button class="btn primary block" style="margin-top:14px" data-go="#test/${DAY_TEST[n]}">${esc(DATA.tests[DAY_TEST[n]].title)}ni çöz</button>` : ""}
        ${dayFoot(n)}`;
      view.querySelectorAll("[data-g]").forEach((c) => (c.onchange = () => { S.goals[c.dataset.g] = c.checked; save(); }));
      bindFlips(); bindDone(n); bindJump(); return;
    }
    const r = reviewById(n);
    if (r) {
      const ti = REVIEW_TEST[n];
      view.innerHTML = `<div class="dayhead"><div class="meta">${w}. hafta · tekrar günü · yaklaşık 120 dakika</div><h2>${esc(r.title)}</h2></div>
        <h3 class="section-t">Bugünün planı</h3><ol class="steps">${r.plan.map((x) => `<li>${x}</li>`).join("")}</ol>
        <h3 class="section-t">Haftanın özeti<small>Bunları bilmeden ilerlemeyin.</small></h3>
        <div class="content"><ul>${r.summary.map((s) => `<li>${s}</li>`).join("")}</ul></div>
        <div class="rows" style="margin-top:14px">
          <button class="rowlink" data-go="#study/w${r.week}">${ic("cards")}<div class="t">${r.week}. haftanın kartlarını tekrar et</div><span class="chev">${ic("chev")}</span></button>
          <button class="rowlink" data-go="#test/${ti}">${ic("tests")}<div class="t">${esc(DATA.tests[ti].title)}ni çöz<small>${DATA.tests[ti].qs.length} soru · ${DATA.tests[ti].minutes} dakika</small></div><span class="chev">${ic("chev")}</span></button>
        </div>${dayFoot(n)}`;
      bindDone(n); return;
    }
    view.innerHTML = `<div class="dayhead"><div class="meta">4. hafta · son gün</div><h2>Final Denemesi</h2></div>
      <div class="content"><p>Gerçek sınav koşullarını taklit edin: bildirimleri kapatın, süre tutun, notlara bakmayın. 30 soru, 50 dakika.</p></div>
      <div class="tbl-wrap"><table><thead><tr><th>Doğru</th><th>Değerlendirme</th><th>Ne yapmalı?</th></tr></thead><tbody>
      <tr><td>27-30</td><td>Hazırsınız</td><td>Haftada bir test çözerek seviyenizi koruyun.</td></tr>
      <tr><td>22-26</td><td>İyi</td><td>Yanlış yaptığınız konuların gününü yeniden okuyun.</td></tr>
      <tr><td>15-21</td><td>Orta</td><td>3. ve 4. haftayı 7 günlük hızlı tekrarla yeniden çalışın.</td></tr>
      <tr><td>0-14</td><td>Temel eksik</td><td>Programın ikinci turunu yapın.</td></tr></tbody></table></div>
      <button class="btn primary block" data-go="#test/4">Final denemesine başla</button>${dayFoot(30)}`;
    bindDone(30);
  }

  // ================= KARTLAR =================
  function cards() {
    shell("cards", "Kartlar", [["Kartlar", "#cards"]]);
    const all = allCards(), bx = { 0: 0, 1: 0, 2: 0, 3: 0 };
    all.forEach((c) => { const L = S.leitner[c.id]; bx[L ? L.box : 0]++; });
    const due = dueCards().length;
    view.innerHTML = `
      <div class="sheet"><div class="boxes"><div><b>${bx[0]}</b><span>Yeni</span></div><div><b>${bx[1]}</b><span>Her gün</span></div><div><b>${bx[2]}</b><span>3 günde bir</span></div><div><b>${bx[3]}</b><span>Haftada bir</span></div></div></div>
      <button class="btn amber block" style="margin-top:12px" data-go="#study/due" ${due ? "" : "disabled"}>${due ? `Bugünün tekrarına başla · ${due} kart` : "Bugünlük tekrar tamam"}</button>
      <p class="hint">Bugünün tekrarı, vakti gelen kartları ve açtığınız günlerin yeni kartlarını içerir.</p>
      <h3 class="section-t">Haftaya göre çalış</h3>
      <div class="rows">${[1, 2, 3, 4].map((w) => `<button class="rowlink" data-go="#study/w${w}"><span class="daynum">${w}</span><div class="t">${w}. haftanın kartları<small>${all.filter((c) => c.week === w).length} kart</small></div><span class="chev">${ic("chev")}</span></button>`).join("")}
        <button class="rowlink" data-go="#study/all"><span class="daynum">∑</span><div class="t">Tüm kartlar, karışık<small>${all.length} kart</small></div><span class="chev">${ic("chev")}</span></button></div>
      <p class="footer-note">Bildiğiniz kart bir üst kutuya geçer ve daha seyrek gelir. Bilemediğiniz kart en sık tekrar edilen kutuya döner.</p>`;
  }
  function studyView(mode) {
    const label = mode === "due" ? "Bugünün tekrarı" : mode && mode[0] === "w" ? `${mode.slice(1)}. hafta kartları` : "Tüm kartlar";
    shell("cards", label, [["Kartlar", "#cards"], [label, location.hash]]);
    let deck = mode === "due" ? dueCards() : mode && mode[0] === "w" ? allCards().filter((c) => c.week === +mode.slice(1)) : allCards();
    deck = deck.sort(() => Math.random() - 0.5);
    if (!deck.length) { view.innerHTML = `<div class="sheet">Şu an tekrar edilecek kart yok. Yeni bir günü tamamlayın ya da haftaya göre çalışın.</div><button class="btn block" style="margin-top:12px" data-go="#cards">Kartlara dön</button>`; return; }
    let i = 0, known = 0, again = 0; const requeued = new Set();
    const show = () => {
      if (i >= deck.length) {
        view.innerHTML = `<div class="sheet center"><p class="muted" style="margin:0">Tekrar bitti</p><div class="score">${known}</div><p>kartı bildiniz${again ? `, ${again} kart yeniden sorulacak` : ""}.</p></div>
          <div class="row" style="margin-top:12px"><button class="btn" data-go="#cards">Kartlara dön</button><button class="btn amber" data-go="#home">Ana sayfa</button></div>`;
        bindGo(); return;
      }
      const c = deck[i];
      view.innerHTML = `<div class="bar"><i style="width:${(i / deck.length) * 100}%"></i></div>
        <p class="hint">${i + 1} / ${deck.length} · Gün ${c.day}: ${esc(dayTitle(c.day))}</p>${flipHtml(c.q, c.a, true)}
        <p class="hint center">Cevabı düşünün, sonra karta dokunup kontrol edin.</p>
        <div class="row"><button class="btn bad" id="no">Bilemedim</button><button class="btn good" id="yes">Bildim</button></div>`;
      bindFlips();
      const grade = (ok) => {
        const L = S.leitner[c.id] || { box: 0 };
        if (ok) { const box = Math.min(3, (L.box || 0) + 1); S.leitner[c.id] = { box, due: todayStr(INTERVAL[box]) }; known++; }
        else { S.leitner[c.id] = { box: 1, due: todayStr(0) }; again++; if (!requeued.has(c.id)) { requeued.add(c.id); deck.push(c); } }
        save(); i++; show();
      };
      $("#yes").onclick = () => grade(true); $("#no").onclick = () => grade(false);
    };
    show();
  }

  // ================= TESTLER =================
  function tests() {
    shell("tests", "Testler", [["Testler", "#tests"]]);
    view.innerHTML = `<div class="rows">${DATA.tests.map((t, i) => {
      const r = S.tests[i];
      return `<button class="rowlink" data-go="#test/${i}"><span class="daynum ${r ? "done" : ""}">${i < 4 ? i + 1 : "F"}</span>
        <div class="t">${esc(t.title)}<small>${t.qs.length} soru · ${t.minutes} dakika</small></div>
        ${r ? `<span class="tag ${r.best.pct >= 80 ? "green" : ""}">${r.best.correct}/${t.qs.length}</span>` : `<span class="chev">${ic("chev")}</span>`}</button>`;
    }).join("")}</div><p class="footer-note">Her sorudan sonra doğru cevap ve açıklaması görünür.</p>`;
  }
  function testIntro(idx) {
    const T = DATA.tests[idx]; if (!T) return tests();
    shell("tests", T.title, [["Testler", "#tests"], [T.title, `#test/${idx}`]]);
    const r = S.tests[idx];
    view.innerHTML = `<div class="sheet"><h2 class="serif" style="margin:0 0 6px;font-size:24px">${esc(T.title)}</h2>
      <p class="muted" style="margin:0">${T.qs.length} soru · önerilen süre ${T.minutes} dakika</p>
      ${r ? `<p style="margin:12px 0 0">En iyi sonucunuz <b>${r.best.correct}/${T.qs.length}</b> · son denemeniz ${r.last.correct}/${T.qs.length}</p>` : ""}</div>
      <ol class="steps"><li>Her soruda bir şık seçin.</li><li>Doğru cevap ve açıklaması hemen görünür.</li><li>Sonunda yanlışlarınızı tek ekranda görürsünüz.</li></ol>
      <button class="btn amber block" id="startT">${r ? "Yeniden çöz" : "Teste başla"}</button>`;
    $("#startT").onclick = () => runTest(idx);
  }
  function runTest(idx) {
    const T = DATA.tests[idx], L = "ABCD"; let i = 0; const answers = [];
    const show = () => {
      if (i >= T.qs.length) return finish();
      const q = T.qs[i];
      view.innerHTML = `<div class="bar"><i style="width:${(i / T.qs.length) * 100}%"></i></div><p class="hint">Soru ${i + 1} / ${T.qs.length}</p>
        <div class="qtext">${q.q}</div>
        ${q.o.map((o, j) => `<button class="opt" data-j="${j}"><span class="k">${L[j]}</span><span>${o}</span></button>`).join("")}<div id="exp"></div>`;
      view.querySelectorAll(".opt").forEach((b) => (b.onclick = () => {
        const j = +b.dataset.j; answers[i] = j;
        view.querySelectorAll(".opt").forEach((x, k) => { x.disabled = true; if (k === q.a) x.classList.add("right"); });
        if (j !== q.a) b.classList.add("wrong");
        $("#exp").innerHTML = `<div class="explain"><b>${j === q.a ? "Doğru." : `Doğru cevap ${L[q.a]}.`}</b> ${q.e}</div>
          <button class="btn primary block" id="nextQ">${i + 1 < T.qs.length ? "Sonraki soru" : "Sonucu göster"}</button>`;
        $("#nextQ").onclick = () => { i++; show(); scrollTo(0, 0); };
        $("#nextQ").scrollIntoView({ behavior: "smooth", block: "center" });
      }));
    };
    const finish = () => {
      const correct = answers.filter((a, k) => a === T.qs[k].a).length, pct = Math.round((correct / T.qs.length) * 100), prev = S.tests[idx];
      S.tests[idx] = { last: { correct, pct, date: todayStr() }, best: !prev || pct > prev.best.pct ? { correct, pct } : prev.best }; save();
      const wrong = T.qs.map((q, k) => ({ q, k })).filter(({ q, k }) => answers[k] !== q.a);
      view.innerHTML = `<div class="sheet center"><p class="muted" style="margin:0">${esc(T.title)}</p><div class="score">${correct}/${T.qs.length}</div><p style="margin:0">%${pct} başarı</p></div>
        ${wrong.length ? `<h3 class="section-t">Yanlışlarınız<small>Açıklamaları okuyup ilgili günü tekrar edin.</small></h3>` + wrong.map(({ q, k }) => `<div class="sheet"><p class="hint" style="margin-top:0">Soru ${k + 1}</p><p style="margin:0 0 8px"><b>${q.q}</b></p>
          <p style="margin:0">Cevabınız: ${L[answers[k]]}) ${q.o[answers[k]]}<br>Doğru cevap: <b>${L[q.a]}) ${q.o[q.a]}</b></p><div class="explain">${q.e}</div></div>`).join("") : `<div class="sheet" style="margin-top:12px">Hiç yanlışınız yok.</div>`}
        <div class="row" style="margin-top:14px"><button class="btn" data-go="#tests">Testler</button><button class="btn amber" data-go="#home">Ana sayfa</button></div>`;
      bindGo();
    };
    show();
  }

  // ================= MENÜ ve başvuru sayfaları =================
  function menu() {
    shell("menu", "Menü", [["Menü", "#menu"]]);
    view.innerHTML = `<div class="rows">
        <button class="rowlink" data-go="#howto">${ic("info")}<div class="t">Nasıl çalışılır?<small>Yöntem, Leitner kutusu, rehber</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" data-go="#glossary">${ic("book")}<div class="t">Kısaltmalar sözlüğü<small>${DATA.glossary.length} kısaltma</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" data-go="#thp">${ic("ledger")}<div class="t">Tekdüzen Hesap Planı<small>Hesap kodları, aranabilir</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" data-go="#mevzuat">${ic("scale")}<div class="t">2026 güncel rakamlar<small>Hadler, oranlar ve dayanakları</small></div><span class="chev">${ic("chev")}</span></button>
        <button class="rowlink" id="pdfBtn">${ic("download")}<div class="t">PDF'i indir<small>Çalışma dosyasının tamamı, yazdırmak için</small></div></button>
      </div>
      <h3 class="section-t">Ayarlar</h3>
      <div class="rows">
        <button class="rowlink" id="guideBtn">${ic("home")}<div class="t">Karşılama rehberini yeniden göster</div></button>
        <button class="rowlink" id="resetBtn">${ic("reset")}<div class="t">İlerlemeyi sıfırla<small>Tamamlanan günler, kart kutuları ve test sonuçları silinir</small></div></button>
        <button class="rowlink" id="logoutBtn">${ic("lock")}<div class="t">Bu cihazda şifreyi unut<small>Bir sonraki açılışta şifre sorulur</small></div></button>
      </div>
      <p class="footer-note">Mevzuat bilgileri 05.12.2026 itibarıyla güncellenmiştir. İlerlemeniz yalnızca bu cihazda saklanır.</p>`;
    $("#pdfBtn").onclick = downloadPdf;
    $("#guideBtn").onclick = () => showGuide(0);
    $("#resetBtn").onclick = () => armed("#resetBtn", "Silmek için tekrar dokunun", () => { S.done = {}; S.goals = {}; S.leitner = {}; S.tests = {}; save(); go("#home"); });
    $("#logoutBtn").onclick = () => { store.del("gm_key"); location.reload(); };
  }
  function armed(sel, msg, fn) { // tarayıcı diyaloğu yerine iki dokunuşlu onay
    const el = $(sel);
    if (el.dataset.armed) return fn();
    el.dataset.armed = "1"; el.querySelector("small").textContent = msg; el.style.background = "var(--red-soft)";
    setTimeout(() => { if (el.isConnected && el.dataset.armed) route(); }, 4000);
  }
  async function downloadPdf() {
    const s = $("#pdfBtn small"); s.textContent = "Hazırlanıyor…";
    try {
      const enc = await (await fetch("pdf.enc")).json();
      const url = URL.createObjectURL(new Blob([await decryptWith(KEY, enc.iv, enc.ct)], { type: "application/pdf" }));
      const a = document.createElement("a"); a.href = url; a.download = "Genel Muhasebe 30 Gunluk Maraton.pdf"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000); s.textContent = "İndirildi. Açılmadıysa yeniden dokunun.";
    } catch { s.textContent = "PDF indirilemedi. Bağlantınızı kontrol edip yeniden dokunun."; }
  }
  function searchTable(rows, ph, k1, k2) {
    view.innerHTML = `<input class="search" id="q" placeholder="${ph}" type="search" aria-label="${ph}"><div id="res"></div>`;
    const draw = (f = "") => {
      const fl = f.toLocaleLowerCase("tr"), hit = rows.filter(([a, b]) => (a + " " + b).toLocaleLowerCase("tr").includes(fl));
      $("#res").innerHTML = hit.length ? `<div class="tbl-wrap"><table><thead><tr><th>${k1}</th><th>${k2}</th></tr></thead><tbody>${hit.map(([a, b]) => `<tr><td><b>${esc(a)}</b></td><td>${esc(b)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="hint">“${esc(f)}” için sonuç yok. Daha kısa bir kelime deneyin.</p>`;
    };
    draw(); $("#q").oninput = (e) => draw(e.target.value);
  }
  function glossary() { shell("menu", "Kısaltmalar", [["Menü", "#menu"], ["Kısaltmalar", "#glossary"]]); searchTable(DATA.glossary, "Kısaltma ara (ör. KDV)", "Kısaltma", "Açılımı"); }
  function thp() { shell("menu", "Hesap Planı", [["Menü", "#menu"], ["Hesap planı", "#thp"]]); searchTable(DATA.thp, "Kod veya hesap adı ara", "Kod", "Hesap adı"); $("#res").insertAdjacentHTML("beforebegin", `<p class="hint">(−) işaretli hesaplar düzenleyici hesaplardır, bağlı oldukları grubun tersine çalışır.</p>`); }
  function mevzuat() {
    shell("menu", "2026 Rakamları", [["Menü", "#menu"], ["2026 rakamları", "#mevzuat"]]);
    view.innerHTML = `<p class="muted" style="margin-top:0">Programda kullanılan güncel hadler ve oranlar. Sınavdan önce son bir kez kontrol etmeniz önerilir.</p><div class="rows">` +
      DATA.mevzuat.map((r) => `<div class="rowlink" style="cursor:default;display:block"><b>${r[0]}</b><p style="margin:4px 0 2px" class="serif">${r[1]}</p><small class="muted">Dayanak: ${r[2]} · Gün ${esc(r[3])}</small></div>`).join("") +
      `</div><div class="warn">Bordro, stopaj ve kur örneklerindeki tutarlar konuyu öğretmek için seçilmiş örnek rakamlardır.</div>`;
  }
  function howto() {
    shell("menu", "Nasıl Çalışılır?", [["Menü", "#menu"], ["Nasıl çalışılır?", "#howto"]]);
    view.innerHTML = `<div class="content">
      <p>Program 30 günde Genel Muhasebe'yi temel kavramlardan dönem sonu kapanışına kadar götürür. Günde 1,5-2 saat yeterlidir.</p>
      <h3>Bir günün akışı</h3><ol class="steps"><li>Dünkü kartları tekrar edin.</li><li>Günün hedeflerini okuyun.</li><li>Konuyu ve yevmiye kayıtlarını inceleyin.</li><li>Kayıtları kapatıp kendiniz yazın.</li><li>Günün kartlarını çözün.</li><li>Mini görevi yapın ve günü tamamlayın.</li></ol>
      <h3>Neden bu yöntem?</h3><ul>
      <li><b>Aktif hatırlama:</b> Kaydı kapatıp kendiniz yazdığınızda bilgi kalıcı olur.</li>
      <li><b>Aralıklı tekrar:</b> Kartlar 1, 3 ve 7 gün arayla otomatik olarak karşınıza çıkar.</li>
      <li><b>Yanlışlardan öğrenme:</b> Testten sonra yanlışlarınızın açıklamalarını mutlaka okuyun.</li>
      <li><b>Muhasebe bir dildir:</b> "Neden borç, neden alacak?" diye sorun. 3. gündeki altın kural tablosu programın anahtarıdır.</li></ul>
      <h3>Kart kutuları</h3><div class="tbl-wrap"><table><thead><tr><th>Kutu</th><th>Hangi kartlar?</th><th>Sıklık</th></tr></thead><tbody>
      <tr><td>1</td><td>Yeni ve bilinemeyen kartlar</td><td>Her gün</td></tr><tr><td>2</td><td>Bir kez bilinenler</td><td>3 günde bir</td></tr><tr><td>3</td><td>Üst üste bilinenler</td><td>Haftada bir</td></tr></tbody></table></div>
      <div class="note"><b>Ana ekrana ekleyin:</b> iPhone'da Safari'de Paylaş → Ana Ekrana Ekle. Android'de Chrome menüsü → Ana ekrana ekle. Bir kez açtıktan sonra internetsiz de çalışır.</div></div>
      <button class="btn block" id="g2">Karşılama rehberini göster</button>`;
    $("#g2").onclick = () => showGuide(0);
  }

  // ================= başlat =================
  async function start() {
    try { VAULT = await (await fetch("data.enc", { cache: "no-cache" })).json(); }
    catch { $("#lock").classList.remove("hidden"); $("#lockErr").textContent = "İçerik yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin."; return; }
    if (await tryRemembered()) return enter();
    $("#lock").classList.remove("hidden"); $("#pw").focus();
    $("#lockForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#unlockBtn"); btn.disabled = true; btn.textContent = "Açılıyor…"; $("#lockErr").textContent = "";
      try {
        const key = await deriveKey($("#pw").value, b64(VAULT.salt), VAULT.iter);
        DATA = await openVault(key); KEY = key;
        if ($("#remember").checked) store.set("gm_key", toB64(await crypto.subtle.exportKey("raw", key)));
        enter();
      } catch { $("#lockErr").textContent = "Şifre hatalı. Büyük-küçük harflere ve tirelere dikkat ederek yeniden deneyin."; btn.disabled = false; btn.textContent = "Giriş yap"; }
    };
  }
  function enter() { $("#lock").classList.add("hidden"); $("#app").classList.remove("hidden"); route(); }
  if ("serviceWorker" in navigator) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded && store.get("gm_sw", 0) !== 2) { reloaded = true; store.set("gm_sw", 2); location.reload(); } });
  }
  start();
})();
