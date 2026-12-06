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

  /* Menu section chips follow the reader */
  $$(".chips").forEach((nav) => {
    const chips = $$("a", nav);
    const byId = new Map(chips.map((a) => [a.getAttribute("href").slice(1), a]));
    if ("IntersectionObserver" in window) {
      const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const a = byId.get(e.target.id); if (!a) return;
        chips.forEach((c) => c.classList.toggle("on", c === a));
        nav.scrollTo({ left: a.offsetLeft - 20, behavior: reduce ? "auto" : "smooth" });
      }), { rootMargin: "-30% 0px -60% 0px" });
      byId.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
    }
    chips.forEach((a) => a.addEventListener("click", () => {
      const s = document.getElementById(a.getAttribute("href").slice(1));
      if (!s) return;
      s.classList.add("flash"); setTimeout(() => s.classList.remove("flash"), 1400);
    }));
  });

  /* Catering request: checks the basics, sends nothing on the concept */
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
      $("[data-receipt]", receipt).textContent = `We'd call ${name.value.trim()} at ${tel.value.trim()} about your event${when}${count}.`;
      receipt.hidden = false;
      const sb = $('button[type="submit"]', form);
      if (window.btnKit) window.btnKit.text(sb, "Request noted"); else sb.textContent = "Request noted";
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

    // Hero: the frame straightens and rises, the name drifts apart, the lamps hang back.
    if ($(".hero .wm-xl")) {
      const hero = { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.6 };
      gsap.fromTo(".hero-frame", { rotationY: -14, rotationX: 6, y: 0 }, { rotationY: 4, rotationX: 0, y: -90, ease: "none", scrollTrigger: hero });
      gsap.to(".wm-1", { xPercent: -10, ease: "none", scrollTrigger: hero });
      gsap.to(".wm-3", { xPercent: 14, ease: "none", scrollTrigger: hero });
      gsap.to(".lamps", { yPercent: 30, ease: "none", scrollTrigger: hero });
      gsap.from(".wm-xl .wm-l", { yPercent: 70, opacity: 0, duration: 1.3, stagger: 0.1, ease: "power4.out", delay: root.classList.contains("pt-open") ? 0.45 : 0.1 });
      gsap.from(".hero-frame", { opacity: 0, scale: 0.92, duration: 1.4, ease: "power3.out", delay: 0.35 });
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
    $$(".tbl-head > *, .voices .pull, .q, .sec-head > *").forEach((el) => {
      gsap.from(el, { y: 44, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 88%" } });
    });
    if ($(".page-sub .page-head h1")) gsap.from(".page-head h1", { yPercent: 40, opacity: 0, duration: 1.2, ease: "power4.out", delay: root.classList.contains("pt-open") ? 0.45 : 0.1 });

    addEventListener("load", () => ST.refresh());
    document.fonts?.ready.then(() => ST.refresh());
  }

  // Same-page links glide (the phone home page's nav, the cue, "Set your own table")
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

  /* ---------- Set the table ---------- */
  const tbl = $(".tbl");
  if (tbl) {
    const top_ = $(".tbl-top", tbl), list = $$(".td", tbl);
    const status = $(".tbl-status", tbl), totalEl = $("[data-total]", tbl), itemsEl = $("[data-items]", tbl), badge = $("[data-badge]", tbl);
    const clear = $(".tbl-clear", tbl);
    const SLOTS = [[30, 36, -8], [70, 34, 7], [50, 68, -3], [22, 74, 11], [78, 72, -12], [50, 22, 4]];
    const MAX = SLOTS.length;
    const set = new Map(); // dish no -> { el, slot }
    const choice = (li) => {
      const r = $("input:checked", li);
      return r ? { label: r.dataset.label, price: parseFloat(r.dataset.price) } : { label: "", price: parseFloat($(".td-price", li).dataset.price) };
    };
    const money = (v) => v.toFixed(2);
    const render = () => {
      let total = 0;
      const names = [];
      set.forEach((v, n) => {
        const li = list.find((l) => l.dataset.n === String(n));
        const c = choice(li);
        total += c.price;
        names.push(`${li.dataset.name}${c.label ? " (" + c.label + ")" : ""}`);
      });
      totalEl.textContent = money(total);
      itemsEl.innerHTML = names.map((t) => `<li>${t}</li>`).join("");
      const n = set.size;
      status.textContent = n ? `${n} ${n === 1 ? "plate" : "plates"} on the table${n === MAX ? ", and that's a full table" : ""}. Menu total ${money(total)}.` : "The table is empty.";
      badge.textContent = n ? `${n} · ${money(total)}` : "";
      top_.classList.toggle("has", n > 0);
      clear.disabled = n === 0;
      list.forEach((li) => {
        const b = $(".td-add", li), on = set.has(Number(li.dataset.n));
        b.disabled = !on && n >= MAX;
      });
    };
    const freeSlot = () => { const used = new Set([...set.values()].map((v) => v.slot)); return SLOTS.findIndex((_, i) => !used.has(i)); };
    const add = (li) => {
      const n = Number(li.dataset.n), slot = freeSlot();
      if (slot < 0) return;
      const [l, t, r] = SLOTS[slot];
      const el = document.createElement("div");
      el.className = "tp";
      el.style.cssText = `--l:${l}%;--t:${t}%;--r:${r}deg;--z:${slot + 1}`;
      el.innerHTML = `<img src="${$(".td-img", li).getAttribute("src")}" alt="">`;
      top_.append(el);
      set.set(n, { el, slot });
      li.classList.add("on");
      $(".td-add", li).setAttribute("aria-pressed", "true");
      if (!reduce && gsap) {
        const a = $(".td-img", li).getBoundingClientRect(), b = el.getBoundingClientRect();
        const onScreen = a.bottom > 0 && a.top < innerHeight;
        if (onScreen) {
          gsap.from(el, { x: a.left + a.width / 2 - (b.left + b.width / 2), y: a.top + a.height / 2 - (b.top + b.height / 2), scale: a.width / b.width, rotation: -120, duration: 0.9, ease: "power3.inOut" });
        } else {
          gsap.from(el, { yPercent: -60, scale: 1.3, opacity: 0, rotation: -40, duration: 0.7, ease: "power3.out" });
        }
      }
      render();
    };
    const remove = (li) => {
      const n = Number(li.dataset.n), v = set.get(n);
      if (!v) return;
      set.delete(n);
      li.classList.remove("on");
      $(".td-add", li).setAttribute("aria-pressed", "false");
      if (!reduce && gsap) gsap.to(v.el, { y: -40, scale: 1.12, opacity: 0, rotation: "+=30", duration: 0.45, ease: "power2.in", onComplete: () => v.el.remove() });
      else v.el.remove();
      render();
    };
    list.forEach((li) => {
      $(".td-add", li).addEventListener("click", () => (set.has(Number(li.dataset.n)) ? remove(li) : add(li)));
      $$("input", li).forEach((r) => r.addEventListener("change", render));
    });
    clear.addEventListener("click", () => { list.forEach((li) => set.has(Number(li.dataset.n)) && remove(li)); });
    render();
  }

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
