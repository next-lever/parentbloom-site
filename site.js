"use strict";
const config = window.PARENTBLOOM;
const active = config.SEND_ENABLED === true;
const placeholder = /test|demo|sample|example|placeholder|replace|your[_-]|sandbox|dummy|changeme|insert|todo|tbd|x{5}|123456789|987654321/i;

function valid(key) {
  try {
    const value = config[key];
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password ||
        /[\s<>\\{}]/.test(value) || placeholder.test(decodeURIComponent(value))) return false;
    if (key === "calendar") return url.pathname === "/webinar.ics" && !url.search && !url.hash;
    if (key === "zoom") {
      return /^(?:[a-z0-9-]+\.)*zoom\.(us|com)$/.test(url.host) &&
        /^\/(?:webinar|meeting)\/register\/[A-Za-z0-9_-]{12,}\/?$/.test(url.pathname) &&
        !url.search && (!url.hash || url.hash === "#/registration");
    }
    if (key === "full" || key === "monthly") {
      return url.host === "buy.stripe.com" && !url.hash && !url.search &&
        /^\/[A-Za-z0-9]{14,64}\/?$/.test(url.pathname) && new Set(url.pathname).size > 5;
    }
    return true;
  } catch { return false; }
}

const resources = {
  contact: "Contact", emailConsent: "Email consent", unsubscribe: "Unsubscribe",
  guidelines: "Group guidelines", refunds: "Refunds"
};
const ready = active && ["contact", "emailConsent", "unsubscribe"].every(valid);
const sales = ready && config.cohortStart && valid("refunds") && valid("guidelines") &&
  valid("full") && valid("monthly") &&
  new URL(config.full).pathname.replace(/\/$/, "") !== new URL(config.monthly).pathname.replace(/\/$/, "");
const available = {
  contact: active && valid("contact"),
  zoom: ready && config.webinarPacific && valid("calendar") && valid("zoom"),
  calendar: ready && config.webinarPacific && valid("calendar"),
  full: sales, monthly: sales && config.installmentCapVerified === true, refunds: active && valid("refunds")
};
if (config.webinarPacific && !placeholder.test(config.webinarPacific)) {
  document.querySelectorAll("[data-time]").forEach(el => el.textContent = config.webinarPacific);
}
const start = document.querySelector("#start");
if (start && config.cohortStart && !placeholder.test(config.cohortStart)) start.textContent = config.cohortStart;
document.querySelectorAll("[data-link]").forEach(link => {
  const key = link.dataset.link;
  if (available[key]) {
    link.href = config[key];
    link.hidden = false;
  }
});
document.querySelectorAll("[data-off]").forEach(el => el.hidden = Boolean(available[el.dataset.off]));
if (active) for (const [key,label] of Object.entries(resources)) {
  if (!valid(key)) continue;
  const link = document.createElement("a");
  link.href = config[key];
  link.textContent = label;
  document.querySelector("#resources").append(link);
}

const find = id => document.getElementById(id);
const returning = Boolean(find("heading"));
const query = new URLSearchParams(location.search);
const interest = query.get("interest");
const via = query.get("via");
const choices = new Map([
  ["zoom", "Free live webinar"],
  ["full", "The Hard Moments Plan · Pay in full"],
  ["monthly", "The Hard Moments Plan · Monthly payments"]
]);

// A returning visitor can find or remove a device-only choice.
for (const link of document.querySelectorAll('a[href^="/thank-you/?interest="]')) {
  const key = new URL(link.href).searchParams.get("interest");
  if (!choices.has(key) || available[key]) continue;
  try {
    const stored = localStorage.getItem(key === "zoom" ? "pb.webinar" : "pb.program");
    if (stored === key) link.textContent = key === "zoom" ? "View saved webinar →" : "View saved choice →";
  } catch { /* The confirmation page explains unavailable storage. */ }
}

