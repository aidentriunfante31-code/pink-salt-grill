(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = window.matchMedia("(max-width: 767px)");
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const seg = (p, a, b) => clamp((p - a) / (b - a));

  /* Header goes dark while it sits over a lamp-lit section */
  const top = $(".top");
  const darks = $$("[data-dark]");
  const headerTheme = () => {
    const y = top.offsetHeight + 2; // the band just under the header
    top.classList.toggle("on-dark", darks.some((s) => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
  };

  /* Phones: the home page is one long page, so its links jump within it */
  const anchored = $$("a[data-anchor]");
  anchored.forEach((a) => (a.dataset.page = a.getAttribute("href")));
  const syncLinks = () => {
    const onePage = document.body.classList.contains("page-home") && phone.matches;
    anchored.forEach((a) => a.setAttribute("href", onePage ? a.dataset.anchor : a.dataset.page));
  };
  syncLinks();
  phone.addEventListener?.("change", syncLinks);

  /* Open now, in the restaurant's own time zone */
  const HOURS = { 0: [600, 1080], 1: null, 2: [690, 1230], 3: [690, 1230], 4: [690, 1230], 5: [690, 1230], 6: [600, 1230] };
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const fmt = (m) => {
    const h = Math.floor(m / 60), mm = m % 60, h12 = ((h + 11) % 12) + 1;
    return `${h12}${mm ? ":" + String(mm).padStart(2, "0") : ""} ${h < 12 ? "am" : "pm"}`;
  };
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
    const get = (t) => parts.find((p) => p.type === t).value;
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
    const mins = (parseInt(get("hour"), 10) % 24) * 60 + parseInt(get("minute"), 10);
    const today = HOURS[day];
    let msg;
    if (today && mins >= today[0] && mins < today[1]) {
      document.body.classList.add("is-open");
      msg = `Open now until ${fmt(today[1])}`;
    } else if (today && mins < today[0]) {
      msg = `Closed now. Opens today at ${fmt(today[0])}`;
    } else {
      let d = day, offset = 0;
      do { d = (d + 1) % 7; offset++; } while (!HOURS[d]);
      msg = `Closed now. Opens ${offset === 1 ? "tomorrow" : DAYS[d]} at ${fmt(HOURS[d][0])}`;
    }
    $$("[data-status-text]").forEach((t) => (t.textContent = msg));
    $$(`.hours li[data-day="${day}"]`).forEach((r) => r.classList.add("today"));
  } catch (e) { /* keep the static hours line */ }

  /* ---------- The kitchen: a four-chapter film that plays itself once you reach it ---------- */
  const kitchen = $(".kitchen");
  let kitchenCheck = () => {};
  if (kitchen && !reduce) {
    kitchen.classList.add("live");
    const stage = $(".stage", kitchen);
    const clips = $$(".k-clip", kitchen);
    const lines = $$(".k-line", kitchen), rail = $$(".k-rail li", kitchen);
    const tc = $(".k-tc-n", kitchen), pp = $(".k-pp", kitchen);
    const HOLD = 5600; // each chapter's screen time, a little longer than its 4.4 s loop
    let ch = -1, timer = 0, running = false, paused = false, warmed = false;
    // the first scene's poster shows straight away, so the stage is never black while video loads
    clips[0].classList.add("on"); lines[0].classList.add("on"); rail[0]?.classList.add("on");
    // autoplay refused (iPhone Low Power Mode, data saver): hold this frame and offer the play button
    const blocked = (err) => {
      if (!err || err.name !== "NotAllowedError" || paused) return;
      stop(); paused = true;
      pp.setAttribute("aria-pressed", "true");
      pp.setAttribute("aria-label", "Play the kitchen film");
      stage.classList.add("held");
    };

    const show = (i) => {
      ch = (i + clips.length) % clips.length;
      clips.forEach((v, k) => {
        if (k === ch) {
          v.classList.add("on");
          try { v.currentTime = 0; } catch (e) { /* not loaded yet */ }
          v.play().catch(blocked);
        } else if (v.classList.contains("on")) {
          v.classList.remove("on");
          setTimeout(() => { if (!v.classList.contains("on")) v.pause(); }, 1400); // after the dissolve
        }
      });
      lines.forEach((el, k) => el.classList.toggle("on", k === ch));
      rail.forEach((li, k) => li.classList.toggle("on", k === ch));
      tc.textContent = String(ch + 1).padStart(2, "0");
      stage.classList.toggle("open", ch === clips.length - 1); // the letterbox opens for the table
    };
    const next = () => { show(ch + 1); timer = setTimeout(next, HOLD); };
    const start = () => {
      if (running || paused) return;
      running = true;
      if (!warmed) { warmed = true; clips.forEach((v) => { v.preload = "auto"; }); }
      if (ch < 0) show(0); else clips[ch].play().catch(blocked);
      timer = setTimeout(next, HOLD);
    };
    const stop = () => {
      if (!running) return;
      running = false; clearTimeout(timer);
      clips.forEach((v) => v.pause());
    };
    kitchenCheck = () => {
      const r = kitchen.getBoundingClientRect();
      if (!warmed && r.top < window.innerHeight * 1.5) { warmed = true; clips.forEach((v) => { v.preload = "auto"; }); }
      const seen = r.top < window.innerHeight * 0.7 && r.bottom > window.innerHeight * 0.3;
      if (seen && !document.hidden) start(); else stop();
    };
    pp.addEventListener("click", () => {
      paused = !paused;
      stage.classList.remove("held");
      pp.setAttribute("aria-pressed", String(paused));
      pp.setAttribute("aria-label", paused ? "Play the kitchen film" : "Pause the kitchen film");
      if (paused) stop(); else kitchenCheck();
    });
    document.addEventListener("visibilitychange", kitchenCheck);
  }

  const onScroll = () => {
    headerTheme();
    revealHangs();
    kitchenCheck();
  };
  let hq = false;
  window.addEventListener("scroll", () => { if (!hq) { hq = true; requestAnimationFrame(() => { hq = false; onScroll(); }); } }, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("load", onScroll);
  document.fonts?.ready.then(onScroll);

  /* Phone call bar: waits until the hero's own buttons have scrolled away */
  const callbar = $(".callbar");
  const heroActions = $(".hero .actions");
  if (callbar && heroActions && "IntersectionObserver" in window) {
    new IntersectionObserver(([e]) => callbar.classList.toggle("on", !e.isIntersecting && e.boundingClientRect.top < 0)).observe(heroActions);
  } else if (callbar) callbar.classList.add("on");

  /* Best sellers hang themselves on the wall as you arrive */
  function revealHangs() {
    $$(".hang:not(.in)").forEach((el, i) => {
      if (reduce || el.getBoundingClientRect().top < window.innerHeight * 0.9) setTimeout(() => el.classList.add("in"), (i % 3) * 110);
    });
    // social logos slide out of their buttons as the row arrives
    $$(".socials:not(.in)").forEach((el) => {
      if (reduce || el.getBoundingClientRect().top < window.innerHeight * 0.92) el.classList.add("in");
    });
  }
  onScroll();

  /* Menu: section links on the side (the current one is marked while scrolling) and a filter for what's on the plate */
  $$("[data-menu-filter]").forEach((box) => {
    const menu = box.closest(".menu");
    const res = $(".mres", menu);
    const blocks = $$("[data-cat]", res);
    const cards = $$(".dish", res);
    const count = $(".mcount", box), none = $(".mempty", res);
    const sel = $("select", box);
    const links = $$(".mside-l a", menu);

    // phones: a "jump to section" dropdown built from the same links (CSS hides it on desktop)
    const jumpWrap = document.createElement("span");
    jumpWrap.className = "msel msel-jump";
    const jump = document.createElement("select");
    jump.setAttribute("aria-label", "Jump to a menu section");
    jump.add(new Option("Jump to section", ""));
    links.forEach((a) => jump.add(new Option(a.textContent, a.getAttribute("href").slice(1))));
    jumpWrap.append(jump);
    sel.closest(".msel").after(jumpWrap);
    jump.addEventListener("change", () => {
      const t = jump.value && document.getElementById(jump.value);
      if (!t) return;
      // same glide as the section links: let the shared click handler scroll it
      const a = links.find((l) => l.getAttribute("href") === "#" + jump.value);
      if (window.__lenis && a) a.click(); else t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });

    const apply = (diet) => {
      cards.forEach((c) => { c.hidden = diet !== "all" && !c.dataset.tags.split(" ").includes(diet); });
      blocks.forEach((b) => {
        b.hidden = b.classList.contains("msec") ? !$$(".dish:not([hidden])", b).length : diet !== "all";
      });
      $(".boards", res).hidden = $$(".board", res).every((b) => b.hidden);
      links.forEach((a) => { const t = $(a.getAttribute("href"), menu); a.parentElement.hidden = !!(t && t.hidden); });
      $$("option", jump).forEach((o) => { if (o.value) { const t = document.getElementById(o.value); o.hidden = o.disabled = !!(t && t.hidden); } });
      const n = cards.filter((c) => !c.closest("[hidden]")).length;
      count.textContent = diet === "all" ? "" : `${n} ${n === 1 ? "dish" : "dishes"}`;
      none.hidden = blocks.some((b) => !b.hidden);
    };
    sel.value = "all";
    sel.addEventListener("change", () => {
      apply(sel.value);
      const top = res.getBoundingClientRect().top;
      if (top < 0) res.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });

    // mark the section in view
    const byId = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const seen = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => seen.set(en.target.id, en.isIntersecting));
      const cur = blocks.find((b) => seen.get(b.id) && !b.hidden);
      links.forEach((a) => a.removeAttribute("aria-current"));
      if (cur && byId.get(cur.id)) byId.get(cur.id).setAttribute("aria-current", "true");
      jump.value = cur && byId.get(cur.id) ? cur.id : "";
    }, { rootMargin: "-30% 0px -60% 0px" });
    blocks.forEach((b) => b.id && io.observe(b));
    box.hidden = false;
    apply("all");
  });

  /* Menu calculator: each price has a +, and a tab on the side of the screen opens the running total (adds up an order; it sends nothing) */
  $$(".menu").forEach((menu) => {
    const calc = $("[data-calc]", menu);
    if (!calc) return;
    const tab = $(".calc-tab", calc), panel = $(".calc-panel", calc), linesEl = $("[data-lines]", calc);
    const totalEl = $("[data-total]", calc), countEl = $("[data-count]", calc), status = $("[data-status]", calc);
    const tabText = $("[data-tab]", calc), empty = $("[data-empty]", calc), clear = $("[data-clear]", calc);
    const lines = new Map(); // key -> { name, opt, price, qty, rows: [price rows on the menu] }
    const money = (v) => v.toFixed(2);
    const keyOf = (b) => [b.dataset.name, b.dataset.opt, b.dataset.price].join("|");
    const mk = (cls, label, text) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = cls; b.setAttribute("aria-label", label);
      if (text) b.textContent = text;
      return b;
    };

    const change = (k, by) => {
      const l = lines.get(k);
      if (!l) return;
      l.qty = Math.max(0, l.qty + by);
      if (!l.qty) lines.delete(k);
      render();
    };

    const render = () => {
      let total = 0, n = 0;
      linesEl.replaceChildren();
      lines.forEach((l, k) => {
        total += l.price * l.qty; n += l.qty;
        const li = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = l.opt ? `${l.name}, ${l.opt}` : l.name;
        const q = document.createElement("span"); q.className = "cl-q";
        const out = document.createElement("output"); out.textContent = l.qty;
        const less = mk("sub", `Remove one ${l.name} ${l.opt}`.trim()), more = mk("add", `Add one ${l.name} ${l.opt}`.trim());
        more.innerHTML = "<i aria-hidden=\"true\"></i>";
        less.addEventListener("click", () => change(k, -1));
        more.addEventListener("click", () => change(k, 1));
        q.append(less, out, more);
        const p = document.createElement("span"); p.className = "cl-p"; p.textContent = money(l.price * l.qty);
        li.append(name, q, p);
        linesEl.append(li);
      });
      $$(".add[data-name]", menu).forEach((b) => {
        const l = lines.get(keyOf(b)), pt = $(".pp", b.parentElement), less = $(".sub", b.parentElement);
        b.classList.toggle("on", !!l);
        if (l) pt.dataset.q = l.qty; else delete pt.dataset.q;
        if (less) less.hidden = !l;
      });
      totalEl.textContent = money(total);
      countEl.textContent = n; countEl.hidden = !n;
      tabText.textContent = n ? `Total ${money(total)}` : "Calculator";
      tab.setAttribute("aria-label", n ? `Calculator: ${n} ${n === 1 ? "item" : "items"}, total ${money(total)}` : "Open the calculator");
      status.textContent = n ? `${n} ${n === 1 ? "item" : "items"}, total ${money(total)}` : "Your total is empty.";
      empty.hidden = !!n; linesEl.hidden = !n; clear.hidden = !n;
    };
    const show = (open) => {
      panel.hidden = !open;
      tab.setAttribute("aria-expanded", String(open));
      if (open) $(".calc-x", calc).focus();
    };

    $$(".add[data-name]", menu).forEach((b) => {
      const less = mk("sub", `Remove one ${b.dataset.name} ${b.dataset.opt}`.trim());
      less.hidden = true;
      b.before(less);
      less.addEventListener("click", () => change(keyOf(b), -1));
      b.addEventListener("click", () => {
        const k = keyOf(b), l = lines.get(k);
        if (l) l.qty += 1;
        else lines.set(k, { name: b.dataset.name, opt: b.dataset.opt, price: parseFloat(b.dataset.price), qty: 1 });
        render();
        if (!reduce) { tab.classList.remove("bump"); void tab.offsetWidth; tab.classList.add("bump"); }
      });
    });
    tab.addEventListener("click", () => show(panel.hidden));
    $(".calc-x", calc).addEventListener("click", () => { show(false); tab.focus(); });
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") { show(false); tab.focus(); } });
    clear.addEventListener("click", () => { lines.clear(); render(); $(".calc-x", calc).focus(); });
    calc.hidden = false;
    // the tab only shows while the menu is on screen; leaving the menu closes the panel
    const showTab = (on) => {
      calc.classList.toggle("in", on);
      if (!on && !panel.hidden) show(false);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([e]) => showTab(e.isIntersecting), { rootMargin: "-20% 0px -20% 0px" }).observe(menu);
    } else showTab(true);
    render();
  });

  /* Catering request: checks the basics, then hands off to a phone call (nothing is sent from the page) */
  $$(".cat-form").forEach((form) => {
    const receipt = $(".receipt", form);
    const mark = (input, msg) => {
      const err = document.getElementById(input.getAttribute("aria-describedby"));
      input.setAttribute("aria-invalid", msg ? "true" : "false");
      if (err) err.textContent = msg || "";
      return !msg;
    };
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (form.elements.company_website.value) return;
      const { name, phone: tel, date, guests } = form.elements;
      const digits = tel.value.replace(/\D/g, "");
      let ok = true;
      ok = mark(name, name.value.trim() ? "" : "Please add your name so we know who to ask for.") && ok;
      ok = mark(tel, digits.length >= 10 ? "" : "Please add a phone number with area code, like 661 260 3502.") && ok;
      let dateMsg = "";
      if (date.value) {
        const d = new Date(date.value + "T12:00:00"), t = new Date(); t.setHours(0, 0, 0, 0);
        if (d < t) dateMsg = "That date has already passed. Pick an upcoming date.";
      }
      ok = mark(date, dateMsg) && ok;
      ok = mark(guests, guests.value && Number(guests.value) < 1 ? "Guests should be 1 or more." : "") && ok;
      if (!ok) { $('[aria-invalid="true"]', form).focus(); return; }
      const when = date.value ? ` for ${new Date(date.value + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}` : "";
      const count = guests.value ? ` (${guests.value} guests)` : "";
      $("[data-receipt]", receipt).textContent = `Tell us it's ${name.value.trim()}, calling about an event${when}${count}.`;
      receipt.hidden = false;
      const sb = $('button[type="submit"]', form);
      sb.hidden = true; // the call button in the note takes over
    });
  });

  /* ---------- Page transition: a pink plate opens from where you tapped; the next page lifts it away ---------- */
  const PT = "psg-pt";
  if (root.classList.contains("pt-arrive")) {
    try { sessionStorage.removeItem(PT); } catch (e) { /* private mode */ }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.classList.add("pt-open");
      root.classList.remove("pt-arrive");
      setTimeout(() => root.classList.remove("pt-open"), 950);
    }));
  }
  addEventListener("pageshow", (e) => { if (e.persisted) root.classList.remove("pt-leave", "pt-arrive", "pt-open"); });
  if (!reduce) {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || /^(tel|mailto|sms):/.test(href)) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) return; // same page
      e.preventDefault();
      const pt = $(".pt");
      if (pt) { pt.style.setProperty("--px", e.clientX + "px"); pt.style.setProperty("--py", e.clientY + "px"); }
      try { sessionStorage.setItem(PT, "1"); } catch (err) { /* fine, no arrival wipe */ }
      root.classList.add("pt-leave");
      setTimeout(() => { location.href = url.href; }, 640);
    });
  }

  /* ---------- Motion: smooth scroll (wheel and touch) and scroll-driven scenes ---------- */
  const gsap = window.gsap, ST = window.ScrollTrigger;
  let lenis = null;
  const topH = () => $(".top").offsetHeight;
  if (!reduce && gsap && ST) {
    gsap.registerPlugin(ST);
    ST.config({ ignoreMobileResize: true }); // the phone address bar sliding in and out must not re-measure every scene
    if (window.Lenis) {
      // syncTouch puts finger scrolling through the same smoothing as the wheel, so pinned scenes move with the finger
      lenis = new window.Lenis({ duration: 1.1, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.09, touchInertiaMultiplier: 28, allowNestedScroll: true });
      window.__lenis = lenis;
      lenis.on("scroll", ST.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    }

    // Hero walk-in: the scroll is pinned while it plays the walk from the street into the dining room.
    const walk = $(".walk-frame");
    if (walk) {
      const N = +walk.dataset.walk, cv = $("canvas", walk), cx = cv.getContext("2d"), imgs = [];
      let cur = 0;
      const draw = () => {
        let k = cur; while (k > 0 && !(imgs[k] && imgs[k].complete && imgs[k].naturalWidth)) k--; // nearest frame already loaded
        const im = imgs[k]; if (!im || !im.naturalWidth) return;
        const W = cv.width, H = cv.height, s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
        const w = im.naturalWidth * s, h = im.naturalHeight * s;
        cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
      };
      const size = () => { const d = Math.min(devicePixelRatio || 1, 2); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; draw(); };
      for (let i = 0; i < N; i++) { const im = new Image(); im.decoding = "async"; im.src = "assets/walk/w" + String(i + 1).padStart(3, "0") + ".webp"; im.onload = () => { if (i <= cur) draw(); }; imgs.push(im); }
      size(); addEventListener("resize", size); walk.classList.add("walk-live");
      gsap.matchMedia().add({ wide: "(min-width: 768px)", narrow: "(max-width: 767px)" }, (ctx) => {
        const { wide } = ctx.conditions, f = { i: 0 };
        // a hero taller than the screen pins once all of it is in view
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: ".hero", start: () => wide && $(".hero").offsetHeight > innerHeight - topH() ? "bottom bottom" : "top " + topH(), end: () => "+=" + innerHeight * (wide ? 1.4 : 1.6), pin: true, scrub: 0.4, anticipatePin: 1, invalidateOnRefresh: true,
            onUpdate: (st) => walk.classList.toggle("walked", st.progress > 0.92) },
        });
        tl.to(f, { i: N - 1, duration: 10, onUpdate: () => { const n = Math.round(f.i); if (n !== cur) { cur = n; draw(); } } }, 0);
        return () => size();
      });
      gsap.from(".wm-xl .wm-l", { yPercent: 70, opacity: 0, duration: 1.3, stagger: 0.1, ease: "power4.out", delay: root.classList.contains("pt-open") ? 0.45 : 0.1 });
    }

    // The serving scene (pinned, scrubbed): Sisig comes down onto the table, then the rest of the table arrives.
    const serve = $(".serve");
    if (serve) {
      serve.classList.add("live");
      gsap.matchMedia().add({ wide: "(min-width: 768px)", narrow: "(max-width: 767px)" }, (ctx) => {
        const { wide } = ctx.conditions;
        const sides = $$(".sv-side", serve);
        const from = [[-120, -140, -40], [140, -150, 35], [-130, 150, 30], [150, 140, -35], [190, 0, 50]];
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: serve, start: "top top", end: () => "+=" + innerHeight * (wide ? 2.6 : 2.1), pin: true, scrub: 0.8, anticipatePin: 1, invalidateOnRefresh: true },
        });
        tl.fromTo(".sv-main", { yPercent: -170, xPercent: wide ? 30 : 10, scale: 0.5, rotation: -70, rotationX: 50 },
          { yPercent: 0, xPercent: 0, scale: 1, rotation: -8, rotationX: 0, duration: 4, ease: "power2.out" }, 0)
          .fromTo(".sv-num", { xPercent: 18, opacity: 0.4 }, { xPercent: 0, opacity: 1, duration: 3.2, ease: "power1.out" }, 0)
          .fromTo(".sv-copy", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.4 }, 2.4)
          .to(".sv-copy", { opacity: 0, y: -30, duration: 1 }, 5.4)
          .to(".sv-num", { opacity: 0, duration: 1 }, 5.4)
          .to(".sv-main", { scale: wide ? 0.7 : 0.62, rotation: 4, duration: 2.2, ease: "power2.inOut" }, 5.6);
        sides.forEach((el, i) => {
          const [x, y, r] = from[i % from.length];
          tl.fromTo(el, { xPercent: x * (wide ? 1.6 : 1.2), yPercent: y * 1.4, rotation: r, opacity: 0 },
            { xPercent: 0, yPercent: 0, rotation: (i % 2 ? 1 : -1) * (6 + i * 3), opacity: 1, duration: 2.4, ease: "power3.out" }, 5.9 + i * 0.25);
        });
        tl.fromTo(".sv-copy2", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.3 }, 7.6).to({}, { duration: 0.8 });
      });
    }

    // Reveals
    $$(".voices .pull, .q, .sec-head > *").forEach((el) => {
      gsap.from(el, { y: 44, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
    });
    if ($(".page-sub .page-head h1")) gsap.from(".page-head h1", { yPercent: 40, opacity: 0, duration: 1.2, ease: "power4.out", delay: root.classList.contains("pt-open") ? 0.45 : 0.1 });

    addEventListener("load", () => ST.refresh());
    document.fonts?.ready.then(() => ST.refresh());
  }

  // Same-page links glide (the phone home page's nav, the cue)
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || !lenis) return;
    const id = a.getAttribute("href");
    const t = id.length > 1 && document.getElementById(id.slice(1));
    if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { offset: -topH() - 8, duration: 1.4 });
    history.replaceState(null, "", id);
  });

  /* Doors lean toward a mouse pointer */
  if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$(".door").forEach((d) => {
      d.addEventListener("pointermove", (e) => {
        const r = d.getBoundingClientRect();
        d.style.setProperty("--ry", (((e.clientX - r.left) / r.width - 0.5) * 9).toFixed(2) + "deg");
        d.style.setProperty("--rx", ((0.5 - (e.clientY - r.top) / r.height) * 7).toFixed(2) + "deg");
      });
      d.addEventListener("pointerleave", () => { d.style.setProperty("--rx", "0deg"); d.style.setProperty("--ry", "0deg"); });
    });
  }
})();
