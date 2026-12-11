(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  const fmt = (n) => n.toLocaleString("en-US");

  /* ---------- Age gate ---------- */
  const gate = $("#ageGate");
  if (!store.get("le3o9_age_ok", false)) {
    gate.hidden = false;
    document.body.style.overflow = "hidden";
    $("#ageYes").focus();
  }
  $("#ageYes").addEventListener("click", () => {
    store.set("le3o9_age_ok", true);
    gate.hidden = true;
    document.body.style.overflow = "";
  });
  $("#ageNo").addEventListener("click", () => {
    $(".age-card").innerHTML =
      '<div class="age-logo">👋</div><h2>Sorry!</h2><p>le3o9 is only available to players aged 18 and over. Come back when you\'re older.</p>';
  });

  /* ---------- Mobile nav ---------- */
  const toggle = $("#navToggle");
  const links = $("#navLinks");
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  $$("a", links).forEach((a) => a.addEventListener("click", () => {
    links.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  }));

  /* ---------- Game filters ---------- */
  $$(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      $$(".chip").forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-selected", "false"); });
      chip.classList.add("active");
      chip.setAttribute("aria-selected", "true");
      const f = chip.dataset.filter;
      $$(".game").forEach((g) => g.classList.toggle("hide", f !== "all" && g.dataset.cat !== f));
    });
  });
  $$(".game").forEach((g) => g.addEventListener("click", () => {
    $("#signup").scrollIntoView({ behavior: "smooth" });
  }));

  /* ---------- Demo slot machine ---------- */
  const SYMBOLS = ["🍋", "🍒", "🔔", "⭐", "💎", "7️⃣", "🍇"];
  // Weighted pool — lemons are rarer on purpose for the jackpot
  const POOL = ["🍒", "🍒", "🍒", "🔔", "🔔", "🔔", "⭐", "⭐", "⭐", "🍇", "🍇", "🍇", "💎", "💎", "7️⃣", "7️⃣", "🍋"];
  const BETS = [50, 100, 250, 500, 1000];
  const START = 5000;
  const reels = [$("#r0"), $("#r1"), $("#r2")];
  const balanceEl = $("#balance");
  const betEl = $("#bet");
  const msg = $("#slotMsg");
  const spinBtn = $("#spinBtn");
  const refill = $("#refill");
  const slot = $(".slot");

  let balance = store.get("le3o9_demo_balance", START);
  let betIdx = 1;
  let spinning = false;

  const pick = () => POOL[Math.floor(Math.random() * POOL.length)];
  const cellH = () => reels[0].parentElement.clientHeight;

  function render() {
    balanceEl.textContent = "🪙 " + fmt(balance);
    betEl.textContent = fmt(BETS[betIdx]);
    refill.hidden = balance >= BETS[0];
    spinBtn.disabled = spinning || balance < BETS[betIdx];
    store.set("le3o9_demo_balance", balance);
  }

  function setReel(reel, symbol) {
    reel.style.transition = "none";
    reel.style.transform = "translateY(0)";
    reel.innerHTML = `<div>${symbol}</div>`;
  }
  reels.forEach((r) => setReel(r, SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]));

  function spinReel(reel, finalSymbol, duration) {
    return new Promise((resolve) => {
      const current = reel.firstElementChild ? reel.firstElementChild.textContent : "🍋";
      const count = 18 + Math.floor(duration / 120);
      const seq = [current];
      for (let i = 0; i < count; i++) seq.push(SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)]);
      seq.push(finalSymbol);
      reel.innerHTML = seq.map((s) => `<div>${s}</div>`).join("");
      reel.style.transition = "none";
      reel.style.transform = "translateY(0)";
      void reel.offsetHeight; // force reflow
      reel.style.transition = `transform ${duration}ms cubic-bezier(.17,.67,.24,1.02)`;
      reel.style.transform = `translateY(-${(seq.length - 1) * cellH()}px)`;
      const done = () => { setReel(reel, finalSymbol); resolve(); };
      reel.addEventListener("transitionend", done, { once: true });
      setTimeout(() => { if (reel.childElementCount > 1) done(); }, duration + 150); // fallback
    });
  }

  function payout(r, bet) {
    const [a, b, c] = r;
    if (a === b && b === c) {
      if (a === "🍋") return { win: bet * 50, text: "🍋 JACKPOT! 🍋", big: true };
      if (a === "💎") return { win: bet * 25, text: "Diamond triple!", big: true };
      if (a === "7️⃣") return { win: bet * 15, text: "Lucky sevens!", big: true };
      return { win: bet * 8, text: "Triple match!" };
    }
    if (a === b || b === c || a === c) return { win: bet * 2, text: "Nice pair!" };
    return { win: 0, text: "So close — spin again!" };
  }

  async function spin() {
    const bet = BETS[betIdx];
    if (spinning || balance < bet) return;
    spinning = true;
    balance -= bet;
    msg.className = "slot-msg";
    msg.textContent = "Spinning…";
    slot.classList.remove("jackpot");
    render();

    const result = [pick(), pick(), pick()];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await Promise.all(reels.map((r, i) => reduce ? (setReel(r, result[i]), Promise.resolve()) : spinReel(r, result[i], 1100 + i * 450)));

    const { win, text, big } = payout(result, bet);
    balance += win;
    msg.textContent = win ? `${text} +${fmt(win)} coins` : text;
    msg.classList.add(win ? "win" : "lose");
    if (big) slot.classList.add("jackpot");
    spinning = false;
    render();
  }

  spinBtn.addEventListener("click", spin);
  $("#betUp").addEventListener("click", () => { if (!spinning && betIdx < BETS.length - 1) { betIdx++; render(); } });
  $("#betDown").addEventListener("click", () => { if (!spinning && betIdx > 0) { betIdx--; render(); } });
  refill.addEventListener("click", () => {
    balance += START;
    msg.className = "slot-msg win";
    msg.textContent = "🎁 5,000 free coins added!";
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && document.activeElement === spinBtn) { e.preventDefault(); spin(); }
  });
  render();

  /* ---------- Signup form ---------- */
  $("#signupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#email");
    const out = $("#formMsg");
    out.className = "form-msg";
    if (!email.value || !email.checkValidity()) {
      out.textContent = "Please enter a valid email address.";
      out.classList.add("err");
      email.focus();
      return;
    }
    if (!$("#ageCheck").checked) {
      out.textContent = "Please confirm you're 18+ and accept the Terms.";
      out.classList.add("err");
      return;
    }
    // TODO: connect to your signup backend / API here.
    out.textContent = "🎉 You're in! Check your inbox to claim 1,000,000 free coins.";
    out.classList.add("ok");
    e.target.reset();
    $("#ageCheck").checked = false;
  });

  /* ---------- Reveal on scroll ---------- */
  const targets = $$(".section-head, .game, .card, .steps li, .quote, .faq details, .cta-box");
  if ("IntersectionObserver" in window) {
    targets.forEach((t) => t.classList.add("reveal"));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    targets.forEach((t) => io.observe(t));
  }

  $("#year").textContent = new Date().getFullYear();
})();
