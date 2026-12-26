import {
  copyFileSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
for (const page of ["previews", "tiles", "agenda", "receipt"])
  copyFileSync("dist/index.html", "dist/" + page + ".html");
// Give each gallery build its own asset URLs so an installed worker cannot
// pair fresh gallery HTML with an older list of concepts.
let logos = readFileSync("dist/logos.html", "utf8");
for (const extension of ["css", "js"]) {
  const file = "nexus-logos." + extension;
  const digest = createHash("sha256")
    .update(readFileSync("dist/" + file))
    .digest("hex")
    .slice(0, 12);
  const versioned = "nexus-logos-" + digest + "." + extension;
  renameSync("dist/" + file, "dist/" + versioned);
  logos = logos.replace("./" + file, "./" + versioned);
}
writeFileSync("dist/logos.html", logos);
writeFileSync(
  "dist/logos-11-20.html",
  logos
    .replace(
      "<title>Nexus logo concepts</title>",
      "<title>Nexus logo designs 11–20</title>",
    )
    .replace(
      "<h1>Choose the Nexus logo</h1>",
      "<h1>Nexus logo designs 11–20</h1>",
    )
    .replace(
      'href="./logos-11-20.html">View designs 11–20 →',
      'href="./logos.html">View all 20 designs →',
    )
    .replace('data-set="all"', 'data-set="new"'),
);
writeFileSync(
  "dist/n-letter-designs.html",
  logos
    .replace(
      "<title>Nexus logo concepts</title>",
      "<title>Ten N designs for Nexus</title>",
    )
    .replace(
      "<h1>Choose the Nexus logo</h1>",
      "<h1>Ten N designs for Nexus</h1>",
    )
    .replace(
      'href="./logos-11-20.html">View designs 11–20 →',
      'href="./logos.html">View earlier logo concepts →',
    )
    .replace('data-set="all"', 'data-set="letters"'),
);
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== "sw.js")
  .map((entry) => (entry.parentPath + "/" + entry.name).slice(4))
  .sort();
const hash = createHash("sha256");
for (const path of files) hash.update(path).update(readFileSync("dist" + path));
const worker = readFileSync("worker.js", "utf8");
writeFileSync(
  "dist/sw.js",
  "const assets=" +
    JSON.stringify(files) +
    ';const version="aster-shell-' +
    hash.update(worker).digest("hex") +
    '";\n' +
    worker,
);
