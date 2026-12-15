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
  const html = `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>${entryCss ? `<link rel="stylesheet" href="/assets/${entryCss}" data-precedence="default"/>` : ""}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&amp;family=Cinzel:wght@500;700;900&amp;family=Marcellus&amp;display=swap" data-precedence="default"/><title>Royal Zodiac — Live Open Result</title><link rel="modulepreload" href="/assets/${entryJs}"/><link rel="icon" href="/favicon.ico" type="image/x-icon"/><link rel="preconnect" href="https://fonts.googleapis.com"/></head><body><!--$--><!--$--><!--/$--><!--/$--><script>(self.$R=self.$R||{})["tsr"]=[];self.$_TSR={h(){this.hydrated=!0,this.c()},e(){this.streamEnded=!0,this.c()},c(){this.hydrated&&this.streamEnded&&(delete self.$_TSR,delete self.$R.tsr)},p(e){this.initialized?e():this.buffer.push(e)},buffer:[]};$_TSR.router=($R=>$R[0]={manifest:$R[1]={routes:$R[2]={__root__:$R[3]={preloads:$R[4]=["/assets/${entryJs}"],scripts:$R[5]=[$R[6]={attrs:$R[7]={type:"module",async:!0,src:"/assets/${entryJs}"}}]}}},matches:$R[8]=[$R[9]={i:"__root__#",u:${Date.now()},s:"success",ssr:!0}]})($R["tsr"]);$_TSR.e();</script><script type="module" async="" src="/assets/${entryJs}"></script></body></html>`;
  writeFileSync(join(distClient, "index.html"), html, "utf8");
}

writeFileSync(join(distClient, "_redirects"), "/* /index.html 200\n", "utf8");
console.log(`Prepared ${distClient} from ${sourceDir} for Netlify deployment.`);
