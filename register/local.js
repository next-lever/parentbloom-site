"use strict";
(() => {
  const box = document.querySelector("#capture");
  const form = box.querySelector("form");
  const status = box.querySelector("[role=status]");
  const button = form.querySelector("button");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (location.hostname !== "127.0.0.1" || window.PARENTBLOOM.SEND_ENABLED !== false) return;
    button.disabled = true;
    try {
      const result = await fetch("/api/register", {
        method: "POST", headers: {"Content-Type": "application/json"},
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          email: form.querySelector("#address").value,
          class_email: form.querySelector("#permission").checked,
          recording: form.querySelector("#recording").checked
        })
      });
      if (!result.ok || (await result.json()).status !== "dry_run") throw Error();
      form.reset();
      form.hidden = true;
      status.textContent = "Test registration saved. One confirmation is queued locally. No email was sent or seat reserved.";
    } catch {
      status.textContent = "Couldn’t confirm your test registration. Check the test address and try again.";
      button.disabled = false;
    }
    status.focus();
  });
})();
