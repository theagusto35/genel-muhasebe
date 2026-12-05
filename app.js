"use strict";
(() => {
  // ---------- yardımcılar ----------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const fmt = (n) => {
    if (n === "" || n == null) return "";
    const isFrac = Math.abs(n % 1) > 1e-9;
    return n.toLocaleString("tr-TR", { minimumFractionDigits: isFrac ? 2 : 0, maximumFractionDigits: 2 });
  };
  const todayStr = (offset = 0) => {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* depolama kapalı olabilir */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* yok say */ } },
  };

  // ---------- şifre çözme ----------
  let KEY = null, DATA = null, VAULT = null;
  async function deriveKey(pw, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base,
      { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  }
  async function decryptWith(key, ivB64, ctB64) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(ivB64) }, key, b64(ctB64));
  }
  async function openVault(key) {
    const plain = await decryptWith(key, VAULT.iv, VAULT.ct);
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function loadVault() {
    const r = await fetch("data.enc", { cache: "no-cache" });
    VAULT = await r.json();
  }
  async function tryRemembered() {
    const raw = store.get("gm_key");
    if (!raw) return false;
    try {
      const key = await crypto.subtle.importKey("raw", b64(raw), "AES-GCM", true, ["decrypt"]);
      DATA = await openVault(key); KEY = key; return true;
    } catch { store.del("gm_key"); return false; }
  }

  // ---------- durum ----------
  const S = store.get("gm_state", { done: {}, goals: {}, leitner: {}, tests: {} });
  const save = () => store.set("gm_state", S);
  const INTERVAL = { 1: 1, 2: 3, 3: 7 };

  // ---------- tema ----------
  function applyTheme() {
    const t = store.get("gm_theme", null) || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = t;
    $('meta[name="theme-color"]').setAttribute("content", t === "dark" ? "#0B0C0D" : "#1E2125");
  }
  applyTheme();
  $("#themeBtn").onclick = () => {
    store.set("gm_theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark"); applyTheme();
  };

  // ---------- veri yardımcıları ----------
  const dayById = (n) => DATA.days.find((d) => d.no === n);
  const reviewById = (n) => DATA.reviews.find((r) => r.no === n);
  const REVIEW_TEST = { 7: 0, 21: 2, 29: 3 };
  const DAY_TEST = { 14: 1 };
  function allCards() {
    const out = [];
    DATA.days.forEach((d) => d.cards.forEach((c, i) => out.push({ id: `d${d.no}-${i}`, day: d.no, week: d.week, q: c[0], a: c[1] })));
    return out;
  }
  const doneCount = () => Object.values(S.done).filter(Boolean).length;
  function nextDay() {
    for (const [no] of DATA.plan) if (!S.done[no]) return no;
    return 30;
  }
  function dueCards() {
    const today = todayStr();
    const unlocked = nextDay();
    return allCards().filter((c) => {
      const L = S.leitner[c.id];
      if (!L) return c.day <= unlocked; // açılmış günlerin yeni kartları
      return L.due <= today;
    });
  }

  // ---------- yönlendirme ----------
  const view = $("#view");
  function setTitle(t, back) {
    $("#title").textContent = t;
    $("#backBtn").classList.toggle("hidden", !back);
  }
  $("#backBtn").onclick = () => history.length > 1 ? history.back() : (location.hash = "#home");
  document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => (location.hash = "#" + b.dataset.tab)));
  function setTab(t) { document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === t)); }

  function route() {
    if (!DATA) return;
    const [r, arg] = (location.hash.slice(1) || "home").split("/");
    window.scrollTo(0, 0);
    const map = { home, plan, day: () => dayView(+arg), cards: () => cardsView(arg), study: () => studyView(arg),
      tests, test: () => testView(+arg), more, glossary, thp, mevzuat, howto };
    (map[r] || home)();
  }
  window.addEventListener("hashchange", route);

  // ---------- ekranlar ----------
  function home() {
    setTab("home"); setTitle("Genel Muhasebe", false);
    const n = nextDay(), p = DATA.plan.find((x) => x[0] === n), done = doneCount();
    const due = dueCards().length;
    const best = Object.values(S.tests).map((t) => t.best);
    view.innerHTML = `
      <div class="card">
        <div class="kicker">İlerleme</div>
        <h2>${done} / 30 gün tamamlandı</h2>
        <div class="progress"><i style="width:${(done / 30) * 100}%"></i></div>
      </div>
      <div class="list-item special" data-go="#day/${n}">
        <div class="num">${String(n).padStart(2, "0")}</div>
        <div class="t"><small>Sıradaki gün · Hafta ${p[1]}</small><b>${esc(p[2])}</b></div><span class="chev">›</span>
      </div>
      <div class="stat-row">
        <div class="stat" data-go="#study/due"><b>${due}</b><span>Bugün tekrar edilecek kart</span></div>
        <div class="stat" data-go="#tests"><b>${best.length ? Math.max(...best.map((b) => b.pct)) + "%" : "–"}</b><span>En iyi test sonucu</span></div>
      </div>
      <button class="btn primary block" data-go="#study/due" ${due ? "" : "disabled"}>Kart tekrarına başla</button>
      <div class="card" style="margin-top:12px">
        <div class="kicker">Günün akışı</div>
        <div class="steps">${["Dünkü kartları tekrar et", "Hedefleri oku", "Anlatımı ve kayıtları incele", "Kayıtları kapatıp kendin yaz", "Kartları çöz", "Mini görevi yap"].map((s, i) => `<div><b>${String(i + 1).padStart(2, "0")}</b>${s}</div>`).join("")}</div>
      </div>`;
    bindGo();
  }

  function plan() {
    setTab("plan"); setTitle("30 Günlük Takvim", false);
    let html = "", w = 0;
    for (const [no, wk, t] of DATA.plan) {
      if (wk !== w) { w = wk; html += `<div class="week-h">Hafta ${wk}</div>`; }
      const special = /TEKRAR|FİNAL/.test(t);
      html += `<div class="list-item ${S.done[no] ? "done" : ""} ${special ? "special" : ""}" data-go="#day/${no}">
        <div class="num">${S.done[no] ? "✓" : String(no).padStart(2, "0")}</div>
        <div class="t"><small>Gün ${no}</small>${esc(t)}</div><span class="chev">›</span></div>`;
    }
    view.innerHTML = html; bindGo();
  }

  function blocksHtml(blocks) {
    return blocks.map(([k, v]) => {
      if (k === "h") return `<h3>${v}</h3>`;
      if (k === "p") return `<p>${v}</p>`;
      if (k === "bullets") return `<ul>${v.map((x) => `<li>${x}</li>`).join("")}</ul>`;
      if (k === "note") return `<div class="note">${v}</div>`;
      if (k === "warn") return `<div class="warn">${v}</div>`;
      if (k === "formula") return `<div class="formula">${v}</div>`;
      if (k === "steps") return `<div class="steps">${v.map((x, i) => `<div><b>${String(i + 1).padStart(2, "0")}</b>${x}</div>`).join("")}</div>`;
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

  function flipHtml(q, a, big) {
    return `<div class="flip ${big ? "big" : ""}"><div class="flip-inner">
      <div class="face front"><span class="lbl">SORU</span><div class="q">${q}</div></div>
      <div class="face back"><span class="lbl">CEVAP</span><div class="a">${a}</div></div></div></div>`;
  }
  function bindFlips(root = view) {
    root.querySelectorAll(".flip").forEach((f) => {
      const fit = () => {
        const fr = f.querySelector(".front"), bk = f.querySelector(".back"), inner = f.querySelector(".flip-inner");
        const h = Math.max(fr.scrollHeight, bk.scrollHeight);
        inner.style.minHeight = Math.max(h, f.classList.contains("big") ? 300 : 110) + "px";
      };
      fit(); f.onclick = () => f.classList.toggle("on");
    });
  }

  function dayHead(no, wk, title, sure) {
    return `<div class="day-head"><div class="no"><small>GÜN</small>${String(no).padStart(2, "0")}</div>
      <div><div class="meta">Hafta ${wk} · Tahmini süre: ${esc(sure)}</div><h2>${title}</h2></div></div>`;
  }
  function doneBtn(no) {
    return `<button class="btn ${S.done[no] ? "" : "primary"} block" id="doneBtn" style="margin-top:16px">${S.done[no] ? "✓ Tamamlandı (geri al)" : "Günü tamamladım"}</button>
      <div class="row" style="margin-top:10px">
        <button class="btn" ${no <= 1 ? "disabled" : ""} data-go="#day/${no - 1}">‹ Önceki gün</button>
        <button class="btn" ${no >= 30 ? "disabled" : ""} data-go="#day/${no + 1}">Sonraki gün ›</button></div>`;
  }
  function bindDone(no) {
    $("#doneBtn").onclick = () => { S.done[no] = !S.done[no]; save(); route(); };
  }

  function dayView(no) {
    setTab("plan"); setTitle(`Gün ${no}`, true);
    const d = dayById(no);
    if (d) {
      view.innerHTML = dayHead(d.no, d.week, d.title, d.sure) +
        `<div class="goals"><div class="kicker">Bugünün hedefleri</div>${d.hedef.map((h, i) => `<label><input type="checkbox" data-g="${no}-${i}" ${S.goals[`${no}-${i}`] ? "checked" : ""}> <span>${h}</span></label>`).join("")}</div>
        <div class="content">${blocksHtml(d.blocks)}</div>
        <div class="sec-label">ÇALIŞMA KARTLARI</div>
        <p class="hint">Cevabı görmek için karta dokunun.</p>
        <div class="mini-cards">${d.cards.map((c) => flipHtml(c[0], c[1])).join("")}</div>
        <div class="sec-label">MİNİ GÖREV</div><div class="task">${d.gorev}</div>
        ${DAY_TEST[no] != null ? `<button class="btn primary block" style="margin-top:16px" data-go="#test/${DAY_TEST[no]}">${esc(DATA.tests[DAY_TEST[no]].title)}ni çöz</button>` : ""}
        ${doneBtn(no)}`;
      view.querySelectorAll("[data-g]").forEach((c) => (c.onchange = () => { S.goals[c.dataset.g] = c.checked; save(); }));
      bindFlips(); bindGo(); bindDone(no); return;
    }
    const r = reviewById(no);
    if (r) {
      const ti = REVIEW_TEST[no];
      view.innerHTML = dayHead(r.no, r.week, r.title, "120 dakika") +
        `<h3>Bugünün planı</h3><div class="steps">${r.plan.map((x, i) => `<div><b>${String(i + 1).padStart(2, "0")}</b>${x}</div>`).join("")}</div>
        <h3>Haftanın özeti</h3><div class="content"><ul>${r.summary.map((s) => `<li>${s}</li>`).join("")}</ul></div>
        <button class="btn block" data-go="#study/w${r.week}">Hafta ${r.week} kartlarını tekrar et</button>
        <button class="btn primary block" style="margin-top:10px" data-go="#test/${ti}">${esc(DATA.tests[ti].title)}ni çöz</button>
        ${doneBtn(no)}`;
      bindGo(); bindDone(no); return;
    }
    if (no === 30) {
      view.innerHTML = dayHead(30, 4, "Final Denemesi", "50 dakika + değerlendirme") +
        `<div class="content"><p>Gerçek sınav koşullarını taklit edin: bildirimleri kapatın, süre tutun, notlara bakmayın. 30 soru, 50 dakika.</p></div>
        <div class="tbl-wrap"><table><thead><tr><th>Doğru</th><th>Değerlendirme</th><th>Ne yapmalı?</th></tr></thead><tbody>
        <tr><td>27-30</td><td>Hazırsınız</td><td>Haftada bir test çözerek seviyenizi koruyun.</td></tr>
        <tr><td>22-26</td><td>İyi</td><td>Yanlış yaptığınız konuların gününü yeniden okuyun.</td></tr>
        <tr><td>15-21</td><td>Orta</td><td>Hafta 3 ve 4'ü 7 günlük hızlı tekrarla yeniden çalışın.</td></tr>
        <tr><td>0-14</td><td>Temel eksik</td><td>Programın ikinci turunu yapın.</td></tr></tbody></table></div>
        <button class="btn primary block" data-go="#test/4">Final denemesine başla</button>${doneBtn(30)}`;
      bindGo(); bindDone(30);
    }
  }

  function cardsView() {
    setTab("cards"); setTitle("Çalışma Kartları", false);
    const all = allCards(), boxes = { 0: 0, 1: 0, 2: 0, 3: 0 };
    all.forEach((c) => { const L = S.leitner[c.id]; boxes[L ? L.box : 0]++; });
    const due = dueCards().length;
    view.innerHTML = `
      <div class="boxes"><div><b>${boxes[0]}</b><span>Yeni</span></div><div><b>${boxes[1]}</b><span>Kutu 1<br>her gün</span></div>
        <div><b>${boxes[2]}</b><span>Kutu 2<br>3 günde bir</span></div><div><b>${boxes[3]}</b><span>Kutu 3<br>haftada bir</span></div></div>
      <button class="btn primary block" data-go="#study/due" ${due ? "" : "disabled"}>Bugünün tekrarı (${due} kart)</button>
      <p class="hint">Bugünün tekrarı; vakti gelen kartları ve tamamladığınız günlerin yeni kartlarını içerir.</p>
      <div class="week-h">Haftaya göre çalış</div>
      ${[1, 2, 3, 4].map((w) => `<div class="list-item" data-go="#study/w${w}"><div class="num">H${w}</div><div class="t">Hafta ${w} kartları<small>${all.filter((c) => c.week === w).length} kart</small></div><span class="chev">›</span></div>`).join("")}
      <div class="list-item" data-go="#study/all"><div class="num">∑</div><div class="t">Tüm kartlar (karışık)<small>${all.length} kart</small></div><span class="chev">›</span></div>
      <div class="footer-note">Bildiğiniz kart bir üst kutuya geçer; bilemediğiniz kart Kutu 1'e döner.</div>`;
    bindGo();
  }

  function studyView(mode) {
    setTab("cards"); setTitle("Kart Tekrarı", true);
    let deck;
    if (mode === "due") deck = dueCards();
    else if (mode && mode[0] === "w") deck = allCards().filter((c) => c.week === +mode.slice(1));
    else deck = allCards();
    deck = deck.sort(() => Math.random() - 0.5);
    let i = 0, known = 0, again = 0;
    const requeued = new Set();
    const show = () => {
      if (i >= deck.length) {
        view.innerHTML = `<div class="card" style="text-align:center"><div class="kicker">Tekrar bitti</div>
          <div class="score">${known}</div><p>kartı bildiniz, ${again} kartı tekrar kutusuna aldınız.</p></div>
          <button class="btn primary block" data-go="#cards">Kartlara dön</button>`;
        bindGo(); return;
      }
      const c = deck[i];
      view.innerHTML = `<p class="hint">${i + 1} / ${deck.length} · Gün ${c.day}</p>${flipHtml(c.q, c.a, true)}
        <p class="hint">Karta dokunup cevabı görün, sonra kendinizi değerlendirin.</p>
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
    if (!deck.length) { view.innerHTML = `<div class="card">Şu an tekrar edilecek kart yok. Yeni bir günü tamamlayın ya da haftaya göre çalışın.</div>`; return; }
    show();
  }

  function tests() {
    setTab("tests"); setTitle("Testler", false);
    view.innerHTML = DATA.tests.map((t, i) => {
      const r = S.tests[i];
      return `<div class="list-item" data-go="#test/${i}"><div class="num">${i < 4 ? "H" + (i + 1) : "F"}</div>
        <div class="t">${esc(t.title)}<small>${t.qs.length} soru · ${t.minutes} dakika</small></div>
        ${r ? `<span class="badge ${r.best.pct >= 80 ? "ok" : ""}">En iyi %${r.best.pct}</span>` : ""}<span class="chev">›</span></div>`;
    }).join("") + `<div class="footer-note">Her soruda cevabınızı verdiğiniz anda doğru şık ve açıklama görünür.</div>`;
    bindGo();
  }

  function testView(idx) {
    setTab("tests");
    const T = DATA.tests[idx]; if (!T) return tests();
    setTitle(T.title, true);
    const L = "ABCD"; let i = 0; const answers = [];
    const show = () => {
      if (i >= T.qs.length) return finish();
      const q = T.qs[i];
      view.innerHTML = `<p class="hint">Soru ${i + 1} / ${T.qs.length}</p><div class="progress"><i style="width:${(i / T.qs.length) * 100}%"></i></div>
        <div class="qtext">${q.q}</div>
        ${q.o.map((o, j) => `<button class="opt" data-j="${j}"><b>${L[j]})</b>${o}</button>`).join("")}
        <div id="exp"></div>`;
      view.querySelectorAll(".opt").forEach((b) => (b.onclick = () => {
        const j = +b.dataset.j; answers[i] = j;
        view.querySelectorAll(".opt").forEach((x, k) => { x.disabled = true; if (k === q.a) x.classList.add("right"); });
        if (j !== q.a) b.classList.add("wrong");
        $("#exp").innerHTML = `<div class="explain"><b>${j === q.a ? "Doğru." : "Doğru cevap " + L[q.a] + "."}</b> ${q.e}</div>
          <button class="btn primary block" id="nextQ">${i + 1 < T.qs.length ? "Sonraki soru" : "Sonucu gör"}</button>`;
        $("#nextQ").onclick = () => { i++; show(); };
        $("#nextQ").scrollIntoView({ behavior: "smooth", block: "center" });
      }));
    };
    const finish = () => {
      const correct = answers.filter((a, k) => a === T.qs[k].a).length, pct = Math.round((correct / T.qs.length) * 100);
      const prev = S.tests[idx];
      S.tests[idx] = { last: { correct, pct, date: todayStr() }, best: !prev || pct > prev.best.pct ? { correct, pct } : prev.best }; save();
      const wrong = T.qs.map((q, k) => ({ q, k })).filter(({ q, k }) => answers[k] !== q.a);
      view.innerHTML = `<div class="card" style="text-align:center"><div class="kicker">${esc(T.title)}</div>
        <div class="score">${correct} / ${T.qs.length}</div><p class="muted">Başarı: %${pct}</p></div>
        ${wrong.length ? `<h3>Yanlışlarınız</h3>` + wrong.map(({ q, k }) => `<div class="card"><div class="kicker">Soru ${k + 1}</div><p><b>${q.q}</b></p>
          <p>Sizin cevabınız: ${L[answers[k]]}) ${q.o[answers[k]]}<br>Doğru cevap: <b>${L[q.a]}) ${q.o[q.a]}</b></p><div class="explain">${q.e}</div></div>`).join("") : `<div class="card">Tebrikler, hiç yanlışınız yok.</div>`}
        <div class="row"><button class="btn" data-go="#tests">Testlere dön</button><button class="btn primary" data-go="#test/${idx}">Yeniden çöz</button></div>`;
      bindGo();
    };
    show();
  }

  function more() {
    setTab("more"); setTitle("Daha fazla", false);
    const items = [["#howto", "Nasıl çalışmalıyım?", "Yöntem ve Leitner kutusu"], ["#glossary", "Kısaltmalar sözlüğü", `${DATA.glossary.length} kısaltma`],
      ["#thp", "Tekdüzen Hesap Planı", "Hesap kodları, aranabilir"], ["#mevzuat", "2026 güncel rakamlar", "Hadler, oranlar ve dayanakları"]];
    view.innerHTML = items.map(([h, t, s]) => `<div class="list-item" data-go="${h}"><div class="t">${t}<small>${s}</small></div><span class="chev">›</span></div>`).join("") +
      `<div class="list-item" id="pdfBtn"><div class="t">PDF'i indir<small>Çalışma dosyasının tamamı (yazdırmak için)</small></div><span class="chev">↓</span></div>
       <div class="list-item" id="resetBtn"><div class="t">İlerlemeyi sıfırla<small>Tamamlanan günler, kart kutuları ve test sonuçları silinir</small></div></div>
       <div class="list-item" id="logoutBtn"><div class="t">Bu cihazda şifreyi unut<small>Bir sonraki açılışta şifre sorulur</small></div></div>
       <div class="footer-note">Mevzuat bilgileri 05.12.2026 itibarıyla güncellenmiştir. İlerlemeniz yalnızca bu cihazda saklanır.</div>`;
    bindGo();
    $("#pdfBtn").onclick = downloadPdf;
    $("#resetBtn").onclick = () => { if (confirmInline("#resetBtn", "Emin misiniz? Tekrar dokunun.")) { S.done = {}; S.goals = {}; S.leitner = {}; S.tests = {}; save(); route(); } };
    $("#logoutBtn").onclick = () => { store.del("gm_key"); location.reload(); };
  }
  // tarayıcı diyaloğu yerine iki dokunuşlu onay
  function confirmInline(sel, msg) {
    const el = $(sel);
    if (el.dataset.armed) return true;
    el.dataset.armed = "1"; el.querySelector("small").textContent = msg; el.style.borderColor = "var(--warn)";
    setTimeout(() => { if (el.isConnected) { delete el.dataset.armed; route(); } }, 4000);
    return false;
  }

  async function downloadPdf() {
    const el = $("#pdfBtn small"); el.textContent = "Hazırlanıyor…";
    try {
      const enc = await (await fetch("pdf.enc")).json();
      const buf = await decryptWith(KEY, enc.iv, enc.ct);
      const url = URL.createObjectURL(new Blob([buf], { type: "application/pdf" }));
      const a = document.createElement("a"); a.href = url; a.download = "Genel Muhasebe 30 Gunluk Maraton.pdf";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      el.textContent = "İndirildi. Açılmadıysa tekrar dokunun.";
    } catch { el.textContent = "PDF açılamadı, bağlantınızı kontrol edip tekrar deneyin."; }
  }

  function glossary() {
    setTab("more"); setTitle("Kısaltmalar", true);
    view.innerHTML = `<input class="search" id="q" placeholder="Ara…" type="search"><div id="res"></div>`;
    const draw = (f = "") => {
      const fl = f.toLocaleLowerCase("tr");
      $("#res").innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>Kısaltma</th><th>Açılımı</th></tr></thead><tbody>${DATA.glossary
        .filter(([k, v]) => (k + " " + v).toLocaleLowerCase("tr").includes(fl)).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("")}</tbody></table></div>`;
    };
    draw(); $("#q").oninput = (e) => draw(e.target.value);
  }
  function thp() {
    setTab("more"); setTitle("Tekdüzen Hesap Planı", true);
    view.innerHTML = `<input class="search" id="q" placeholder="Kod veya hesap adı ara…" type="search"><p class="hint">(−) işaretli hesaplar düzenleyici hesaplardır.</p><div id="res"></div>`;
    const draw = (f = "") => {
      const fl = f.toLocaleLowerCase("tr");
      $("#res").innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>Kod</th><th>Hesap adı</th></tr></thead><tbody>${DATA.thp
        .filter(([k, v]) => (k + " " + v).toLocaleLowerCase("tr").includes(fl)).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("")}</tbody></table></div>`;
    };
    draw(); $("#q").oninput = (e) => draw(e.target.value);
  }
  function mevzuat() {
    setTab("more"); setTitle("2026 Güncel Rakamlar", true);
    view.innerHTML = `<p class="muted">Programda kullanılan güncel hadler ve oranlar. Sınavdan önce son bir kez kontrol etmeniz önerilir.</p>` +
      DATA.mevzuat.map((r) => `<div class="card"><div class="kicker">Gün ${esc(r[3])}</div><b>${r[0]}</b><p style="margin:6px 0">${r[1]}</p><small class="muted">Dayanak: ${r[2]}</small></div>`).join("") +
      `<div class="warn">Bordro, stopaj ve kur örneklerindeki tutarlar konuyu öğretmek için seçilmiş örnek rakamlardır.</div>`;
  }
  function howto() {
    setTab("more"); setTitle("Nasıl çalışmalıyım?", true);
    view.innerHTML = `<div class="content">
      <p>Program 30 günde Genel Muhasebe'yi sıfırdan dönem sonu kapanışına kadar götürür. Günde ortalama 1,5-2 saat yeterlidir.</p>
      <h3>Neden bu yöntem?</h3><ul>
      <li><b>Aktif hatırlama:</b> Kaydı kapatıp kendiniz yazdığınızda bilgi gerçekten kalıcı olur.</li>
      <li><b>Aralıklı tekrar:</b> Kartlar 1, 3 ve 7 gün arayla otomatik olarak karşınıza çıkar.</li>
      <li><b>Yanlış analizi:</b> Testlerden sonra yanlışlarınızın açıklamalarını mutlaka okuyun.</li>
      <li><b>Muhasebe bir dildir:</b> 'Neden borç, neden alacak?' sorusunu sorun. Gün 3'teki altın kural tablosu programın anahtarıdır.</li></ul>
      <h3>Leitner kutusu</h3><div class="tbl-wrap"><table><thead><tr><th>Kutu</th><th>Hangi kartlar?</th><th>Sıklık</th></tr></thead><tbody>
      <tr><td>Kutu 1</td><td>Yeni ve yanlış bilinen kartlar</td><td>Her gün</td></tr><tr><td>Kutu 2</td><td>Bir kez doğru bilinenler</td><td>3 günde bir</td></tr>
      <tr><td>Kutu 3</td><td>Üst üste doğru bilinenler</td><td>Haftada bir</td></tr></tbody></table></div>
      <div class="note"><b>Ana ekrana ekleyin:</b> iPhone'da Safari'de Paylaş → Ana Ekrana Ekle; Android'de Chrome menüsü → Ana ekrana ekle. Bir kez açtıktan sonra internetsiz de çalışır.</div></div>`;
  }

  function bindGo() { view.querySelectorAll("[data-go]").forEach((el) => (el.onclick = () => { if (!el.disabled) location.hash = el.dataset.go; })); }

  // ---------- başlat ----------
  async function start() {
    try { await loadVault(); } catch {
      $("#lock").classList.remove("hidden"); $("#lockErr").textContent = "İçerik yüklenemedi. İnternet bağlantınızı kontrol edin."; return;
    }
    if (await tryRemembered()) return enter();
    $("#lock").classList.remove("hidden");
    $("#lockForm").onsubmit = async (e) => {
      e.preventDefault();
      const btn = $("#unlockBtn"); btn.disabled = true; btn.textContent = "Açılıyor…"; $("#lockErr").textContent = "";
      try {
        const key = await deriveKey($("#pw").value, b64(VAULT.salt), VAULT.iter);
        DATA = await openVault(key); KEY = key;
        if ($("#remember").checked) store.set("gm_key", toB64(await crypto.subtle.exportKey("raw", key)));
        enter();
      } catch { $("#lockErr").textContent = "Şifre hatalı."; btn.disabled = false; btn.textContent = "Giriş"; }
    };
  }
  function enter() {
    $("#lock").classList.add("hidden"); $("#app").classList.remove("hidden"); route();
  }
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  start();
})();
