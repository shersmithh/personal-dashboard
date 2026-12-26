import {
  copyFileSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
for (const page of ["previews", "tiles", "agenda", "receipt"])
  copyFileSync("dist/index.html", "dist/" + page + ".html");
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
