import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve("public/web/original-source/res");
const wanted = new Set([
  "bu_start_register.xml",
  "bu_start_recover.xml",
  "login_bottom_sheet_bg.xml",
  "edit_start_recovery.xml",
  "login_empty_icon.xml"
]);
const colors = new Set(["ab_bg_dark_start", "continue_font", "color_text_disabled"]);
async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const entry of entries) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(file);
    else if (wanted.has(entry.name)) {
      console.log("\n===== APK RESOURCE " + path.relative(root, file) + " =====");
      console.log(await readFile(file, "utf8").catch(() => "[binary resource]"));
    } else if (/^values(?:-[\w-]+)?$/.test(path.basename(dir)) && entry.name.endsWith(".xml")) {
      const text = await readFile(file, "utf8");
      for (const name of colors) {
        const match = text.match(new RegExp("<(?:color|item)[^>]*name=[\"']" + name + "[\"'][^>]*>[\\s\\S]*?<\\/(?:color|item)>"));
        if (match) console.log("\n===== APK COLOR " + name + " =====\n" + match[0]);
      }
    } else if (/login_empty_icon\.(?:png|webp|jpg)$/i.test(entry.name)) {
      console.log("APK ICON FILE: " + path.relative(root, file));
    }
  }
}
await walk(root);
