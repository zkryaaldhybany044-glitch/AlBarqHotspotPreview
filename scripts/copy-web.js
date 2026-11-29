"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const source = path.join(root, "index.html");
const sourceAssets = path.join(root, "assets");
const targetDir = path.join(root, "www");
const targetAssets = path.join(targetDir, "assets");

if (!fs.existsSync(source)) throw new Error("index.html is missing");
if (!fs.existsSync(sourceAssets)) throw new Error("assets/ is missing");

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, path.join(targetDir, "index.html"));
fs.rmSync(targetAssets, { recursive: true, force: true });
fs.cpSync(sourceAssets, targetAssets, { recursive: true });

console.log("Copied index.html and local fonts/libraries into www/");
