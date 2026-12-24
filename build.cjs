// Export only public static files. Pass a new output directory for direct uploads.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

async function build() {
  const out = path.resolve(process.argv[2] || "dist");
  const settings = fs.readFileSync(path.join(__dirname, "config.js"), "utf8");
  if (!/SEND_ENABLED:\s*false,/.test(settings)) throw Error("Review export requires sending disabled");
  const origin = new URL(process.env.SITE_ORIGIN || "https://" + fs.readFileSync(path.join(__dirname, "CNAME"), "utf8").trim());
  if (origin.protocol !== "https:" || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) throw Error("Expected HTTPS site origin");
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error("Use an empty export directory");
  fs.mkdirSync(out, {recursive: true});
  fs.mkdirSync(path.join(out, "members"), {recursive:true});
  for (const name of ["CNAME", "members/review.json", "members/portal.js", "members/portal.css", "styles.css", "config.js", "site.js",
                      "favicon.svg", "park.svg", "social.svg", "hali.png"]) {
    fs.copyFileSync(path.join(__dirname, name), path.join(out, name));
  }
  // Review builds have no live providers, even when opened with a return URL.
  fs.writeFileSync(path.join(out, "config.js"),
    "window.PARENTBLOOM = Object.freeze({SEND_ENABLED:false, installmentCapVerified:false, pixelId:'', zoom:'', full:'', monthly:''});");
  const pages = ["index.html", "confirm.html", ...["preview", "waitlist-confirmation", "confirmation", "replay", "links", "register", "thank-you", "program",
    "enroll", "privacy", "terms", "members"].map(route => route + "/index.html")];
  // Only these two reviewed video/caption pairs can enter the static export.
  const media = process.env.PB_VIDEO_DIR;
  const players = new Map();
  if (media) {
    for (const key of ["training", "plan"]) {
      const files = [key + ".mp4", key + ".vtt"];
      if (!files.some(file => fs.existsSync(path.join(media, file)))) continue;
      for (const file of files) fs.copyFileSync(path.join(media, file), path.join(out, file));
      const label = key === "training" ? "Free training preview" : "The Hard Moments Plan preview";
      players.set(key, `<video controls playsinline preload="metadata" aria-label="${label}" src="/${key}.mp4">
<track kind="captions" srclang="en" label="English" src="/${key}.vtt" default></video>`);
    }
  }
  for (const name of pages) {
    let html = fs.readFileSync(path.join(__dirname, name), "utf8");
    if (name === "members/index.html") {
      html = html.replace('<body>', '<body data-static-review>');
    } else if (!html.includes('name="robots"')) {
      html = html.replace('</head>', '<meta name="robots" content="noindex,nofollow,noarchive"></head>');
    }
    if (!name.startsWith("members/") && !name.startsWith("preview/")) {
      html = html.replace('<main id="main">', '<main id="main"><div class="webinar-bar review-bar"><span>Review only · No emails or charges &nbsp; </span><a href="/preview/" aria-label="Review only · No emails or charges · All pages"><span>All pages →</span><span class="review-badge">Review only</span></a></div>');
    }
    if (name === "thank-you/index.html") {
      html = html.replace(/<p class="lead" id="message">.*?<\/p>/,
        '<p class="lead" id="message">This is a walkthrough. No registration or purchase was made.</p>');
    }
    html = html.replace(/<!-- preview:(training|plan) -->[\s\S]*?<!-- end-preview -->/g,
      (still, key) => players.get(key) || still);
    const image = "https://parentbloom-site.pages.dev/social.svg";
    if (!html.includes(image)) throw Error("Missing social image in " + name);
    const dest = path.join(out, name);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, html.replace(image, origin.origin + "/social.png"));
  }
  await sharp(path.join(out, "social.svg")).png().toFile(path.join(out, "social.png"));
}
build().catch(error => { console.error(error.message); process.exitCode = 1; });
