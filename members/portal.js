"use strict";
(() => {
  const el = id => document.getElementById(id);
  const pick = el("week");
  const options = {method:"POST",cache:"no-store",redirect:"error",credentials:"same-origin"};
  let ticket = location.hash.slice(1);
  // Review links decrypt a read-only snapshot locally, never a paid session.
  const requestedWeek = Number(new URLSearchParams(location.search).get("week"));
  history.replaceState(null,"","/members/");
  const review = ticket.startsWith("review=");
  let snapshot;
  let current = 1;
  let generation = 0;
  function clear() {
    generation++;
    el("library").hidden = el("logout").hidden = true;
    pick.replaceChildren();
    for (const id of ["phase","title","routine","scene","practice","phrase","early","later","reflection"]) {
      el(id).textContent = "";
    }
  }
  function locked(text) {
    clear();
    el("notice").textContent = text;
  }
  async function openWeek(week, focus=true) {
    const attempt = ++generation;
    try {
      let g, weeks;
      if (review) {
        if (!snapshot) return locked("Reopen your review link.");
        g = snapshot[week - 1];
        weeks = snapshot.map(item => item.title);
      } else {
        const response = await fetch("/api/member/guide", {...options,method:"GET",headers:{"X-Week":String(week)}});
        if (attempt !== generation) return;
        if (response.status === 401) return locked("Open your private welcome link to sign in. If it has expired, contact the program team.");
        if (!response.ok) throw Error();
        ({guide:g,weeks} = await response.json());
      }
      if (attempt !== generation) return;
      if (g.week !== week || weeks.length !== 12) throw Error();
      current = week;
      pick.replaceChildren(...weeks.map((title,i)=>new Option((i+1)+" · "+title,String(i+1))));
      pick.value = String(week);
      for (const id of ["title","routine","scene","practice","phrase","early","later","reflection"]) {
        el(id).textContent = g[id];
      }
      el("phase").textContent = "Week "+week+" of 12 · "+g.phase;
      el("notice").textContent = "";
      el("prev").disabled = week===1;
      el("next").disabled = week===12;
      el("library").hidden = el("logout").hidden = false;
      if (focus) el("title").focus();
    } catch {
      if (attempt === generation) locked("The library is unavailable. Try your private welcome link again later.");
    }
  }
  pick.onchange = () => openWeek(Number(pick.value));
  el("next").onclick = () => openWeek(current+1);
  el("prev").onclick = () => openWeek(current-1);
  el("print").onclick = () => window.print();
  el("logout").onclick = async () => {
    clear();
    if (review) {
      snapshot = null;
      return locked("Review closed. Reopen the private review link to return.");
    }
    try {
      const response = await fetch("/api/member/logout", options);
      if (response.status !== 204) throw Error();
      locked("Signed out. Use your private welcome link to return.");
    } catch {
      locked("Sign-out could not be confirmed. Clear this site’s cookies on a shared device.");
    }
  };
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", e => { if (e.persisted && (review || !document.body.hasAttribute("data-static-review"))) openWeek(current,false); });
  async function start() {
    if (review) {
      try {
        const raw = ticket.slice(7);
        ticket = "";
        if (!/^[a-f0-9]{64}$/.test(raw)) throw Error();
        const bytes = Uint8Array.from(raw.match(/../g), pair => parseInt(pair,16));
        const key = await crypto.subtle.importKey("raw",bytes,"AES-GCM",false,["decrypt"]);
        const response = await fetch("/members/review.json",{cache:"no-store",credentials:"omit",redirect:"error"});
        if (!response.ok) throw Error();
        const encoded = await response.json();
        const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
        const data = await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(encoded.iv)},key,decode(encoded.data));
        snapshot = JSON.parse(new TextDecoder().decode(data));
        if (snapshot.length !== 12) throw Error();
        document.querySelector(".label").textContent = "Private review · 12 weeks";
        el("logout").textContent = "Close review";
        return openWeek(Number.isInteger(requestedWeek) && requestedWeek >= 1 && requestedWeek <= 12 ? requestedWeek : 1,false);
      } catch {
        snapshot = null;
        return locked("Review unavailable. Open the latest private review link.");
      }
    }
    if (document.body.hasAttribute("data-static-review")) {
      ticket = "";
      return locked("Open the private review link to see Weeks 1–12.");
    }
    if (ticket) {
      try {
        if (!/^access=[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(ticket)) throw Error();
        const result = await fetch("/api/member/access", {...options,headers:{Authorization:"Bearer "+ticket.slice(7)}});
        if (result.status !== 204) throw Error();
      } catch {
        return locked("This link couldn’t be opened. Check your welcome email or contact the program team.");
      } finally { ticket = ""; }
    }
    await openWeek(1,false);
  }
  start();
})();
