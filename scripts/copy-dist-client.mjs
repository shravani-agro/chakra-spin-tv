import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const outputPublic = join(process.cwd(), ".output", "public");
const netlifyDist = join(process.cwd(), "dist");
const distClient = join(process.cwd(), "dist", "client");

const sourceDir = existsSync(outputPublic)
  ? outputPublic
  : existsSync(join(netlifyDist, "assets"))
    ? netlifyDist
    : null;

if (!sourceDir) {
  console.error("Missing build output directory (.output/public or dist/assets) after vite build.");
  process.exit(1);
}

rmSync(distClient, { recursive: true, force: true });
mkdirSync(distClient, { recursive: true });

if (sourceDir === netlifyDist) {
  for (const entry of readdirSync(netlifyDist)) {
    if (entry === "client") continue;
    cpSync(join(netlifyDist, entry), join(distClient, entry), { recursive: true });
  }
} else {
  cpSync(sourceDir, distClient, { recursive: true });
}

const assetsDir = join(distClient, "assets");
const assetFiles = existsSync(assetsDir) ? readdirSync(assetsDir) : [];
const entryJs = assetFiles.find((f) => /^index-.*\.js$/.test(f));
const entryCss = assetFiles.find((f) => /^styles-.*\.css$/.test(f));

if (!existsSync(join(distClient, "index.html")) && entryJs) {
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Royal Zodiac — Live Open Result</title>
    <link rel="icon" href="/favicon.ico" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=Cinzel:wght@500;700;900&family=Marcellus&display=swap" />
    ${entryCss ? `<link rel="stylesheet" href="/assets/${entryCss}" />` : ""}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/assets/${entryJs}"></script>
  </body>
</html>
`;
  writeFileSync(join(distClient, "index.html"), html, "utf8");
}

const fallbackTarget = existsSync(join(distClient, "_shell.html")) ? "/_shell.html" : "/index.html";
writeFileSync(join(distClient, "_redirects"), `/* ${fallbackTarget} 200\n`, "utf8");
console.log(`Prepared ${distClient} from ${sourceDir} for Netlify deployment.`);
