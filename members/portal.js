"use strict";
(() => {
  const el = id => document.getElementById(id);
  const pick = el("week");
  const options = {method:"POST",cache:"no-store",redirect:"error",credentials:"same-origin"};
  let ticket = location.hash.slice(1);
  history.replaceState(null,"","/members/");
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
      const response = await fetch("/api/member/guide", {...options,method:"GET",headers:{"X-Week":String(week)}});
      if (attempt !== generation) return;
      if (response.status === 401) return locked("Open your private welcome link to sign in. If it has expired, contact the program team.");
      if (!response.ok) throw Error();
      const {guide:g,weeks} = await response.json();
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
    try {
      const response = await fetch("/api/member/logout", options);
      if (response.status !== 204) throw Error();
      locked("Signed out. Use your private welcome link to return.");
    } catch {
      locked("Sign-out could not be confirmed. Clear this site’s cookies on a shared device.");
    }
  };
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", e => { if (e.persisted) openWeek(current,false); });
  async function start() {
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
