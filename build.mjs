import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(root, "dist");
const assets = await readdir(resolve(root, "assets"), { recursive: true });
const files = [
  "index.html", "styles.css", "app.mjs", "tool-navigation.mjs", "tools.mjs", "er-aids.mjs", "nst.mjs", "trace.mjs", "offline.mjs", "manifest.webmanifest",
  ...assets.filter(name => /\.(png|woff2|txt)$/.test(name)).map(name => "assets/" + name.split(sep).join("/"))
].sort();

const hash = createHash("sha256");
const worker = await readFile(resolve(root, "sw.js"), "utf8");
hash.update(worker);

for (const name of files) {
  const bytes = await readFile(resolve(root, name));
  hash.update(name + "\0").update(bytes);
  const destination = resolve(output, name);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, bytes);
}

const release = hash.digest("hex").slice(0, 16);
const page = resolve(output, "index.html");
const html = await readFile(page, "utf8");
await writeFile(page, html.replace("data-ward-app", `data-ward-app data-ward-release="${release}"`));

const shellFiles = files.filter(name => !name.endsWith(".txt"));
const buildInfo = `const release = ${JSON.stringify(release)};\nconst shellFiles = ${JSON.stringify(shellFiles)};\n`;
await writeFile(resolve(output, "sw.js"), buildInfo + worker);
console.log(`Built ${shellFiles.length} offline resources for release ${release}.`);
