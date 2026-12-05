"use strict";
(() => {
  /* =========================================================
     Genel Muhasebe — çalışma uygulaması (aşama 1: iskelet + kartlar)
     İçerik ../data.enc içinde şifreli durur; burada yalnızca
     arayüz ve davranış vardır.
     ========================================================= */
  const APP = "gm-study", VER = 1, SKEY = "gm2_state";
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
  // FNV-1a 32 bit → base36: içerik düzenlense de kimlik metne bağlı kalır
  const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };
  const plain = (html) => String(html).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  const DAY = 86400000;
  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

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
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5M4 4v4.5h4.5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  const ic = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

  /* ---------- tema ---------- */
  const root = document.documentElement;
  function applyTheme() {
    const t = ls.get("gm2_theme", null);
    if (t) root.dataset.theme = t; else delete root.dataset.theme;
    const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const b = $("#themeBtn"); if (b) { b.innerHTML = ic(dark ? "sun" : "moon"); b.setAttribute("aria-label", dark ? "Açık temaya geç" : "Koyu temaya geç"); }
  }
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", applyTheme);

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
     İÇERİK UYARLAMASI — veriyi uygulamanın modeline çevirir
     ========================================================= */
  const DERS = [
    { id: 1, name: "Temeller", c: "var(--d1)" },
    { id: 2, name: "Dönen Varlıklar", c: "var(--d2)" },
    { id: 3, name: "Duran Varlıklar ve Borçlar", c: "var(--d3)" },
    { id: 4, name: "Özkaynaklar ve Dönem Sonu", c: "var(--d4)" },
  ];
  const dersOf = (id) => DERS.find((d) => d.id === id);
  let C = null; // { cards, glossary, gmap }
  function buildContent(raw) {
    const glossary = raw.glossary.filter(([k]) => /^[A-ZÇĞİÖŞÜ]/.test(k) && !/^\(/.test(k));
    const gmap = new Map(glossary.map(([k, v]) => [k, v]));
    const cards = [];
    raw.days.forEach((d) => d.cards.forEach(([q, a, e]) => {
      cards.push({ id: "c" + hash(plain(q)), q, a, e: e || "", ders: d.week, day: d.no, dayTitle: plain(d.title), src: sourceOf(q + " " + a, d) });
    }));
    return { cards, glossary, gmap, raw };
  }
  // Kaynakça: çalışma programındaki gün + metinde geçen kanun maddeleri
  function sourceOf(text, d) {
    const t = plain(text), refs = new Set();
    const re = /\b(VUK|TTK|KVK)\s+(?:madde\s+)?(\d{2,3}(?:\/\d)?)(?:'|\.|\s|$)/g; let m;
    while ((m = re.exec(t))) refs.add(`${m[1]} md. ${m[2]}`);
    if (/geçici 37/.test(t)) refs.add("VUK geçici md. 37");
    if (/588 Sıra No/.test(t)) refs.add("588 S.N. VUK Genel Tebliği");
    return { name: "Genel Muhasebe 30 Günlük Maraton", part: `Gün ${d.no}: ${plain(d.title)}`, refs: [...refs] };
  }

  /* ---------- kısaltmalar ---------- */
  function termsIn(text) {
    const t = plain(text), out = [];
    for (const [k, v] of C.glossary) {
      const re = new RegExp(`(^|[^A-Za-zÇĞİÖŞÜçğıöşü])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-zÇĞİÖŞÜçğıöşü])`);
      if (re.test(t)) out.push([k, v]);
    }
    return out;
  }
  function markTerms(html) {
    // yalnızca etiket dışındaki metne dokun
    return html.split(/(<[^>]+>)/).map((part) => {
      if (part.startsWith("<")) return part;
      let s = part;
      for (const [k] of C.glossary) {
        const re = new RegExp(`(^|[^A-Za-zÇĞİÖŞÜçğıöşü>])(${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![A-Za-zÇĞİÖŞÜçğıöşü])`, "g");
        s = s.replace(re, (m0, pre, key) => `${pre}\u0001${key}\u0002`);
      }
      return s.replace(/\u0001([^\u0002]+)\u0002/g, (m0, key) => `<span class="term" data-term="${esc(key)}" tabindex="0">${key}</span>`);
    }).join("");
  }
  function showPop(el) {
    const k = el.dataset.term, v = C.gmap.get(k); if (!v) return;
    const pop = $("#pop"); pop.innerHTML = `<b>${esc(k)}</b>: ${esc(v)}`; pop.hidden = false;
    const r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8);
    let y = r.top - ph - 8; if (y < 8) y = r.bottom + 8;
    pop.style.left = x + "px"; pop.style.top = y + "px";
    clearTimeout(showPop.t); showPop.t = setTimeout(hidePop, 4000);
  }
  const hidePop = () => { $("#pop").hidden = true; };
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".term");
    if (t) { if (!t.closest(".fc")) { e.stopPropagation(); showPop(t); } return; } // kart içindeki terimleri kaydırma kodu açar
    if (!e.target.closest("#pop")) hidePop();
  }, true);
  addEventListener("scroll", hidePop, { passive: true });

  /* =========================================================
     DURUM — tek JSON nesnesi, her kayıtta zaman damgası (u)
     ========================================================= */
  const fresh = () => ({ v: VER, u: Date.now(), cards: {}, tests: [], marathon: null });
  let S = Object.assign(fresh(), ls.get(SKEY, {}));
  function save() { S.u = Date.now(); if (!ls.set(SKEY, S)) toast("İlerleme kaydedilemedi: tarayıcı depolaması kapalı."); }
  // Leitner: 0–5 kutu, aralıklar gün cinsinden
  const GAPS = [0, 1, 2, 4, 7, 15], LEARNED = 3;
  const cardState = (id) => S.cards[id] || null;
  const isDue = (id) => { const s = cardState(id); return !s || s.due <= Date.now(); };
  const isLearned = (id) => { const s = cardState(id); return !!s && s.b >= LEARNED; };
  function grade(id, ok) {
    const s = S.cards[id] || { b: 0, due: 0, ok: 0, ng: 0 };
    if (ok) { s.b = Math.min(5, s.b + 1); s.ok++; } else { s.b = 0; s.ng++; }
    s.due = s.b === 0 ? Date.now() : today0() + GAPS[s.b] * DAY; // kutu 0: bugün yeniden
    s.u = Date.now(); S.cards[id] = s; save();
  }

  /* =========================================================
     KABUK: sekmeler, yönlendirme
     ========================================================= */
  const TABS = [["home", "Ana sayfa", "home"], ["cards", "Kartlar", "cards"], ["notes", "Notlar", "notes"], ["test", "Test", "test"], ["stats", "İstatistik", "stats"], ["info", "Bilgi", "info"]];
  const view = $("#view");
  function buildTabs() {
    $("#tabs").innerHTML = TABS.map(([id, l, i]) => `<button class="tab" data-tab="${id}">${ic(i)}<span class="lbl">${l}</span></button>`).join("");
    $$(".tab").forEach((b) => (b.onclick = () => go("#" + b.dataset.tab)));
  }
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  function setTab(id) { $$(".tab").forEach((b) => { if (b.dataset.tab === id) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); }); }
  function route() {
    if (!C) return;
    const [r, arg] = (location.hash.slice(1) || "home").split("/");
    hidePop(); scrollTo(0, 0);
    (({ home, cards: () => cardsView(arg), notes: soonView("notes", "Notlar", "Ders ders konu özetleri, sözlük ve kaynak listesi bir sonraki adımda eklenecek."),
       test: soonView("test", "Test", "Deneme, maraton ve gerçek sınav modları ikinci aşamada eklenecek."),
       stats: soonView("stats", "İstatistik", "Ders başına doğruluk, kutu dağılımı ve test geçmişi son aşamada eklenecek."),
       info })[r] || home)();
  }
  addEventListener("hashchange", route);
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

  /* =========================================================
     ANA SAYFA
     ========================================================= */
  function donut(frac) {
    const r = 80, len = 2 * Math.PI * r, show = frac > 0;
    return `<div class="donut" role="img" aria-label="Genel ilerleme yüzde ${Math.round(frac * 100)}">
      <svg viewBox="0 0 190 190"><circle class="track" cx="95" cy="95" r="${r}" fill="none" stroke-width="16"/>
      ${show ? `<circle class="val" cx="95" cy="95" r="${r}" fill="none" stroke-width="16" stroke-dasharray="${len}" stroke-dashoffset="${len}" data-off="${len * (1 - frac)}"/>` : ""}</svg>
      <div class="mid"><b>%${Math.round(frac * 100)}</b><span>öğrenildi</span></div></div>`;
  }
  function home() {
    setTab("home");
    const all = C.cards, learned = all.filter((c) => isLearned(c.id)).length, seen = all.filter((c) => cardState(c.id)).length;
    const due = all.filter((c) => cardState(c.id) && isDue(c.id)).length, fresh = all.length - seen;
    view.innerHTML = `
      <h1 class="page-h">Genel Muhasebe</h1><p class="page-sub">${all.length} kart · 4 ders · aralıklı tekrar</p>
      <div class="home-grid">
        <section class="panel donut-wrap">${donut(learned / all.length)}
          <div class="kpis"><div><b>${learned}</b><span>öğrenildi</span></div><div><b>${due}</b><span>tekrar vakti</span></div><div><b>${fresh}</b><span>yeni</span></div></div>
        </section>
        <div class="grid">
          <button class="cta" data-go="#cards/today"><div class="t"><b>${due ? "Tekrara devam et" : seen ? "Yeni kartlarla devam et" : "İlk kartlara başla"}</b><small>${due ? `${due} kartın tekrar vakti geldi` : `${Math.min(20, fresh)} yeni kart hazır`}</small></div><span class="go">${ic("arrow")}</span></button>
          <section class="panel"><h2 class="sec-h" style="margin-top:0">Dersler</h2><div class="ders-list">
            ${DERS.map((d) => { const cs = all.filter((c) => c.ders === d.id), l = cs.filter((c) => isLearned(c.id)).length, p = Math.round((l / cs.length) * 100);
              return `<button class="ders" style="--c:${d.c}" data-go="#cards/d${d.id}"><span class="name"><span class="dot"></span>${d.name}</span><span class="pct">%${p}</span><div class="bar"><i style="width:${p}%"></i></div></button>`; }).join("")}
          </div></section>
          <section class="panel soon">${ic("clock")}<div>Maraton modunda kaldığınız yerden devam etme düğmesi test bölümü eklenince burada görünecek.</div></section>
        </div>
      </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const v = $(".donut .val"); if (v) v.style.strokeDashoffset = v.dataset.off; }));
    bindGo();
  }
  function bindGo(r = view) { $$("[data-go]", r).forEach((el) => (el.onclick = () => go(el.dataset.go))); }

  /* =========================================================
     KARTLAR
     ========================================================= */
  const DECKS = [["today", "Bugün", "var(--ink)"], ...DERS.map((d) => ["d" + d.id, d.name, d.c]), ["all", "Tümü", "var(--mute)"]];
  let SESSION = null;
  function makeDeck(mode) {
    const all = C.cards;
    if (mode === "today") {
      const due = all.filter((c) => cardState(c.id) && isDue(c.id));
      const news = all.filter((c) => !cardState(c.id)).slice(0, Math.max(0, 20 - Math.min(due.length, 20)));
      return shuffle(due).concat(news);
    }
    if (mode && mode[0] === "d") return shuffle(all.filter((c) => c.ders === +mode.slice(1)));
    return shuffle(all.slice());
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function cardsView(mode = "today") {
    setTab("cards");
    if (!SESSION || SESSION.mode !== mode) SESSION = { mode, deck: makeDeck(mode), i: 0, ok: 0, again: 0 };
    view.innerHTML = `
      <h1 class="page-h">Kartlar</h1>
      <div class="deck-bar" role="group" aria-label="Kart destesi">${DECKS.map(([id, l, c]) => `<button class="chip" style="--c:${c}" aria-pressed="${id === mode}" data-deck="${id}"><span class="dot"></span>${l}</button>`).join("")}</div>
      <div class="study" id="study"></div>`;
    $$("[data-deck]").forEach((b) => (b.onclick = () => { SESSION = null; go("#cards/" + b.dataset.deck); }));
    renderCard();
  }

  function renderCard() {
    const box = $("#study"), s = SESSION;
    if (s.i >= s.deck.length) {
      box.innerHTML = `<div class="panel done-box"><b class="big">${s.ok}</b><p>kartı bildiniz${s.again ? `, ${s.again} kez tekrar istediniz` : ""}.</p>
        <p class="mute">${s.mode === "today" ? "Bugünün kartları bitti. Yarın vakti gelenler yeniden burada olacak." : "Bu deste bitti."}</p>
        <div class="actions"><button class="btn" id="restart">Desteyi yeniden karıştır</button><button class="btn primary" data-go="#home">Ana sayfa</button></div></div>`;
      $("#restart").onclick = () => { SESSION = null; cardsView(s.mode); }; bindGo(box); return;
    }
    const c = s.deck[s.i], d = dersOf(c.ders), st = cardState(c.id), terms = termsIn(c.q + " " + c.a + " " + c.e);
    box.innerHTML = `
      <div class="study-meta"><span class="tag" style="--c:${d.c}"><span class="dot"></span>${d.name}</span><span>${s.i + 1} / ${s.deck.length}${st ? ` · kutu ${st.b}` : " · yeni"}</span></div>
      <div class="bar" style="--c:${d.c};margin-bottom:14px"><i style="width:${(s.i / s.deck.length) * 100}%"></i></div>
      <div class="stage">
        <div class="fc" id="fc" style="--c:${d.c}" tabindex="0" role="button" aria-label="Kart. Çevirmek için dokunun; sağa kaydırma biliyorum, sola kaydırma tekrar.">
          <span class="swipe-hint l">Tekrar</span><span class="swipe-hint r">Biliyorum</span>
          <div class="fc-in">
            <div class="face front"><div class="head"><span>Soru</span><span>Gün ${c.day}</span></div><div class="q">${markTerms(c.q)}</div><div class="tap">Cevap için dokunun</div></div>
            <div class="face back"><div class="head"><span>Cevap</span><span>Gün ${c.day}</span></div><div class="a">${markTerms(c.a)}</div>${c.e ? `<div class="e">${markTerms(c.e)}</div>` : ""}</div>
          </div>
        </div>
      </div>
      <div class="actions"><button class="btn again" id="bAgain">Tekrar</button><button class="btn know" id="bKnow">Biliyorum</button></div>
      <p class="kbd-hint">Sağa kaydır: biliyorum · sola kaydır: tekrar</p>
      <div class="src">${ic("book")}<div><b>${esc(c.src.name)}</b><br>${esc(c.src.part)}${c.src.refs.length ? ` · ${c.src.refs.map(esc).join(", ")}` : ""}</div></div>
      ${terms.length ? `<div class="terms"><h3>Bu karttaki terimler</h3><dl>${terms.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl></div>` : ""}`;
    const fc = $("#fc"); sizeCard(fc); attachSwipe(fc, c);
    $("#bAgain").onclick = () => fly(fc, -1, c); $("#bKnow").onclick = () => fly(fc, 1, c);
  }
  function sizeCard(fc) {
    const fr = $(".front", fc), bk = $(".back", fc);
    const h = Math.max(fr.scrollHeight, bk.scrollHeight, innerWidth <= 600 ? 300 : 340);
    $(".fc-in", fc).style.height = h + "px";
  }
  function flip(fc) { fc.classList.toggle("flipped"); }
  function answer(c, ok) {
    const s = SESSION; grade(c.id, ok);
    if (ok) s.ok++; else { s.again++; s.deck.splice(Math.min(s.i + 4, s.deck.length), 0, c); } // 3 kart sonra yeniden
    s.i++; navigator.vibrate?.(ok ? 12 : [8, 40, 8]); renderCard();
  }
  function fly(fc, dir, c) {
    if (fc.dataset.gone) return; fc.dataset.gone = "1";
    fc.classList.add("anim"); fc.style.transform = `translateX(${dir * 130}%) rotate(${dir * 18}deg)`; fc.style.opacity = "0";
    setTimeout(() => answer(c, dir > 0), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 260);
  }
  // Kaydırma: dokunmatik + fare. Yön kilidi ilk 8 pikselde verilir.
  function attachSwipe(fc, c) {
    let x0 = 0, y0 = 0, dx = 0, lock = null, active = false, lastTouch = 0;
    const hl = $(".swipe-hint.l", fc), hr = $(".swipe-hint.r", fc);
    const th = () => Math.min(90, fc.offsetWidth * 0.25);
    const move = (x, y, ev) => {
      dx = x - x0; const dy = y - y0;
      if (!lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) lock = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (lock === "x") {
        ev?.cancelable && ev.preventDefault();
        fc.classList.add("drag"); fc.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
        const k = Math.min(1, Math.abs(dx) / th()); hl.style.opacity = dx < 0 ? k : 0; hr.style.opacity = dx > 0 ? k : 0;
      }
    };
    const end = (target) => {
      fc.classList.remove("drag");
      if (lock === "x") {
        if (Math.abs(dx) >= th()) return fly(fc, dx > 0 ? 1 : -1, c);
        fc.classList.add("anim"); fc.style.transform = ""; hl.style.opacity = hr.style.opacity = 0;
        setTimeout(() => fc.classList.remove("anim"), 330);
      } else if (!lock) {
        const term = target && target.closest && target.closest(".term");
        if (term) showPop(term); else flip(fc);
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
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(fc); }
      else if (e.key === "ArrowRight") fly(fc, 1, c); else if (e.key === "ArrowLeft") fly(fc, -1, c);
    });
  }

  /* =========================================================
     YER TUTUCU SEKMELER ve BİLGİ (yedekleme)
     ========================================================= */
  const soonView = (id, title, msg) => () => { setTab(id); view.innerHTML = `<h1 class="page-h">${title}</h1><div class="panel soon">${ic("clock")}<div>${msg}</div></div>`; };
  function info() {
    setTab("info");
    view.innerHTML = `<h1 class="page-h">Bilgi</h1><p class="page-sub">Sınav bilgileri, puan sistemi ve puan hesaplayıcı son aşamada bu sayfaya eklenecek.</p>
      <h2 class="sec-h">Yedekleme</h2>
      <div class="rows">
        <button class="rowbtn" id="bk">${ic("download")}<div class="t">İlerlemeyi indir<small>Kart kutuları ve test sonuçları JSON dosyası olarak</small></div></button>
        <button class="rowbtn" id="rs">${ic("upload")}<div class="t">Dosyadan geri yükle<small>Bu cihazdaki ilerlemenin yerine geçer</small></div></button>
        <button class="rowbtn" id="rst">${ic("reset")}<div class="t">İlerlemeyi sıfırla<small>Bütün kart kutuları ve test sonuçları silinir</small></div></button>
        <button class="rowbtn" id="lo">${ic("lock")}<div class="t">Bu cihazda şifreyi unut<small>Bir sonraki açılışta şifre sorulur</small></div></button>
      </div><input type="file" id="file" accept="application/json,.json" hidden>
      <p class="mute" style="font-size:14px;margin-top:14px">Son kayıt: ${new Date(S.u).toLocaleString("tr-TR")}</p>`;
    $("#bk").onclick = () => {
      const blob = new Blob([JSON.stringify({ app: APP, v: VER, tarih: new Date().toISOString(), state: S }, null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `genel-muhasebe-yedek-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast("Yedek indirildi");
    };
    let pending = null;
    $("#rs").onclick = () => {
      if (pending) { S = Object.assign(fresh(), pending); save(); pending = null; toast("İlerleme geri yüklendi"); return home(); }
      $("#file").click();
    };
    $("#file").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (j.app !== APP || !j.state || typeof j.state.cards !== "object") throw 0;
        pending = j.state; const n = Object.keys(j.state.cards).length;
        const r = $("#rs"); r.classList.add("armed");
        r.querySelector(".t").innerHTML = `Geri yüklemeyi onaylamak için yeniden dokunun<small>${new Date(j.tarih).toLocaleString("tr-TR")} tarihli yedek · ${n} kart kaydı. Mevcut ilerlemenin üzerine yazılacak.</small>`;
      } catch { toast("Bu dosya bir Genel Muhasebe yedeği değil"); }
      e.target.value = "";
    };
    $("#rst").onclick = (e) => {
      const b = e.currentTarget;
      if (b.classList.contains("armed")) { S = fresh(); save(); SESSION = null; toast("İlerleme sıfırlandı"); return info(); }
      b.classList.add("armed"); b.querySelector("small").textContent = "Silmek için yeniden dokunun";
      setTimeout(() => { if (b.isConnected) { b.classList.remove("armed"); b.querySelector("small").textContent = "Bütün kart kutuları ve test sonuçları silinir"; } }, 4000);
    };
    $("#lo").onclick = () => { ls.del("gm_key"); location.reload(); };
  }

  /* =========================================================
     BAŞLAT
     ========================================================= */
  async function start() {
    applyTheme(); buildTabs();
    $("#themeBtn").onclick = () => {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      ls.set("gm2_theme", dark ? "light" : "dark"); applyTheme();
    };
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
  function enter() { C = buildContent(RAW); $("#lock").hidden = true; $("#app").hidden = false; route(); }
  start();
})();
