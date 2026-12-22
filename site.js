"use strict";
const config = window.PARENTBLOOM;
const active = config.SEND_ENABLED === true;
function valid(key, host) {
  try {
    const url = new URL(config[key]);
    return url.protocol === "https:" && !url.username && !url.password &&
      (!host || host.test(url.hostname));
  } catch { return false; }
}
const resources = {
  contact: "Contact", emailConsent: "Email consent", unsubscribe: "Unsubscribe",
  guidelines: "Group guidelines", refunds: "Refunds"
};
const ready = active && ["contact","emailConsent","unsubscribe"].every(k => valid(k));
const sales = ready && config.cohortStart && valid("refunds") && valid("guidelines") &&
  ["full","monthly"].every(k => valid(k, /^buy\.stripe\.com$/)) && config.full !== config.monthly;
const available = {
  contact: active && valid("contact"),
  zoom: ready && config.webinarPacific && valid("calendar") && valid("zoom", /(^|\.)zoom\.(us|com)$/),
  calendar: ready && config.webinarPacific && valid("calendar"),
  full: sales, monthly: sales, refunds: active && valid("refunds")
};
if (config.webinarPacific) {
  document.querySelectorAll("[data-time]").forEach(el => el.textContent = config.webinarPacific);
}
const start = document.querySelector("#start");
if (start && config.cohortStart) start.textContent = config.cohortStart;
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
// Consent lasts for this document only. Never infer a conversion from a page visit.
if (ready && /^\d{5,20}$/.test(config.pixelId) && !navigator.globalPrivacyControl &&
    navigator.doNotTrack !== "1" && !location.search && !location.hash) {
  const button = document.querySelector("#tracking");
  button.hidden = false;
  button.onclick = () => {
    if (window.fbq) {
      window.fbq("consent","revoke");
      button.hidden = true;
      return;
    }
    const fbq = window.fbq = function(...args) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    window._fbq = fbq;
    fbq("set","autoConfig",false,config.pixelId);
    fbq("init",config.pixelId);
    fbq("track","PageView");
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(script);
    button.textContent = "Withdraw Meta consent";
  };
}
