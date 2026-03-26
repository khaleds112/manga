const esbuild = require("esbuild");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

async function build() {
  await esbuild.build({
    entryPoints: [path.join(root, "src", "background.ts")],
    outfile: path.join(dist, "src", "background.js"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["chrome110"],
    sourcemap: false,
    legalComments: "none"
  });

  await esbuild.build({
    entryPoints: [path.join(root, "src", "content", "contentScript.ts")],
    outfile: path.join(dist, "src", "content", "contentScript.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["chrome110"],
    sourcemap: false,
    legalComments: "none"
  });

  await esbuild.build({
    entryPoints: [path.join(root, "src", "popup", "popup.ts")],
    outfile: path.join(dist, "src", "popup", "popup.js"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["chrome110"],
    sourcemap: false,
    legalComments: "none"
  });

  await esbuild.build({
    entryPoints: [path.join(root, "src", "options", "options.ts")],
    outfile: path.join(dist, "src", "options", "options.js"),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["chrome110"],
    sourcemap: false,
    legalComments: "none"
  });
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
