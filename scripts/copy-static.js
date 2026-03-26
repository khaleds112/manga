const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

/** @type {string[]} */
const filesToCopy = [
  "manifest.json",
  "src/popup/popup.html",
  "src/options/options.html"
];

for (const relativeFile of filesToCopy) {
  const sourcePath = path.join(root, relativeFile);
  const targetPath = path.join(dist, relativeFile);
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.copyFileSync(sourcePath, targetPath);
}
