/** 校验 messages/*.json 三语键一致性、占位符一致性与英文未翻译字符（参考 im-web/scripts/check-i18n.cjs）。 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const zh = JSON.parse(fs.readFileSync(path.join(root, "messages/zh-CN.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(root, "messages/en.json"), "utf8"));
const ja = JSON.parse(fs.readFileSync(path.join(root, "messages/ja.json"), "utf8"));

const errors = [];
const zhKeys = Object.keys(zh);

function placeholders(str) {
  return [...String(str).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
}

for (const key of zhKeys) {
  if (!en[key]) errors.push(`Missing en key: ${key}`);
  else {
    if (/[\u3400-\u9fff]/.test(en[key])) errors.push(`Untranslated CJK in en: ${key}`);
    if (placeholders(zh[key]) !== placeholders(en[key])) {
      errors.push(`Placeholder mismatch (zh vs en): ${key}`);
    }
  }
  if (!ja[key]) errors.push(`Missing ja key: ${key}`);
  else if (placeholders(zh[key]) !== placeholders(ja[key])) {
    errors.push(`Placeholder mismatch (zh vs ja): ${key}`);
  }
}

for (const key of Object.keys(en)) {
  if (!zh[key]) errors.push(`Extra en key not in zh-CN: ${key}`);
}
for (const key of Object.keys(ja)) {
  if (!zh[key]) errors.push(`Extra ja key not in zh-CN: ${key}`);
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(`${zhKeys.length} i18n keys verified across zh-CN, en, and ja.`);
