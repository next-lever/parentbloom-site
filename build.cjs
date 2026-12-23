// Export only public static files. Pass a new output directory for direct uploads.
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

async function build() {
  const out = path.resolve(process.argv[2] || "dist");
  const origin = new URL(process.env.SITE_ORIGIN || process.env.CF_PAGES_URL ||
    (process.env.VERCEL_URL && "https://" + process.env.VERCEL_URL) ||
    "https://parentbloom-site.pages.dev");
  if (origin.protocol !== "https:" || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) throw Error("Expected HTTPS site origin");
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error("Use an empty export directory");
  fs.mkdirSync(out, {recursive: true});
  fs.mkdirSync(path.join(out, "members"), {recursive:true});
  for (const name of ["members/portal.js", "members/portal.css", "_headers", "_redirects", "styles.css", "config.js", "site.js",
                      "favicon.svg", "park.svg", "social.svg", "hali.png"]) {
    fs.copyFileSync(path.join(__dirname, name), path.join(out, name));
  }
  const pages = ["index.html", "confirm.html", ...["links", "register", "thank-you", "program",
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
