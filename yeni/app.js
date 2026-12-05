"use strict";
(() => {
  /* =========================================================
     Genel Muhasebe — sınava hazırlık uygulaması
     İçerik ../data.enc içinde şifreli durur; burada yalnızca
     arayüz ve davranış vardır.
     ========================================================= */
  const APP = "gm-study", VER = 1, SKEY = "gm2_state";
  // Gerçek sınav kuralları — tek yerden değiştirilir
  const EXAM = { n: 30, opts: 4, minutes: 50, pass: 60, penalty: 0, perDers: { 1: 7, 2: 8, 3: 8, 4: 7 } };
  const FINAL_DERS = [1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4];

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { /* yok */ } },
  };
  const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  const plain = (html) => String(html).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const DAY = 86400000;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mmss = (s) => `${String(Math.floor(Math.max(0, s) / 60)).padStart(2, "0")}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
  const L = "ABCDE";

  /* ---------- simgeler ---------- */
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    cards: '<rect x="3" y="7" width="14" height="13" rx="2.5"/><path d="M7 4h11.5A2.5 2.5 0 0 1 21 6.5V17"/>',
    notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 16h7"/>',
    test: '<path d="M9 4H6.5A1.5 1.5 0 0 0 5 5.5v14A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-14A1.5 1.5 0 0 0 17.5 4H15"/><rect x="9" y="2.5" width="6" height="3.5" rx="1"/><path d="M8.5 13.5l2.3 2.3 4.7-5"/>',
    stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    vol: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    speak: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    loop: '<path d="M7 8a4 4 0 1 0 0 8c3 0 7-8 10-8a4 4 0 1 1 0 8c-3 0-7-8-10-8z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    play: '<path d="M7 5l12 7-12 7z"/>',
    guide: '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  };
  const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  /* ---------- tema ---------- */
  const root = document.documentElement;
  const isDark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  function applyTheme() {
    const t = ls.get("gm2_theme", null);
    if (t) root.dataset.theme = t; else delete root.dataset.theme;
    const b = $("#themeBtn"); if (b) { b.innerHTML = ic(isDark() ? "sun" : "moon"); b.setAttribute("aria-label", isDark() ? "Açık temaya geç" : "Koyu temaya geç"); }
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

  /* =========================================================
     SES — efektler Web Audio ile üretilir, dosya gerekmez
     ========================================================= */
  const SND = {
    ctx: null, on: ls.get("gm2_sound", true),
    unlock() { if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } } if (this.ctx.state === "suspended") this.ctx.resume(); },
    tone(freq, start, dur, type = "sine", vol = 0.12) {
      const c = this.ctx, t = c.currentTime + start, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
    },
    play(name) {
      if (!this.on) return; this.unlock(); if (!this.ctx) return;
      const T = (f, s, d, ty, v) => this.tone(f, s, d, ty, v);
      ({
        flip: () => T(520, 0, 0.07, "triangle", 0.06),
        know: () => { T(660, 0, 0.12); T(990, 0.08, 0.16); },
        again: () => { T(330, 0, 0.14, "triangle"); T(262, 0.09, 0.18, "triangle"); },
        right: () => { T(784, 0, 0.12); T(1046, 0.09, 0.22); },
        wrong: () => { T(220, 0, 0.22, "sawtooth", 0.05); T(196, 0.12, 0.24, "sawtooth", 0.05); },
        tick: () => T(880, 0, 0.06, "square", 0.04),
        go: () => T(1320, 0, 0.25, "triangle", 0.09),
        finish: () => [523, 659, 784, 1046].forEach((f, i) => T(f, i * 0.11, 0.3, "sine", 0.1)),
        sad: () => [392, 330, 262].forEach((f, i) => T(f, i * 0.14, 0.3, "triangle", 0.08)),
        tap: () => T(700, 0, 0.04, "sine", 0.04),
      })[name]?.();
    },
    set(v) { this.on = v; ls.set("gm2_sound", v); if (v) { this.unlock(); this.play("tap"); } updateSoundBtn(); },
  };
  addEventListener("pointerdown", () => SND.unlock(), { once: true, passive: true });
  function updateSoundBtn() { const b = $("#soundBtn"); if (b) { b.innerHTML = ic(SND.on ? "vol" : "mute"); b.setAttribute("aria-label", SND.on ? "Sesleri kapat" : "Sesleri aç"); b.setAttribute("aria-pressed", String(SND.on)); } }
  // Sesli okuma: tarayıcının Türkçe sesi varsa onu kullanır
  const TTS = {
    ok: "speechSynthesis" in window,
    voice() { const vs = speechSynthesis.getVoices(); return vs.find((v) => /^tr/i.test(v.lang)) || null; },
    speak(text) {
      if (!this.ok) return toast("Bu tarayıcı sesli okumayı desteklemiyor.");
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(plain(text).replace(/\(−\)/g, "eksi").replace(/\//g, " bölü "));
      u.lang = "tr-TR"; const v = this.voice(); if (v) u.voice = v; u.rate = 0.98;
      speechSynthesis.speak(u);
    },
    stop() { if (this.ok) speechSynthesis.cancel(); },
  };
  if (TTS.ok) speechSynthesis.getVoices();

  /* ---------- şifre çözme ---------- */
  let VAULT = null, RAW = null;
  async function deriveKey(pw, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, true, ["decrypt"]);
  }
  const openVault = async (key) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(VAULT.iv) }, key, b64(VAULT.ct))));
  async function tryRemembered() {
    const raw = ls.get("gm_key"); if (!raw) return false;
    try { const key = await crypto.subtle.importKey("raw", b64(raw), "AES-GCM", true, ["decrypt"]); RAW = await openVault(key); return true; }
    catch { ls.del("gm_key"); return false; }
  }

  /* =========================================================
     İÇERİK UYARLAMASI
     ========================================================= */
  const DERS = [
    { id: 1, name: "Temeller", c: "var(--d1)" },
    { id: 2, name: "Dönen Varlıklar", c: "var(--d2)" },
    { id: 3, name: "Duran Varlıklar ve Borçlar", c: "var(--d3)" },
    { id: 4, name: "Özkaynaklar ve Dönem Sonu", c: "var(--d4)" },
  ];
  const dersOf = (id) => DERS.find((d) => d.id === id);
  let C = null;
  function buildContent(raw) {
    const glossary = raw.glossary.filter(([k]) => /^[A-ZÇĞİÖŞÜ]/.test(k));
    const gmap = new Map(glossary.map(([k, v]) => [k, v]));
    const cards = [];
    raw.days.forEach((d) => d.cards.forEach(([q, a, e]) => cards.push({ id: "c" + hash(plain(q)), q, a, e: e || "", ders: d.week, day: d.no, src: sourceOf(q + " " + a, d) })));
    const qs = [], seen = new Set();
    raw.tests.forEach((t, ti) => t.qs.forEach((q, k) => {
      const id = "q" + hash(plain(q.q)); if (seen.has(id)) return; seen.add(id);
      qs.push({ id, q: q.q, o: q.o, a: q.a, e: q.e, ders: ti < 4 ? ti + 1 : FINAL_DERS[k] || 4, from: t.title });
    }));
    return { cards, qs, qmap: new Map(qs.map((q) => [q.id, q])), glossary, gmap };
  }
  function sourceOf(text, d) {
    const t = plain(text), refs = new Set(); const re = /\b(VUK|TTK|KVK)\s+(?:madde\s+)?(\d{2,3})(?=\D|$)/g; let m;
    while ((m = re.exec(t))) refs.add(`${m[1]} md. ${m[2]}`);
    if (/geçici 37/.test(t)) refs.add("VUK geçici md. 37");
    if (/588 Sıra No/.test(t)) refs.add("588 S.N. VUK Genel Tebliği");
    return { name: "Genel Muhasebe 30 Günlük Maraton", part: `Gün ${d.no}: ${plain(d.title)}`, refs: [...refs] };
  }

  /* ---------- kısaltmalar ---------- */
  const rx = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const WB = "A-Za-zÇĞİÖŞÜçğıöşü";
  const termsIn = (text) => { const t = plain(text); return C.glossary.filter(([k]) => new RegExp(`(^|[^${WB}])${rx(k)}(?![${WB}])`).test(t)); };
  function markTerms(html) {
    return String(html).split(/(<[^>]+>)/).map((part) => {
      if (part.startsWith("<")) return part;
      let s = part;
      for (const [k] of C.glossary) s = s.replace(new RegExp(`(^|[^${WB}>\u0001])(${rx(k)})(?![${WB}])`, "g"), (m0, pre, key) => `${pre}\u0001${key}\u0002`);
      return s.replace(/\u0001([^\u0002]+)\u0002/g, (m0, key) => `<span class="term" data-term="${esc(key)}" tabindex="0">${key}</span>`);
    }).join("");
  }
  function showPop(el) {
    const k = el.dataset.term, v = C.gmap.get(k); if (!v) return;
    const pop = $("#pop"); pop.innerHTML = `<b>${esc(k)}</b>: ${esc(v)}`; pop.hidden = false;
    const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    pop.style.left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8) + "px";
    pop.style.top = (r.top - ph - 8 < 8 ? r.bottom + 8 : r.top - ph - 8) + "px";
    clearTimeout(showPop.t); showPop.t = setTimeout(hidePop, 4000);
  }
  const hidePop = () => { const p = $("#pop"); if (p) p.hidden = true; };
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".term");
    if (t) { if (!t.closest(".fc")) { e.stopPropagation(); showPop(t); } return; }
    if (!e.target.closest("#pop")) hidePop();
  }, true);
  addEventListener("scroll", hidePop, { passive: true });

  /* =========================================================
     DURUM
     ========================================================= */
  const fresh = () => ({ v: VER, u: Date.now(), cards: {}, qstats: {}, tests: [], marathon: null, exam: null, tour: false });
  let S = Object.assign(fresh(), ls.get(SKEY, {}));
  function save() { S.u = Date.now(); if (!ls.set(SKEY, S)) toast("İlerleme kaydedilemedi: tarayıcı depolaması kapalı."); }
  const GAPS = [0, 1, 2, 4, 7, 15], LEARNED = 3;
  const cardState = (id) => S.cards[id] || null;
  const isDue = (id) => { const s = cardState(id); return !s || s.due <= Date.now(); };
  const isLearned = (id) => { const s = cardState(id); return !!s && s.b >= LEARNED; };
  function grade(id, ok) {
    const s = S.cards[id] || { b: 0, due: 0, ok: 0, ng: 0 };
    if (ok) { s.b = Math.min(5, s.b + 1); s.ok++; } else { s.b = 0; s.ng++; }
    s.due = s.b === 0 ? Date.now() : today0() + GAPS[s.b] * DAY;
    s.u = Date.now(); S.cards[id] = s; save();
  }
  function noteAnswer(qid, ok) { const s = S.qstats[qid] || { ok: 0, ng: 0 }; ok ? s.ok++ : s.ng++; s.u = Date.now(); S.qstats[qid] = s; }

  /* =========================================================
     KABUK
     ========================================================= */
  const TABS = [["home", "Ana sayfa", "home"], ["cards", "Kartlar", "cards"], ["notes", "Notlar", "notes"], ["test", "Test", "test"], ["stats", "İstatistik", "stats"], ["info", "Bilgi", "info"]];
  const view = $("#view");
  function buildTabs() {
    $("#tabs").innerHTML = TABS.map(([id, l, i]) => `<button class="tab" data-tab="${id}">${ic(i)}<span class="lbl">${l}</span></button>`).join("");
    $$(".tab").forEach((b) => (b.onclick = () => { SND.play("tap"); go("#" + b.dataset.tab); }));
  }
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  function setTab(id) { $$(".tab").forEach((b) => { if (b.dataset.tab === id) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }); }
  let TIMER = null;
  function route() {
    if (!C) return;
    clearInterval(TIMER); TIMER = null; TTS.stop(); $$(".sheet-ov").forEach((o) => o.remove());
    const [r, a, b] = (location.hash.slice(1) || "home").split("/");
    hidePop(); scrollTo(0, 0);
    const map = {
      home, cards: () => cardsView(a), test: () => testRoute(a, b), info,
      notes: soonView("notes", "Notlar", "Ders ders konu özetleri, sözlük ve kaynak listesi bir sonraki adımda eklenecek."),
      stats: soonView("stats", "İstatistik", "Ders başına doğruluk, kutu dağılımı ve test geçmişi son aşamada eklenecek."),
    };
    (map[r] || home)();
  }
  addEventListener("hashchange", route);
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }
  function bindGo(r = view) { $$("[data-go]", r).forEach((el) => (el.onclick = () => { SND.play("tap"); go(el.dataset.go); })); }

  /* ---------- görsel parçalar ---------- */
  function donut(frac, label, size = 190, color = "var(--ink)", big) {
    const sw = size < 120 ? 10 : 16, r = size / 2 - sw, len = 2 * Math.PI * r, show = frac > 0, c = size / 2;
    return `<div class="donut ${size < 120 ? "small" : ""}" style="width:${size}px;height:${size}px" role="img" aria-label="${esc(label || "başarı")} yüzde ${Math.round(frac * 100)}">
      <svg viewBox="0 0 ${size} ${size}"><circle class="track" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${sw}"/>
      ${show ? `<circle class="val" style="stroke:${color}" cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${sw}" stroke-dasharray="${len}" stroke-dashoffset="${len}" data-off="${len * (1 - Math.min(1, frac))}"/>` : ""}</svg>
      <div class="mid"><b>${big ?? "%" + Math.round(frac * 100)}</b>${label ? `<span>${esc(label)}</span>` : ""}</div></div>`;
  }
  const animateDonuts = () => requestAnimationFrame(() => requestAnimationFrame(() => $$(".donut .val").forEach((v) => (v.style.strokeDashoffset = v.dataset.off))));

  /* =========================================================
     ANA SAYFA
     ========================================================= */
  function home() {
    setTab("home");
    const all = C.cards, learned = all.filter((c) => isLearned(c.id)).length, seen = all.filter((c) => cardState(c.id)).length;
    const due = all.filter((c) => cardState(c.id) && isDue(c.id)).length, nw = all.length - seen;
    const last = S.tests[0], m = S.marathon, ex = S.exam;
    const lastPct = last ? (last.score ?? Math.round((last.correct / last.total) * 100)) : 0;
    view.innerHTML = `
      <h1 class="page-h">Genel Muhasebe</h1><p class="page-sub">${all.length} kart · ${C.qs.length} soru · 4 ders</p>
      <div class="home-grid">
        <section class="panel donut-wrap">${donut(learned / all.length, "öğrenildi")}
          <div class="kpis"><div><b>${learned}</b><span>öğrenildi</span></div><div><b>${due}</b><span>tekrar vakti</span></div><div><b>${nw}</b><span>yeni</span></div></div>
        </section>
        <div class="grid">
          <button class="cta" data-go="#cards/today"><div class="t"><b>${due ? "Tekrara devam et" : seen ? "Yeni kartlarla devam et" : "İlk kartlara başla"}</b><small>${due ? `${due} kartın tekrar vakti geldi` : `${Math.min(20, nw)} yeni kart hazır`}</small></div><span class="go">${ic("arrow")}</span></button>
          ${ex ? `<button class="cta alt" data-go="#test/sinav/run"><div class="t"><b>Sınava dön</b><small>Süre işliyor · ${Object.keys(ex.ans).length}/${ex.ids.length} soru cevaplandı</small></div><span class="go">${ic("clock")}</span></button>` : ""}
          ${m ? `<button class="cta alt" data-go="#test/maraton"><div class="t"><b>Maratona devam et</b><small>Soru ${m.i + 1} / ${m.ids.length} · ${m.ok} doğru</small></div><span class="go">${ic("loop")}</span></button>` : ""}
          <section class="panel"><h2 class="sec-h" style="margin-top:0">Dersler</h2><div class="ders-list">
            ${DERS.map((d) => { const cs = all.filter((c) => c.ders === d.id), l = cs.filter((c) => isLearned(c.id)).length, p = Math.round((l / cs.length) * 100);
              return `<button class="ders" style="--c:${d.c}" data-go="#cards/d${d.id}"><span class="name"><span class="dot"></span>${d.name}</span><span class="pct">%${p}</span><div class="bar"><i style="width:${p}%"></i></div></button>`; }).join("")}
          </div></section>
          ${last ? `<button class="panel lastres" data-go="#test/sonuc/0">${donut(lastPct / 100, "", 76, last.passed === false ? "var(--bad)" : last.passed ? "var(--ok)" : "var(--ink)", lastPct)}
            <div class="t"><small>Son test · ${esc(modeName(last.mode))}</small><b>${last.correct} doğru, ${last.wrong} yanlış${last.empty ? `, ${last.empty} boş` : ""}</b><span class="mute">${new Date(last.date).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} · sonuçları gör</span></div></button>`
            : `<button class="panel lastres" data-go="#test"><div class="ill-sm">${ILL.tests}</div><div class="t"><b>İlk testinizi çözün</b><span class="mute">Deneme, maraton ya da gerçek sınav</span></div></button>`}
        </div>
      </div>`;
    animateDonuts(); bindGo();
  }

  /* =========================================================
     KART EKRANI
     ========================================================= */
  const DECKS = [["today", "Bugün", "var(--ink)"], ...DERS.map((d) => ["d" + d.id, d.name, d.c]), ["all", "Tümü", "var(--mute)"]];
  let SESSION = null;
  function makeDeck(mode) {
    const all = C.cards;
    if (mode === "today") {
      const due = shuffle(all.filter((c) => cardState(c.id) && isDue(c.id)));
      const news = all.filter((c) => !cardState(c.id)).slice(0, Math.max(0, 20 - Math.min(due.length, 20)));
      return due.concat(news);
    }
    if (mode && mode[0] === "d") return shuffle(all.filter((c) => c.ders === +mode.slice(1)));
    return shuffle(all.slice());
  }
  function cardsView(mode = "today") {
    setTab("cards");
    if (!SESSION || SESSION.mode !== mode) SESSION = { mode, deck: makeDeck(mode), i: 0, ok: 0, again: 0 };
    view.innerHTML = `<h1 class="page-h">Kartlar</h1>
      <div class="deck-bar" role="group" aria-label="Kart destesi">${DECKS.map(([id, l, c]) => `<button class="chip" style="--c:${c}" aria-pressed="${id === mode}" data-deck="${id}"><span class="dot"></span>${l}</button>`).join("")}</div>
      <div class="study" id="study"></div>`;
    $$("[data-deck]").forEach((b) => (b.onclick = () => { SND.play("tap"); SESSION = null; go("#cards/" + b.dataset.deck); }));
    renderCard();
  }
  const cardFaces = (c) => `
    <span class="swipe-hint l">Tekrar</span><span class="swipe-hint r">Biliyorum</span>
    <div class="fc-in">
      <div class="face front"><div class="head"><span>Soru</span><span>${c.day ? "Gün " + c.day : ""}</span></div><div class="q">${c.noTerms ? c.q : markTerms(c.q)}</div><div class="tap">Cevap için dokunun</div></div>
      <div class="face back"><div class="head"><span>Cevap</span><span>${c.day ? "Gün " + c.day : ""}</span></div><div class="a">${c.noTerms ? c.a : markTerms(c.a)}</div>${c.e ? `<div class="e">${markTerms(c.e)}</div>` : ""}</div>
    </div>`;
  function renderCard() {
    const box = $("#study"), s = SESSION; TTS.stop();
    if (s.i >= s.deck.length) {
      if (s.deck.length) SND.play("finish");
      box.innerHTML = `<div class="panel done-box"><div class="ill">${ILL.trophy}</div><b class="big">${s.ok}</b><p>kartı bildiniz${s.again ? `, ${s.again} kez tekrar istediniz` : ""}.</p>
        <p class="mute">${s.mode === "today" ? "Bugünün kartları bitti. Yarın vakti gelenler yeniden burada olacak." : "Bu deste bitti."}</p>
        <div class="actions"><button class="btn" id="restart">Desteyi yeniden karıştır</button><button class="btn primary" data-go="#home">Ana sayfa</button></div></div>`;
      $("#restart").onclick = () => { SESSION = null; cardsView(s.mode); }; bindGo(box); return;
    }
    const c = s.deck[s.i], d = dersOf(c.ders), st = cardState(c.id), terms = termsIn(c.q + " " + c.a + " " + c.e);
    box.innerHTML = `
      <div class="study-meta"><span class="tag" style="--c:${d.c}"><span class="dot"></span>${d.name}</span><span class="count">${s.i + 1} / ${s.deck.length}${st ? ` · kutu ${st.b}` : " · yeni"}</span></div>
      <div class="bar" style="--c:${d.c};margin-bottom:14px"><i style="width:${(s.i / s.deck.length) * 100}%"></i></div>
      <div class="fc" id="fc" style="--c:${d.c}" tabindex="0" role="button" aria-label="Kart. Çevirmek için dokunun; sağa kaydırma biliyorum, sola kaydırma tekrar.">${cardFaces(c)}</div>
      <div class="actions"><button class="btn again" id="bAgain">Tekrar</button><button class="btn know" id="bKnow">Biliyorum</button></div>
      <div class="card-tools"><span class="kbd-hint">Sağa kaydır: biliyorum · sola kaydır: tekrar</span><button class="btn ghost sm" id="bSpeak">${ic("speak")} Sesli oku</button></div>
      <div class="src">${ic("book")}<div><b>${esc(c.src.name)}</b><br>${esc(c.src.part)}${c.src.refs.length ? ` · ${c.src.refs.map(esc).join(", ")}` : ""}</div></div>
      ${terms.length ? `<div class="terms"><h3>Bu karttaki terimler</h3><dl>${terms.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>` : ""}`;
    const fc = $("#fc"); sizeCard(fc);
    const decide = (dir) => fly(fc, dir, () => answer(c, dir > 0));
    attachSwipe(fc, { decide, flip: () => { fc.classList.toggle("flipped"); SND.play("flip"); } });
    $("#bAgain").onclick = () => decide(-1); $("#bKnow").onclick = () => decide(1);
    $("#bSpeak").onclick = () => TTS.speak(fc.classList.contains("flipped") ? c.a + ". " + c.e : c.q);
  }
  function sizeCard(fc, min) {
    const h = Math.max($(".front", fc).scrollHeight, $(".back", fc).scrollHeight, min ?? (innerWidth <= 600 ? 300 : 340));
    $(".fc-in", fc).style.height = h + "px";
  }
  function answer(c, ok) {
    const s = SESSION; grade(c.id, ok); SND.play(ok ? "know" : "again");
    if (ok) s.ok++; else { s.again++; s.deck.splice(Math.min(s.i + 4, s.deck.length), 0, c); } // 3 kart sonra yeniden
    s.i++; navigator.vibrate?.(ok ? 12 : [8, 40, 8]); renderCard();
  }
  function fly(fc, dir, done) {
    if (fc.dataset.gone) return; fc.dataset.gone = "1";
    fc.classList.add("anim"); fc.style.transform = `translateX(${dir * 130}%) rotate(${dir * 18}deg)`; fc.style.opacity = "0";
    setTimeout(done, reduced() ? 0 : 260);
  }
  // Kaydırma: dokunmatik + fare. Yön kilidi ilk 8 pikselde verilir.
  function attachSwipe(fc, { decide, flip }) {
    let x0 = 0, y0 = 0, dx = 0, lock = null, active = false, lastTouch = 0;
    const hl = $(".swipe-hint.l", fc), hr = $(".swipe-hint.r", fc);
    const th = () => Math.min(90, fc.offsetWidth * 0.25);
    const move = (x, y, ev) => {
      dx = x - x0; const dy = y - y0;
      if (!lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) lock = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (lock === "x") {
        if (ev && ev.cancelable) ev.preventDefault();
        fc.classList.add("drag"); fc.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
        const k = Math.min(1, Math.abs(dx) / th()); hl.style.opacity = dx < 0 ? k : 0; hr.style.opacity = dx > 0 ? k : 0;
      }
    };
    const end = (target) => {
      fc.classList.remove("drag");
      if (lock === "x") {
        if (Math.abs(dx) >= th()) { lock = null; active = false; return decide(dx > 0 ? 1 : -1); }
        fc.classList.add("anim"); fc.style.transform = ""; hl.style.opacity = hr.style.opacity = 0;
        setTimeout(() => fc.classList.remove("anim"), 330);
      } else if (!lock) {
        const term = target && target.closest && target.closest(".term");
        if (term) showPop(term); else flip();
      }
      lock = null; dx = 0; active = false;
    };
    fc.addEventListener("touchstart", (e) => { if (e.touches.length > 1) return; const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; lock = null; active = true; fc.classList.remove("anim"); }, { passive: true });
    fc.addEventListener("touchmove", (e) => { if (!active) return; const t = e.touches[0]; move(t.clientX, t.clientY, e); }, { passive: false });
    fc.addEventListener("touchend", (e) => { if (!active) return; lastTouch = Date.now(); end(e.target); });
    fc.addEventListener("touchcancel", () => { active = false; lock = null; fc.style.transform = ""; });
    fc.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" || e.button !== 0) return; x0 = e.clientX; y0 = e.clientY; dx = 0; lock = null; active = true; fc.setPointerCapture(e.pointerId); fc.classList.remove("anim"); });
    fc.addEventListener("pointermove", (e) => { if (e.pointerType === "touch" || !active) return; move(e.clientX, e.clientY, null); });
    fc.addEventListener("pointerup", (e) => { if (e.pointerType === "touch" || !active) return; end(document.elementFromPoint(e.clientX, e.clientY) || e.target); });
    fc.addEventListener("click", (e) => { if (Date.now() - lastTouch < 600) e.preventDefault(); });
    fc.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
      else if (e.key === "ArrowRight") decide(1); else if (e.key === "ArrowLeft") decide(-1);
    });
  }

  /* =========================================================
     TEST BÖLÜMÜ
     ========================================================= */
  const modeName = (m) => ({ deneme: "Deneme", maraton: "Maraton", sinav: "Gerçek sınav", tekrar: "Yanlışları tekrar" })[m] || m;
  let QUIZ = null;
  function testRoute(a, b) {
    setTab("test");
    if (!a) return testHub();
    if (a === "deneme") return b === "run" && QUIZ ? runPractice() : practiceSetup();
    if (a === "maraton") return marathon();
    if (a === "sinav") return b === "run" && S.exam ? runExam() : examIntro();
    if (a === "sonuc") return showResult(S.tests[+b || 0], +b || 0);
    testHub();
  }
  function testHub() {
    const m = S.marathon;
    view.innerHTML = `<h1 class="page-h">Test</h1><p class="page-sub">${C.qs.length} soruluk banka · her testin sonunda ayrıntılı sonuç</p>
      <div class="modes">
        <button class="mode" data-go="#test/deneme"><div class="ill-sm">${ILL.practice}</div><div class="t"><b>Deneme</b><span>Konu ve soru sayısını seçin. Her sorudan sonra doğru cevap ve açıklama hemen görünür.</span></div></button>
        <button class="mode" data-go="#test/maraton"><div class="ill-sm">${ILL.marathon}</div><div class="t"><b>Maraton</b><span>${m ? `Kaldığınız yer: soru ${m.i + 1} / ${m.ids.length}` : "Bütün soru bankası karışık. İstediğiniz an bırakıp sonra devam edin."}</span></div></button>
        <button class="mode" data-go="#test/sinav"><div class="ill-sm">${ILL.exam}</div><div class="t"><b>Gerçek sınav</b><span>${EXAM.n} soru · ${EXAM.minutes} dakika · geçme notu ${EXAM.pass}. Süre tutulur, sonuç sonda açıklanır.</span></div></button>
      </div>
      ${S.tests.length ? `<h2 class="sec-h">Son sonuçlar</h2><div class="rows">${S.tests.slice(0, 6).map((r, i) => { const p = r.score ?? Math.round((r.correct / r.total) * 100);
        return `<button class="rowbtn" data-go="#test/sonuc/${i}"><span class="score-pill ${r.passed === false ? "bad" : r.passed ? "ok" : ""}">${Math.round(p)}</span><div class="t">${esc(modeName(r.mode))}<small>${r.correct}/${r.total} doğru · ${new Date(r.date).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small></div>${ic("arrow")}</button>`; }).join("")}</div>` : ""}`;
    bindGo();
  }

  /* ---------- Deneme ---------- */
  function practiceSetup() {
    const sel = new Set(ls.get("gm2_pick", [1, 2, 3, 4])); let n = ls.get("gm2_n", 10);
    const draw = () => {
      const pool = C.qs.filter((q) => sel.has(q.ders)).length;
      view.innerHTML = `<button class="back-link" data-go="#test">${ic("back")} Test</button><h1 class="page-h">Deneme</h1><p class="page-sub">Konuları ve soru sayısını seçin.</p>
        <section class="panel"><h2 class="sec-h" style="margin-top:0">Konular</h2>
          <div class="chips">${DERS.map((d) => `<button class="chip" style="--c:${d.c}" aria-pressed="${sel.has(d.id)}" data-d="${d.id}"><span class="dot"></span>${d.name}</button>`).join("")}</div>
          <h2 class="sec-h">Soru sayısı</h2>
          <div class="chips">${[10, 20, 30, 0].map((k) => `<button class="chip" aria-pressed="${n === k}" data-n="${k}">${k || "Tümü"}</button>`).join("")}</div>
          <p class="mute" style="margin:14px 0 0">Seçilen konularda ${pool} soru var.</p></section>
        <button class="btn primary block lg" id="go" ${pool ? "" : "disabled"} style="margin-top:14px">${ic("play")} Denemeyi başlat</button>`;
      $$("[data-d]").forEach((b) => (b.onclick = () => { const id = +b.dataset.d; sel.has(id) ? sel.delete(id) : sel.add(id); SND.play("tap"); draw(); }));
      $$("[data-n]").forEach((b) => (b.onclick = () => { n = +b.dataset.n; SND.play("tap"); draw(); }));
      $("#go").onclick = () => {
        ls.set("gm2_pick", [...sel]); ls.set("gm2_n", n);
        const p = shuffle(C.qs.filter((q) => sel.has(q.ders)));
        startPractice("deneme", (n ? p.slice(0, n) : p).map((q) => q.id));
      };
      bindGo();
    };
    draw();
  }
  function startPractice(mode, ids) { QUIZ = { mode, ids, i: 0, ans: {}, t0: Date.now() }; go("#test/deneme/run"); }
  // Tek soru ekranı (deneme ve maraton)
  function questionScreen({ title, q, idx, total, chosen, onPick, onNext, onExit, extra = "", tool = "" }) {
    const d = dersOf(q.ders);
    view.innerHTML = `
      <div class="quiz-top"><button class="back-link" id="qExit">${ic("back")} ${esc(title)}</button><span class="mute">${idx + 1} / ${total}</span>${tool}</div>
      <div class="bar" style="--c:${d.c}"><i style="width:${(idx / total) * 100}%"></i></div>
      <div class="qmeta"><span class="tag" style="--c:${d.c}"><span class="dot"></span>${d.name}</span>${extra}</div>
      <div class="qtext">${markTerms(q.q)}</div>
      <div class="opts">${q.o.map((o, j) => `<button class="opt" data-j="${j}"><span class="k">${L[j]}</span><span class="ot">${o}</span></button>`).join("")}</div>
      <div id="fb"></div>`;
    $("#qExit").onclick = onExit;
    const reveal = (j, sound) => {
      $$(".opt").forEach((x, k) => { x.disabled = true; if (k === q.a) x.classList.add("right"); else if (k === j) x.classList.add("wrong"); });
      const ok = j === q.a; if (sound) { SND.play(ok ? "right" : "wrong"); navigator.vibrate?.(ok ? 10 : [10, 50, 10]); }
      $("#fb").innerHTML = `<div class="feedback ${ok ? "ok" : "bad"}" role="status">
          <div class="fb-head"><b>${ok ? "Doğru cevap" : "Yanlış cevap"}</b><button class="btn ghost sm" id="fbSpeak">${ic("speak")} Dinle</button></div>
          ${ok ? "" : `<div class="fb-row your"><span class="k">${L[j]}</span><div><small>Sizin cevabınız</small>${markTerms(q.o[j])}</div></div>`}
          <div class="fb-row corr"><span class="k">${L[q.a]}</span><div><small>Doğru cevap</small>${markTerms(q.o[q.a])}</div></div>
          <div class="fb-exp"><small>Açıklama</small><p>${markTerms(q.e)}</p></div></div>
        <button class="btn primary block lg" id="next">${idx + 1 < total ? "Sonraki soru" : "Sonuçları gör"} ${ic("arrow")}</button>`;
      $("#fbSpeak").onclick = () => TTS.speak(`Doğru cevap ${L[q.a]}: ${q.o[q.a]}. ${q.e}`);
      $("#next").onclick = () => { TTS.stop(); onNext(); }; if (sound) $("#fb").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "nearest" });
    };
    if (chosen != null) reveal(chosen, false);
    else $$(".opt").forEach((b) => (b.onclick = () => { const j = +b.dataset.j; onPick(j); reveal(j, true); }));
  }
  function runPractice() {
    const Q = QUIZ; if (Q.i >= Q.ids.length) return finishPractice();
    const q = C.qmap.get(Q.ids[Q.i]);
    questionScreen({ title: modeName(Q.mode), q, idx: Q.i, total: Q.ids.length, chosen: Q.ans[q.id],
      tool: `<button class="btn ghost sm" id="qEnd">Bitir</button>`,
      onPick: (j) => { Q.ans[q.id] = j; noteAnswer(q.id, j === q.a); save(); },
      onNext: () => { Q.i++; scrollTo(0, 0); runPractice(); },
      onExit: () => { QUIZ = null; go("#test"); } });
    $("#qEnd").onclick = () => finishPractice();
  }
  function finishPractice() {
    const Q = QUIZ; QUIZ = null; if (!Q) return go("#test");
    const answered = Q.ids.filter((id) => Q.ans[id] != null);
    if (!answered.length) { toast("Hiç soru cevaplanmadı."); return go("#test"); }
    storeResult(buildResult(Q.mode, answered, Q.ans, Date.now() - Q.t0, null)); go("#test/sonuc/0");
  }

  /* ---------- Maraton ---------- */
  function marathon() {
    if (!S.marathon) {
      view.innerHTML = `<button class="back-link" data-go="#test">${ic("back")} Test</button><h1 class="page-h">Maraton</h1>
        <section class="panel center"><div class="ill">${ILL.marathon}</div><p>${C.qs.length} sorunun tamamı karışık sırayla gelir. İstediğiniz an çıkın; kaldığınız yer kaydedilir ve ana sayfada <b>Maratona devam et</b> düğmesi görünür.</p></section>
        <button class="btn primary block lg" id="mgo" style="margin-top:14px">${ic("play")} Maratonu başlat</button>`;
      $("#mgo").onclick = () => { S.marathon = { ids: shuffle(C.qs.map((q) => q.id)), i: 0, ok: 0, ans: {}, t0: Date.now(), u: Date.now() }; save(); marathon(); };
      return bindGo();
    }
    const M = S.marathon; if (M.i >= M.ids.length) return finishMarathon();
    const q = C.qmap.get(M.ids[M.i]);
    if (!q) { M.i++; save(); return marathon(); } // içerikten çıkarılmış soru
    questionScreen({ title: "Maraton", q, idx: M.i, total: M.ids.length, chosen: M.ans[q.id], extra: `<span class="mute">${M.ok} doğru</span>`,
      tool: `<button class="btn ghost sm" id="qEnd">Burada bitir</button>`,
      onPick: (j) => { M.ans[q.id] = j; if (j === q.a) M.ok++; noteAnswer(q.id, j === q.a); M.u = Date.now(); save(); },
      onNext: () => { M.i++; save(); scrollTo(0, 0); marathon(); },
      onExit: () => { toast("Maraton kaydedildi. Ana sayfadan devam edebilirsiniz."); go("#home"); } });
    $("#qEnd").onclick = () => finishMarathon();
  }
  function finishMarathon() {
    const M = S.marathon; if (!M) return go("#test");
    const ids = M.ids.filter((id) => M.ans[id] != null && C.qmap.has(id));
    S.marathon = null;
    if (!ids.length) { save(); toast("Maraton kapatıldı."); return go("#test"); }
    storeResult(buildResult("maraton", ids, M.ans, Date.now() - M.t0, null)); go("#test/sonuc/0");
  }

  /* ---------- Gerçek sınav ---------- */
  function examIntro() {
    view.innerHTML = `<button class="back-link" data-go="#test">${ic("back")} Test</button><h1 class="page-h">Gerçek sınav</h1><p class="page-sub">Sınav koşullarında çözün; doğru cevaplar sonda açıklanır.</p>
      <section class="panel"><div class="rules">
        <div><b>${EXAM.n}</b><span>soru</span></div><div><b>${EXAM.minutes}</b><span>dakika</span></div><div><b>${EXAM.opts}</b><span>şık</span></div><div><b>${EXAM.pass}</b><span>geçme notu</span></div></div>
        <ul class="rule-list"><li>Her doğru ${+(100 / EXAM.n).toFixed(2)} puan; ${EXAM.penalty ? `${EXAM.penalty} yanlış bir doğruyu götürür` : "yanlışlar doğruyu götürmez"}.</li>
        <li>Soruları atlayabilir, işaretleyip sonra dönebilirsiniz.</li><li>Süre bitince sınav kendiliğinden biter.</li>
        <li>Dağılım: ${DERS.map((d) => `${d.name} ${EXAM.perDers[d.id]}`).join(", ")}.</li></ul></section>
      <button class="btn primary block lg" id="xgo" style="margin-top:14px">${ic("play")} Sınavı başlat</button>`;
    bindGo();
    $("#xgo").onclick = () => countdown(() => {
      const ids = []; DERS.forEach((d) => ids.push(...shuffle(C.qs.filter((q) => q.ders === d.id)).slice(0, EXAM.perDers[d.id]).map((q) => q.id)));
      S.exam = { ids, ans: {}, flags: {}, i: 0, t0: Date.now(), endAt: Date.now() + EXAM.minutes * 60000 }; save(); go("#test/sinav/run");
    });
  }
  function countdown(done) {
    const ov = document.createElement("div"); ov.className = "count-ov"; ov.setAttribute("role", "status"); document.body.appendChild(ov);
    let n = 5; const step = () => {
      if (n === 0) { SND.play("go"); ov.remove(); return done(); }
      ov.innerHTML = `<div><b>${n}</b><span>Sınav başlıyor</span></div>`; SND.play("tick"); n--; setTimeout(step, 1000);
    }; step();
  }
  function runExam() {
    const X = S.exam; const left = () => Math.round((X.endAt - Date.now()) / 1000);
    if (left() <= 0) return finishExam(true);
    const q = C.qmap.get(X.ids[X.i]), d = dersOf(q.ders), ch = X.ans[q.id];
    view.innerHTML = `
      <div class="exam-bar"><span class="timer ${left() < 300 ? "warn" : ""}" id="timer">${ic("clock")}<b>${mmss(left())}</b></span>
        <span class="mute">${X.i + 1} / ${X.ids.length}</span>
        <button class="btn ghost sm" id="xList">${ic("grid")} Liste</button><button class="btn sm primary" id="xFin">Bitir</button></div>
      <div class="bar" style="--c:${d.c}"><i style="width:${(Object.keys(X.ans).length / X.ids.length) * 100}%"></i></div>
      <div class="qmeta"><span class="tag" style="--c:${d.c}"><span class="dot"></span>${d.name}</span>${X.flags[q.id] ? `<span class="tag flagged">${ic("flag")} İşaretli</span>` : ""}</div>
      <div class="qtext">${markTerms(q.q)}</div>
      <div class="opts">${q.o.map((o, j) => `<button class="opt ${ch === j ? "sel" : ""}" data-j="${j}" aria-pressed="${ch === j}"><span class="k">${L[j]}</span><span class="ot">${o}</span></button>`).join("")}</div>
      <div class="exam-nav"><button class="btn" id="xPrev" ${X.i ? "" : "disabled"}>${ic("back")} Önceki</button>
        <button class="btn ${X.flags[q.id] ? "flag-on" : ""}" id="xFlag">${ic("flag")} ${X.flags[q.id] ? "İşareti kaldır" : "İşaretle"}</button>
        <button class="btn primary" id="xNext">${X.i + 1 < X.ids.length ? (ch == null ? "Atla" : "Sonraki") : "Bitir"} ${ic("arrow")}</button></div>`;
    $$(".opt").forEach((b) => (b.onclick = () => { const j = +b.dataset.j; if (X.ans[q.id] === j) delete X.ans[q.id]; else X.ans[q.id] = j; save(); SND.play("tap"); runExam(); }));
    $("#xPrev").onclick = () => { X.i--; save(); runExam(); };
    $("#xNext").onclick = () => { if (X.i + 1 < X.ids.length) { X.i++; save(); scrollTo(0, 0); runExam(); } else confirmFinish(); };
    $("#xFlag").onclick = () => { X.flags[q.id] = !X.flags[q.id]; save(); runExam(); };
    $("#xList").onclick = openList; $("#xFin").onclick = confirmFinish;
    clearInterval(TIMER);
    TIMER = setInterval(() => { const s = left(), t = $("#timer"); if (!t) return clearInterval(TIMER); t.querySelector("b").textContent = mmss(s); t.classList.toggle("warn", s < 300); if (s <= 0) { clearInterval(TIMER); finishExam(true); } }, 1000);
  }
  function sheet(html) {
    const ov = document.createElement("div"); ov.className = "sheet-ov"; ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(ov); ov.onclick = (e) => { if (e.target === ov) ov.remove(); }; return ov;
  }
  function openList() {
    const X = S.exam;
    const ov = sheet(`<h3>Sorular</h3><div class="legend"><span><i class="lg-a"></i>Cevaplandı</span><span><i class="lg-f"></i>İşaretli</span><span><i class="lg-e"></i>Boş</span></div>
      <div class="qgrid">${X.ids.map((id, k) => `<button class="${X.ans[id] != null ? "a" : ""} ${X.flags[id] ? "f" : ""} ${k === X.i ? "cur" : ""}" data-k="${k}" aria-label="Soru ${k + 1}">${k + 1}</button>`).join("")}</div>
      <button class="btn block" id="lc">Kapat</button>`);
    $$("[data-k]", ov).forEach((b) => (b.onclick = () => { X.i = +b.dataset.k; save(); ov.remove(); runExam(); }));
    $("#lc", ov).onclick = () => ov.remove();
  }
  function confirmFinish() {
    const X = S.exam, empty = X.ids.filter((id) => X.ans[id] == null).length, fl = X.ids.filter((id) => X.flags[id]).length;
    const ov = sheet(`<h3>Sınavı bitirmek istiyor musunuz?</h3>
      <p>${X.ids.length - empty} soru cevaplandı${empty ? `, <b>${empty} soru boş</b>` : ""}${fl ? `, ${fl} soru işaretli` : ""}. Bitirdikten sonra cevaplar değiştirilemez.</p>
      <div class="actions"><button class="btn" id="cn">Sınava dön</button><button class="btn primary" id="cy">Sınavı bitir</button></div>`);
    $("#cn", ov).onclick = () => ov.remove(); $("#cy", ov).onclick = () => { ov.remove(); finishExam(false); };
  }
  function finishExam(timeUp) {
    clearInterval(TIMER); const X = S.exam; if (!X) return go("#test");
    X.ids.forEach((id) => { if (X.ans[id] != null && C.qmap.has(id)) noteAnswer(id, X.ans[id] === C.qmap.get(id).a); });
    const res = buildResult("sinav", X.ids.filter((id) => C.qmap.has(id)), X.ans, Math.min(Date.now(), X.endAt) - X.t0, EXAM); res.timeUp = timeUp;
    S.exam = null; storeResult(res); if (timeUp) toast("Süre doldu, sınav bitti."); go("#test/sonuc/0");
  }

  /* ---------- Sonuç ---------- */
  function buildResult(mode, ids, ans, dur, rules) {
    let correct = 0, wrong = 0, empty = 0; const byDers = {}, wrongs = [];
    ids.forEach((id) => {
      const q = C.qmap.get(id); const b = (byDers[q.ders] ||= { t: 0, c: 0, w: 0, e: 0 }); b.t++;
      const a = ans[id];
      if (a == null) { empty++; b.e++; wrongs.push({ id, c: null }); } else if (a === q.a) { correct++; b.c++; } else { wrong++; b.w++; wrongs.push({ id, c: a }); }
    });
    const total = ids.length; let score = null, passed = null;
    if (rules) { const net = Math.max(0, correct - (rules.penalty ? wrong / rules.penalty : 0)); score = Math.round((net / total) * 1000) / 10; passed = score >= rules.pass; }
    return { mode, date: Date.now(), total, correct, wrong, empty, byDers, wrongs, dur, score, passed, u: Date.now() };
  }
  function storeResult(r) { S.tests.unshift(r); S.tests = S.tests.slice(0, 40); save(); }
  function showResult(r, idx) {
    if (!r) return testHub();
    const pct = r.score ?? Math.round((r.correct / r.total) * 100);
    const color = r.passed === false ? "var(--bad)" : r.passed ? "var(--ok)" : "var(--ink)";
    const isNew = idx === 0 && Date.now() - r.date < 5000;
    if (isNew) SND.play(r.passed === false ? "sad" : "finish");
    const min = Math.max(1, Math.round(r.dur / 60000));
    const verdict = r.passed === true ? `<div class="verdict ok">${ic("check")} Geçtiniz</div>` : r.passed === false ? `<div class="verdict bad">Kaldınız · geçme notu ${EXAM.pass}</div>` : "";
    const msg = pct >= 85 ? "Çok iyi. Bu konular oturmuş görünüyor." : pct >= 60 ? "İyi gidiyor. Yanlışlarınızın açıklamalarını okuyun." : "Bu konuları kartlarla tekrar edip yeniden deneyin.";
    view.innerHTML = `
      <button class="back-link" data-go="#test">${ic("back")} Test</button>
      <section class="panel result-hero">
        <div class="rh-chart">${donut(pct / 100, r.mode === "sinav" ? "puan" : "başarı", 200, color, r.mode === "sinav" ? String(pct).replace(".", ",") : "%" + pct)}</div>
        <div class="rh-info"><p class="mute" style="margin:0">${esc(modeName(r.mode))} · ${new Date(r.date).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
          <h1 class="page-h" style="margin:4px 0 10px">${r.correct} / ${r.total} doğru</h1>${verdict}
          <div class="tri"><div class="ok"><b>${r.correct}</b><span>doğru</span></div><div class="bad"><b>${r.wrong}</b><span>yanlış</span></div><div><b>${r.empty}</b><span>boş</span></div><div><b>${min}</b><span>dakika</span></div></div>
          <p class="mute" style="margin:12px 0 0">${r.timeUp ? "Süre dolduğu için sınav kendiliğinden bitti. " : ""}${msg}</p></div>
        ${isNew && r.passed !== false && pct >= 70 && !reduced() ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${Math.random() * 100}%;--d:${(0.6 + Math.random() * 0.9).toFixed(2)}s;--r:${Math.round(Math.random() * 360)}deg;--c:var(--d${(i % 4) + 1})"></i>`).join("")}</div>` : ""}
      </section>
      <h2 class="sec-h">Ders ders sonuç</h2>
      <section class="panel"><div class="bd-list">${DERS.filter((d) => r.byDers[d.id]).map((d) => { const b = r.byDers[d.id];
        return `<div class="bd" style="--c:${d.c}"><div class="bd-h"><span class="name"><span class="dot"></span>${d.name}</span><b>${b.c}/${b.t}</b></div>
          <div class="stack" role="img" aria-label="${d.name}: ${b.c} doğru, ${b.w} yanlış, ${b.e} boş"><i class="c" style="flex:${b.c}"></i><i class="w" style="flex:${b.w}"></i><i class="e" style="flex:${b.e}"></i></div>
          <small class="mute">%${Math.round((b.c / b.t) * 100)} başarı</small></div>`; }).join("")}</div>
        <div class="legend" style="margin-top:12px"><span><i class="lg-c"></i>Doğru</span><span><i class="lg-w"></i>Yanlış</span><span><i class="lg-e"></i>Boş</span></div></section>
      ${r.wrongs.length ? `
        <div class="sec-row"><h2 class="sec-h">Yanlış ve boşlar (${r.wrongs.length})</h2><button class="btn primary" id="redo">${ic("reset")} Yanlışları tekrar çöz</button></div>
        <div class="wrong-list">${r.wrongs.map(({ id, c }, k) => { const q = C.qmap.get(id); if (!q) return ""; const d = dersOf(q.ders);
          return `<details class="wrong" style="--c:${d.c}" ${k < 3 ? "open" : ""}><summary><span class="dot"></span><span class="wq">${q.q}</span></summary>
            <div class="wa">${c == null ? `<p class="mute">Boş bıraktınız.</p>` : `<p class="your"><span class="k">${L[c]}</span><span>${q.o[c]}</span></p>`}
            <p class="corr"><span class="k">${L[q.a]}</span><span>${q.o[q.a]}</span></p><p class="ex">${markTerms(q.e)}</p></div></details>`; }).join("")}</div>`
      : `<section class="panel center" style="margin-top:16px"><div class="ill">${ILL.trophy}</div><b>Hiç yanlışınız yok.</b></section>`}
      <div class="actions" style="margin-top:18px"><button class="btn" data-go="#test">Test menüsü</button><button class="btn primary" data-go="#home">Ana sayfa</button></div>`;
    animateDonuts(); bindGo();
    if (r.wrongs.length) $("#redo").onclick = () => startPractice("tekrar", r.wrongs.map((w) => w.id).filter((id) => C.qmap.has(id)));
  }

  /* =========================================================
     GÖRSELLER (satır içi SVG)
     ========================================================= */
  const ILL = {
    stack: `<svg viewBox="0 0 220 150" class="ill-svg" aria-hidden="true"><rect x="48" y="30" width="110" height="90" rx="12" fill="var(--d3)" opacity=".25" transform="rotate(-10 103 75)"/><rect x="56" y="26" width="110" height="90" rx="12" fill="var(--d2)" opacity=".35" transform="rotate(6 111 71)"/><rect x="55" y="28" width="110" height="90" rx="12" fill="var(--sf)" stroke="var(--line)" stroke-width="2"/><rect x="55" y="28" width="6" height="90" rx="3" fill="var(--d1)"/><rect x="75" y="50" width="72" height="8" rx="4" fill="var(--ink)"/><rect x="75" y="66" width="54" height="8" rx="4" fill="var(--mute)" opacity=".5"/><line x1="110" y1="84" x2="110" y2="110" stroke="var(--ink)" stroke-width="2"/><line x1="78" y1="84" x2="142" y2="84" stroke="var(--ink)" stroke-width="2"/><text x="94" y="100" text-anchor="middle" font-size="10" font-weight="800" fill="var(--mute)">B</text><text x="126" y="100" text-anchor="middle" font-size="10" font-weight="800" fill="var(--mute)">A</text></svg>`,
    boxes: `<svg viewBox="0 0 264 128" class="ill-svg" aria-hidden="true">${[0, 1, 2, 4, 7, 15].map((g, i) => `<g transform="translate(${6 + i * 43},${68 - i * 10})"><rect width="35" height="${32 + i * 10}" rx="7" fill="${i >= 3 ? "var(--ok)" : "var(--sf2)"}" stroke="var(--line)"/><text x="17.5" y="${21 + i * 5}" text-anchor="middle" font-size="14" font-weight="800" fill="${i >= 3 ? "var(--sf)" : "var(--ink)"}">${i}</text><text x="17.5" y="${48 + i * 10}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--mute)">${g ? g + " gün" : "bugün"}</text></g>`).join("")}<text x="190" y="14" font-size="11" font-weight="800" fill="var(--ok)">öğrenildi</text></svg>`,
    modes: `<svg viewBox="0 0 264 112" class="ill-svg" aria-hidden="true">${[["Deneme", "var(--d2)", '<path d="M-10 1l6 6 13-14" stroke-width="4.5" fill="none" stroke="var(--sf)" stroke-linecap="round" stroke-linejoin="round"/>'], ["Maraton", "var(--d3)", '<path d="M-10-6a6 6 0 1 0 0 12c5 0 15-12 20-12a6 6 0 1 1 0 12c-5 0-15-12-20-12z" stroke="var(--sf)" stroke-width="4" fill="none"/>'], ["Sınav", "var(--d4)", '<circle r="11" fill="none" stroke="var(--sf)" stroke-width="4"/><path d="M0-6v6l4 3" stroke="var(--sf)" stroke-width="4" fill="none" stroke-linecap="round"/>']].map(([t, c, g], i) => `<g transform="translate(${46 + i * 86},44)"><circle r="31" fill="${c}"/>${g}<text y="56" text-anchor="middle" font-size="12" font-weight="800" fill="var(--ink)">${t}</text></g>`).join("")}</svg>`,
    nav: `<svg viewBox="0 0 220 150" class="ill-svg" aria-hidden="true"><rect x="60" y="6" width="100" height="138" rx="18" fill="var(--sf)" stroke="var(--line)" stroke-width="2"/><rect x="72" y="24" width="76" height="34" rx="8" fill="var(--sf2)"/><circle cx="90" cy="41" r="10" fill="none" stroke="var(--ink)" stroke-width="4"/><rect x="72" y="66" width="76" height="10" rx="5" fill="var(--sf2)"/><rect x="72" y="82" width="50" height="10" rx="5" fill="var(--sf2)"/><path d="M60 114h100v12a18 18 0 0 1-18 18H78a18 18 0 0 1-18-18z" fill="var(--sf2)"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${72 + i * 15.2}" cy="128" r="4" fill="${i === 1 ? "var(--ink)" : "var(--mute)"}" opacity="${i === 1 ? 1 : 0.5}"/>`).join("")}<g transform="translate(184,42)"><circle r="20" fill="var(--ink)"/><path d="M-9-4h4l6-5v18l-6-5h-4zM5-5a6 6 0 0 1 0 10" stroke="var(--sf)" stroke-width="2.2" fill="none"/></g></svg>`,
    trophy: `<svg viewBox="0 0 120 100" class="ill-svg sm" aria-hidden="true"><path d="M38 16h44v20a22 22 0 0 1-44 0z" fill="var(--d4)"/><path d="M38 22H26a12 12 0 0 0 14 16M82 22h12a12 12 0 0 1-14 16" stroke="var(--d4)" stroke-width="5" fill="none"/><rect x="54" y="56" width="12" height="14" fill="var(--d4)"/><rect x="42" y="70" width="36" height="10" rx="3" fill="var(--ink)"/></svg>`,
    practice: `<svg viewBox="0 0 64 64" class="ill-svg" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="var(--d2)"/><path d="M20 33l8 8 16-17" stroke="var(--sf)" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    marathon: `<svg viewBox="0 0 64 64" class="ill-svg" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="var(--d3)"/><path d="M22 26a6 6 0 1 0 0 12c5 0 15-12 20-12a6 6 0 1 1 0 12c-5 0-15-12-20-12z" stroke="var(--sf)" stroke-width="4.5" fill="none"/></svg>`,
    exam: `<svg viewBox="0 0 64 64" class="ill-svg" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="var(--d4)"/><circle cx="32" cy="34" r="13" stroke="var(--sf)" stroke-width="4.5" fill="none"/><path d="M32 27v7l5 3M28 16h8" stroke="var(--sf)" stroke-width="4.5" fill="none" stroke-linecap="round"/></svg>`,
    tests: `<svg viewBox="0 0 64 64" class="ill-svg" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="var(--d1)"/><path d="M24 20h16v26H24zM28 28h8M28 34h8M28 40h5" stroke="var(--sf)" stroke-width="3.5" fill="none" stroke-linecap="round"/></svg>`,
  };

  /* =========================================================
     İLK GİRİŞ EĞİTİMİ
     ========================================================= */
  const TOUR = [
    { t: "Hoş geldiniz", p: "Bu uygulama Genel Muhasebe'yi <b>{cards} kart</b> ve <b>{qs} soruyla</b> çalıştırır. Bir dakikalık turla nasıl kullanılacağını gösterelim.", ill: "stack" },
    { t: "Kartı kendiniz deneyin", p: "Karta <b>dokunup</b> çevirin. Biliyorsanız <b>sağa</b>, yeniden görmek istiyorsanız <b>sola</b> kaydırın.", practice: true },
    { t: "Kartlar kendini tekrar eder", p: "Bildiğiniz kart bir üst kutuya geçer ve daha seyrek gelir: 1, 2, 4, 7, 15 gün. 3. kutuya ulaşan kart <b>öğrenildi</b> sayılır. Bilemediğiniz kart 3 kart sonra yeniden sorulur.", ill: "boxes" },
    { t: "Üç test modu", p: "<b>Deneme</b> her sorudan sonra açıklama gösterir, <b>maraton</b> kaldığınız yerden devam eder, <b>gerçek sınav</b> süre tutar. Her testin sonunda puanınızı, ders ders sonucunuzu ve yanlışlarınızı görürsünüz.", ill: "modes" },
    { t: "Ses ve gezinme", p: "Bölümler arasında alttaki menüyle geçin. Kartları <b>Sesli oku</b> düğmesiyle dinleyebilirsiniz. Bu turu Bilgi sekmesinden yeniden açabilirsiniz.", ill: "nav", sound: true },
  ];
  function showTour(step = 0) {
    let ov = $("#tour"); if (!ov) { ov = document.createElement("div"); ov.id = "tour"; ov.className = "tour-ov"; document.body.appendChild(ov); }
    const s = TOUR[step], last = step === TOUR.length - 1;
    ov.innerHTML = `<div class="tour" role="dialog" aria-modal="true" aria-labelledby="tt">
      <div class="tour-step">Adım ${step + 1} / ${TOUR.length}</div>
      <div class="tour-vis">${s.practice ? `<div class="fc demo" id="dfc" style="--c:var(--d2)" tabindex="0" role="button" aria-label="Deneme kartı">${cardFaces({ q: "Müşteriden alınan çek hangi hesaba yazılır?", a: "101 Alınan Çekler hesabının borcuna.", e: "", noTerms: true })}</div><div class="demo-msg" id="dmsg">Dokunun, sonra kaydırın</div>` : ILL[s.ill]}</div>
      <h2 id="tt">${s.t}</h2><p>${s.p.replace("{cards}", C.cards.length).replace("{qs}", C.qs.length)}</p>
      ${s.sound ? `<label class="switch-row"><span class="switch"><input type="checkbox" id="tSnd" ${SND.on ? "checked" : ""}><span class="track"><span></span></span></span>Uygulama sesleri</label>` : ""}
      <div class="dots">${TOUR.map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("")}</div>
      <div class="tour-actions"><button class="btn ghost" id="tSkip">${step ? "Geri" : "Turu atla"}</button><button class="btn primary" id="tNext">${last ? "Başlayalım" : "İleri"} ${ic("arrow")}</button></div></div>`;
    const close = () => { ov.remove(); S.tour = true; save(); SND.play("finish"); };
    $("#tNext").onclick = () => { SND.play("tap"); last ? close() : showTour(step + 1); };
    $("#tSkip").onclick = () => (step ? showTour(step - 1) : close());
    if (s.sound) $("#tSnd").onchange = (e) => SND.set(e.target.checked);
    if (s.practice) {
      const fc = $("#dfc"); sizeCard(fc, 170); const msg = $("#dmsg");
      attachSwipe(fc, {
        flip: () => { fc.classList.toggle("flipped"); SND.play("flip"); msg.textContent = "Şimdi sağa ya da sola kaydırın"; },
        decide: (dir) => fly(fc, dir, () => {
          SND.play(dir > 0 ? "know" : "again");
          msg.innerHTML = dir > 0 ? `<b class="ok-t">Biliyorum</b> dediniz. Kart daha seyrek gelecek.` : `<b class="bad-t">Tekrar</b> dediniz. Kart 3 kart sonra yeniden gelecek.`;
          setTimeout(() => { delete fc.dataset.gone; fc.classList.remove("anim", "flipped"); fc.style.transform = ""; fc.style.opacity = ""; }, 700);
        }),
      });
    }
    $("#tNext").focus();
  }

  /* =========================================================
     YER TUTUCU SEKMELER ve BİLGİ
     ========================================================= */
  const soonView = (id, title, msg) => () => { setTab(id); view.innerHTML = `<h1 class="page-h">${title}</h1><div class="panel soon">${ic("clock")}<div>${msg}</div></div>`; };
  function info() {
    setTab("info");
    view.innerHTML = `<h1 class="page-h">Bilgi</h1><p class="page-sub">Sınav bilgileri, puan sistemi ve puan hesaplayıcı son aşamada bu sayfaya eklenecek.</p>
      <h2 class="sec-h">Uygulama</h2>
      <div class="rows">
        <button class="rowbtn" id="tourBtn">${ic("guide")}<div class="t">Eğitim turunu yeniden başlat<small>Kartlar, testler ve gezinme 1 dakikada</small></div></button>
        <label class="rowbtn">${ic("vol")}<div class="t">Uygulama sesleri<small>Kart, doğru-yanlış ve sınav sesleri</small></div><span class="switch"><input type="checkbox" id="sndT" ${SND.on ? "checked" : ""}><span class="track"><span></span></span></span></label>
      </div>
      <h2 class="sec-h">Yedekleme</h2>
      <div class="rows">
        <button class="rowbtn" id="bk">${ic("download")}<div class="t">İlerlemeyi indir<small>Kart kutuları ve test sonuçları JSON dosyası olarak</small></div></button>
        <button class="rowbtn" id="rs">${ic("upload")}<div class="t">Dosyadan geri yükle<small>Bu cihazdaki ilerlemenin yerine geçer</small></div></button>
        <button class="rowbtn" id="rst">${ic("reset")}<div class="t">İlerlemeyi sıfırla<small>Bütün kart kutuları ve test sonuçları silinir</small></div></button>
        <button class="rowbtn" id="lo">${ic("lock")}<div class="t">Bu cihazda şifreyi unut<small>Bir sonraki açılışta şifre sorulur</small></div></button>
      </div><input type="file" id="file" accept="application/json,.json" hidden>
      <p class="mute" style="font-size:14px;margin-top:14px">Son kayıt: ${new Date(S.u).toLocaleString("tr-TR")}</p>`;
    $("#tourBtn").onclick = () => showTour(0);
    $("#sndT").onchange = (e) => SND.set(e.target.checked);
    $("#bk").onclick = () => {
      const blob = new Blob([JSON.stringify({ app: APP, v: VER, tarih: new Date().toISOString(), state: S }, null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `genel-muhasebe-yedek-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast("Yedek indirildi");
    };
    let pending = null;
    $("#rs").onclick = () => { if (pending) { S = Object.assign(fresh(), pending); save(); pending = null; toast("İlerleme geri yüklendi"); return go("#home"); } $("#file").click(); };
    $("#file").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text()); if (j.app !== APP || !j.state || typeof j.state.cards !== "object") throw 0;
        pending = j.state; const r = $("#rs"); r.classList.add("armed");
        r.querySelector(".t").innerHTML = `Geri yüklemeyi onaylamak için yeniden dokunun<small>${new Date(j.tarih).toLocaleString("tr-TR")} tarihli yedek · ${Object.keys(j.state.cards).length} kart kaydı. Mevcut ilerlemenin üzerine yazılacak.</small>`;
      } catch { toast("Bu dosya bir Genel Muhasebe yedeği değil"); }
      e.target.value = "";
    };
    $("#rst").onclick = (e) => {
      const b = e.currentTarget;
      if (b.classList.contains("armed")) { const tour = S.tour; S = fresh(); S.tour = tour; save(); SESSION = null; toast("İlerleme sıfırlandı"); return info(); }
      b.classList.add("armed"); b.querySelector("small").textContent = "Silmek için yeniden dokunun";
      setTimeout(() => { if (b.isConnected) { b.classList.remove("armed"); b.querySelector("small").textContent = "Bütün kart kutuları ve test sonuçları silinir"; } }, 4000);
    };
    $("#lo").onclick = () => { ls.del("gm_key"); location.reload(); };
  }

  /* =========================================================
     BAŞLAT
     ========================================================= */
  async function start() {
    applyTheme(); buildTabs(); updateSoundBtn();
    $("#themeBtn").onclick = () => { ls.set("gm2_theme", isDark() ? "light" : "dark"); applyTheme(); SND.play("tap"); };
    $("#soundBtn").onclick = () => { SND.set(!SND.on); toast(SND.on ? "Sesler açık" : "Sesler kapalı"); };
    try { VAULT = await (await fetch("../data.enc", { cache: "no-cache" })).json(); }
    catch { $("#lock").hidden = false; $("#lockErr").textContent = "İçerik yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin."; return; }
    if (await tryRemembered()) return enter();
    $("#lock").hidden = false;
    $("#lockForm").onsubmit = async (e) => {
      e.preventDefault(); const b = $("#unlockBtn"); b.disabled = true; b.textContent = "Açılıyor…"; $("#lockErr").textContent = "";
      try {
        const key = await deriveKey($("#pw").value, b64(VAULT.salt), VAULT.iter); RAW = await openVault(key);
        if ($("#remember").checked) ls.set("gm_key", toB64(await crypto.subtle.exportKey("raw", key)));
        enter();
      } catch { $("#lockErr").textContent = "Şifre hatalı. Büyük-küçük harf ve tirelere dikkat edin."; b.disabled = false; b.textContent = "Giriş yap"; }
    };
  }
  function enter() {
    C = buildContent(RAW); $("#lock").hidden = true; $("#app").hidden = false;
    if (S.exam && Date.now() > S.exam.endAt) finishExam(true); else route();
    if (!S.tour) setTimeout(() => showTour(0), 250);
  }
  start();
})();
