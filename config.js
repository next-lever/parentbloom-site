// Public values only. No credentials or individual join links.
window.PARENTBLOOM = Object.freeze({
  SEND_ENABLED: false,
  installmentCapVerified: false, // Keep monthly checkout closed until Stripe evidence and release approval.
  webinarPacific: "", // Approved date and time with Pacific zone label
  zoom: "ops:config/funnel_email_zoom.json#invite_link",           // Private ops binding. Never publish a meeting passcode.
  calendar: "", // Approved Worker /webinar.ics URL only after the session time is set.
  cohortStart: "",
  full: "https://buy.stripe.com/test_7sY4gBa296342Fq9gq8Vi00",           // Sandbox Payment Link, $997 once
  monthly: "https://buy.stripe.com/test_7sYaEZcah4Z0bbWeAK8Vi01",        // Sandbox Payment Link, 3 x $400 monthly
  pixelId: "1707149574256242",
  pageEvent: "PageView",
  leadEvent: "Lead",
  checkoutEvent: "InitiateCheckout",
  contact: "",
  emailConsent: "",
  unsubscribe: "",
  guidelines: "",
  refunds: ""
});