function showChoice(key) {
  const webinar = key === "zoom";
  const storageKey = webinar ? "pb.webinar" : "pb.program";
  find("kind").textContent = choices.get(key);
  find("heading").textContent = "Your choice";
  find("message").textContent = webinar
    ? "Come back to the webinar page when registration opens. No seat has been reserved."
    : "Return to the program page when enrollment opens. You haven’t enrolled or been charged.";
  find("back").href = webinar ? "/register/" : "/program/#enrollment";
  find("back").textContent = webinar ? "Back to the webinar →" : "Back to the program →";
  find("detail").textContent = "On this device only";
  find("explain").textContent = "No contact details were collected. You won’t receive emails or reminders.";
  try {
    localStorage.setItem(storageKey, key);
    find("heading").textContent = webinar ? "Webinar saved on this device." : "Payment choice saved on this device.";
    find("forget").hidden = false;
    find("forget").onclick = () => {
      try {
        if (localStorage.getItem(storageKey) === key) localStorage.removeItem(storageKey);
        history.replaceState(null, "", location.pathname);
        find("heading").textContent = "Your next steps";
        find("saved").textContent = "This choice was removed.";
        find("detail").textContent = "On this device only";
        find("message").textContent = webinar ? "Return to see the next class date." : "Return to compare payment options.";
        find("forget").hidden = true;
      } catch { find("saved").textContent = "Clear this site’s data in your browser to remove your choice."; }
    };
  } catch {
    find("saved").textContent = "Saving is unavailable in this browser. Bookmark the page instead.";
  }
}

if (returning && choices.has(interest) && !available[interest]) {
  showChoice(interest);
} else if (returning && via === "zoom" && available.zoom) {
  find("kind").textContent = "Webinar registration";
  find("heading").textContent = "Check your inbox.";
  find("message").textContent = "Keep your class invitation handy. Please keep the link private.";
  find("detail").textContent = "Save the time";
  find("explain").textContent = "The replay opens within 24 hours and stays available for seven days.";
  find("schedule").hidden = false;
} else if (returning && ["full", "monthly"].includes(via) && available[via]) {
  find("kind").textContent = choices.get(via);
  find("heading").textContent = "Check your payment receipt.";
  find("message").textContent = "After payment succeeds, Stripe sends your receipt. Keep it for your records.";
  find("detail").textContent = "Weekly coaching";
  find("explain").textContent = "Classes meet on Tuesdays at 7:00 PM Pacific. Open the private link in your welcome email for your weekly guides.";
}

// Consent lasts for this page. Never forward arbitrary query strings or personal URLs.
const safeLocation = (!location.search || (returning && /^\?via=(zoom|monthly|full)$/.test(location.search))) &&
  (!location.hash || location.hash === "#enrollment");
const pixel = config.pixelId;
if (active && safeLocation && /^[1-9]\d{13,15}$/.test(pixel) && new Set(pixel).size > 3 &&
    !placeholder.test(pixel) && !navigator.globalPrivacyControl && navigator.doNotTrack !== "1") {
  const button = find("tracking");
  button.hidden = false;
  let enabled = false;
  button.onclick = () => {
    if (enabled) {
      enabled = false;
      window.fbq("consent", "revoke");
      button.hidden = true;
      return;
    }
    enabled = true;
    const fbq = window.fbq = function(...args) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    window._fbq = fbq;
    fbq("set", "autoConfig", false, pixel);
    fbq("init", pixel);
    fbq("track", config.pageEvent);
    if (returning && via === "zoom" && available.zoom) {
      try {
        const key = "pb.lead." + config.webinarPacific;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          fbq("track", config.leadEvent);
        }
      } catch { /* No conversion without deduplication. */ }
    }
    if (sales) {
      document.querySelectorAll('a[data-link="full"],a[data-link="monthly"]').forEach(link => {
        link.addEventListener("click", () => {
          if (enabled && available[link.dataset.link]) fbq("track", config.checkoutEvent);
        });
      });
    }
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(script);
    button.textContent = "Withdraw Meta consent";
  };
}

// Unnamed, read-only sample fields. Navigate locally without serializing any form data.
for (const form of document.querySelectorAll(".practice-form")) {
  const checks = [...form.querySelectorAll("input[required]")];
  const error = form.querySelector(".form-error");
  for (const consent of checks) {
    consent.addEventListener("invalid", event => {
      event.preventDefault();
      consent.setAttribute("aria-invalid", "true");
      consent.setAttribute("aria-describedby", "form-info form-error");
      error.textContent = checks.length > 1 ? "Check both boxes to preview confirmation. Nothing will be sent." : "Check the box to preview confirmation. Nothing will be sent.";
      if (consent === checks.find(box => !box.checked)) consent.focus();
    });
    consent.addEventListener("change", () => {
      if (checks.every(box => box.checked)) error.textContent = "";
      consent.removeAttribute("aria-invalid");
      consent.setAttribute("aria-describedby", "form-info");
    });
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    location.assign(form.getAttribute("action"));
  });
}

// This illustrated walkthrough is replaced by native video at build time when media is supplied.
for (const film of document.querySelectorAll(".film")) {
  const button = film.querySelector(".play-tour");
  if (!button) continue;
  const frames = film.dataset.preview === "plan" ? [
    ["Spot the change", "The last song is ending. Sit beside your child."],
    ["Preview it", "“When the song ends, we turn it off and go to dinner.”"],
    ["Stay close", "“You wanted more. I’ll walk with you.”"]
  ] : [
    ["Spot the change", "The climb slows down. Move closer to the slide."],
    ["Preview it", "“One more slide, then we walk to the gate.”"],
    ["Stay close", "“You wanted another turn. I’ll walk with you.”"]
  ];
  const label = film.querySelector(".still span");
  const text = film.querySelector(".still strong");
  const credit = film.querySelector(".still small");
  const caption = film.querySelector(".tour-caption");
  let index = -1;
  let timer;
  let paused = false;
  text.setAttribute("aria-live", "polite");
  function control(symbol, name) {
    button.firstElementChild.textContent = symbol;
    button.setAttribute("aria-label", name);
    caption.textContent = name + " · Final recording coming soon";
  }
  function pause() {
    clearTimeout(timer);
    timer = null;
    paused = true;
    control("▶", "Resume preview");
  }
  function advance() {
    if (index === frames.length - 1) {
      timer = null;
      control("↻", "Replay preview");
      return;
    }
    index++;
    label.textContent = (index + 1) + " / 3 · " + frames[index][0];
    text.textContent = frames[index][1];
    credit.hidden = true;
    film.classList.add("show-step");
    control("Ⅱ", "Pause preview");
    timer = setTimeout(advance, 6000);
  }
  button.hidden = false;
  button.addEventListener("click", () => {
    if (timer) return pause();
    index = paused ? index - 1 : -1;
    paused = false;
    advance();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && timer) pause();
  });
}

// Illustrative decisions only. No requests, storage, inbox, scheduler or provider calls.
for (const panel of document.querySelectorAll("[data-review]")) {
  const choice = panel.querySelector("select");
  const decision = panel.querySelector(".decision");
  const handoff = panel.querySelector(".handoff");
  const status = panel.querySelector('[role="status"]');
  const advance = panel.querySelector("[data-advance]");
  const checks = [...panel.querySelectorAll('input[type="checkbox"]')];
  const eligible = () => panel.dataset.review === "clip" || ["training", "list"].includes(choice.value);
  const checked = () => eligible() && checks.every(box => box.checked);

  function reset() {
    panel.querySelectorAll("[data-case]").forEach(item => {
      item.hidden = item.dataset.case !== choice.value;
    });
    if (!decision) return;
    decision.hidden = !eligible();
    handoff.hidden = true;
    status.textContent = "";
    checks.forEach(box => box.checked = false);
    advance.disabled = true;
  }
  choice.addEventListener("change", reset);
  window.addEventListener("pageshow", reset);
  reset();
  if (!decision) continue;
  for (const box of checks) {
    box.addEventListener("change", () => {
      handoff.hidden = true;
      status.textContent = "";
      advance.disabled = !checked();
    });
  }
  advance.addEventListener("click", () => {
    if (!checked()) return;
    handoff.hidden = false;
    status.textContent = "Review example only. Nothing was sent or published.";
  });
  panel.querySelector("[data-hold]").addEventListener("click", () => {
    reset();
    status.textContent = "Held for human review. Nothing leaves this page.";
  });
}

const menu = document.querySelector(".menu");
if (menu) {
  document.addEventListener("click", e => { if (!menu.contains(e.target)) menu.open = false; });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
  menu.addEventListener("focusout", e => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
}
