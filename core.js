"use strict";
const jsonc = require("jsonc-parser");
const { parse: parseIcu } = require("@formatjs/icu-messageformat-parser");

const MAX_BYTES = 2 * 1024 * 1024, MAX_DEPTH = 40, MAX_ENTRIES = 50000;
const DANGEROUS = new Set(["__proto__", "prototype", "constructor"]);
const kind = (v) => Array.isArray(v) ? "array" : v === null ? "null" : typeof v;
function lineAt(text, offset) {
  let line = 0, last = -1;
  for (let i = 0; i < offset; i++) if (text.charCodeAt(i) === 10) { line++; last = i; }
  return { line, character: offset - last - 1 };
}
function lineLocator(text) {
  const starts=[0];for(let i=0;i<text.length;i++)if(text.charCodeAt(i)===10)starts.push(i+1);
  return offset=>{let lo=0,hi=starts.length;while(lo+1<hi){const mid=(lo+hi)>>1;if(starts[mid]<=offset)lo=mid;else hi=mid;}return{line:lo,character:offset-starts[lo]};};
}
const escapePart = (s) => String(s).replace(/\\/g, "\\\\").replace(/\./g, "\\.");
const pathName = (parts) => parts.map(escapePart).join(".");
function parseCatalog(text, label = "catalog") {
  if (typeof text !== "string") throw Error(label + " must be text.");
  if (Buffer.byteLength(text, "utf8") > MAX_BYTES) throw Error(label + " exceeds the 2 MB safety limit.");
  const locate=lineLocator(text),errors = [], tree = jsonc.parseTree(text, errors, { allowTrailingComma: false, disallowComments: true });
  if (!tree || errors.length) {
    const e = errors[0] || { error: "unknown", offset: 0 };
    const at = locate(e.offset || 0);
    throw Error(label + ` is not strict JSON (line ${at.line + 1}, column ${at.character + 1}; code ${e.error}).`);
  }
  if (tree.type !== "object") throw Error(label + " root must be a JSON object.");
  const entries = new Map(), seen = new Set(); let count = 0;
  function walk(node, parts, depth) {
    if (depth > MAX_DEPTH) throw Error(label + ` exceeds ${MAX_DEPTH} nesting levels.`);
    if (node.type === "object") {
      const local = new Set();
      for (const prop of node.children || []) {
        const keyNode = prop.children[0], valueNode = prop.children[1], key = keyNode.value;
        if (local.has(key)) { const at = locate(keyNode.offset); throw Error(label + ` has duplicate key "${key}" at line ${at.line + 1}.`); }
        local.add(key);
        if (DANGEROUS.has(key)) { const at = locate(keyNode.offset); throw Error(label + ` contains unsafe key "${key}" at line ${at.line + 1}.`); }
        walk(valueNode, [...parts, key], depth + 1);
      }
      if (parts.length && !(node.children || []).length) add(node, parts);
    } else if (node.type === "array") {
      add(node, parts);
      for (let i = 0; i < (node.children || []).length; i++) walk(node.children[i], [...parts, String(i)], depth + 1);
    } else add(node, parts);
  }
  function add(node, parts) {
    if (++count > MAX_ENTRIES) throw Error(label + ` exceeds ${MAX_ENTRIES} catalog entries.`);
    const path = pathName(parts), start = locate(node.offset), end = locate(node.offset + node.length);
    if (seen.has(path)) throw Error(label + ` has an ambiguous escaped key path: ${path}.`);
    seen.add(path); entries.set(path, { path, value: jsonc.getNodeValue(node), type: node.type === "array" ? "array" : node.type === "object" ? "object" : kind(jsonc.getNodeValue(node)), offset: node.offset, length: node.length, range: { start, end } });
  }
  walk(tree, [], 0);
  return { label, text, entries, value: jsonc.getNodeValue(tree) };
}
function issue(code, severity, path, message, base, target) { return { code, severity, path, message, base: base?.range || null, target: target?.range || null }; }
function compareCatalogs(base, target) {
  const issues = [];
  for (const [path, b] of base.entries) {
    const t = target.entries.get(path);
    if (!t) issues.push(issue("missing", "error", path, `Missing target key: ${path}`, b));
    else if (b.type !== t.type) issues.push(issue("type", "error", path, `Type differs: base ${b.type}, target ${t.type}`, b, t));
    else if (typeof t.value === "string" && !t.value.trim()) issues.push(issue("empty", "warning", path, `Target message is empty: ${path}`, b, t));
  }
  for (const [path, t] of target.entries) if (!base.entries.has(path)) issues.push(issue("extra", "warning", path, `Target-only key: ${path}`, null, t));
  return { issues, counts: issues.reduce((a, x) => (a[x.code] = (a[x.code] || 0) + 1, a), { missing: 0, extra: 0, empty: 0, type: 0 }) };
}
function collectIcu(message, locale = "en") {
  let ast;
  try { ast = parseIcu(message, { captureLocation: true, requiresOtherClause: false }); }
  catch (e) { return { error: `Invalid ICU message: ${e.message}`, args: new Map(), warnings: [] }; }
  const args = new Map(), warnings = [], literals = [];
  function walk(nodes) {
    for (const n of nodes || []) {
      if (n.type === 0) { if (n.location) literals.push(n.location); continue; }
      if (n.type === 7) continue;
      if (n.type === 8) { args.set(n.value, "tag"); walk(n.children); continue; }
      if (n.value) {
        const type = n.type === 5 ? "select" : n.type === 6 ? (n.pluralType === "ordinal" ? "selectordinal" : "plural") : n.type === 2 ? "number" : n.type === 3 ? "date" : n.type === 4 ? "time" : "argument";
        if (args.has(n.value) && args.get(n.value) !== type) warnings.push(`Argument ${n.value} uses conflicting types (${args.get(n.value)} and ${type}).`);
        args.set(n.value, type);
      }
      if (n.options) {
        if (!Object.hasOwn(n.options, "other")) warnings.push(`${n.value} ${n.type === 5 ? "select" : "plural"} is missing required other branch.`);
        if (n.type === 6 && locale) {
          let allowed;
          try { allowed = new Set(Intl.PluralRules.supportedLocalesOf([locale]).length ? new Intl.PluralRules(locale, { type: n.pluralType === "ordinal" ? "ordinal" : "cardinal" }).resolvedOptions().pluralCategories : []); }
          catch { allowed = new Set(); warnings.push(`Locale ${locale} is not supported for plural-category validation.`); }
          for (const key of Object.keys(n.options)) if (!key.startsWith("=") && allowed.size && !allowed.has(key)) warnings.push(`Plural category ${key} is not valid for locale ${locale}.`);
        }
        for (const option of Object.values(n.options)) walk(option.value);
      }
    }
  }
  walk(ast); return { ast, args, warnings, literals };
}
function collectI18next(message) {
  const args = new Map(); let m;
  const re = /\{\{\s*([A-Za-z_$][\w$.-]*)(?:\s*,[^}]*)?\s*\}\}/g;
  while ((m = re.exec(message))) args.set(m[1], "argument");
  return { args, warnings: [], literals: [] };
}
function analyzeMessages(base, target, { syntax = "icu", locale = "en" } = {}) {
  const issues = [];
  if (syntax === "plain") return issues;
  for (const [path, b] of base.entries) {
    const t = target.entries.get(path); if (!t || typeof b.value !== "string" || typeof t.value !== "string") continue;
    const parse = syntax === "i18next" ? collectI18next : collectIcu;
    const ba = syntax === "icu" ? parse(b.value, null) : parse(b.value), ta = parse(t.value, locale);
    if (ba.error) issues.push(issue("base-message", "warning", path, ba.error, b));
    for (const w of ba.warnings || []) issues.push(issue("base-message", "warning", path, `Base message makes placeholder comparison incomplete: ${w}`, b));
    if (ta.error) { issues.push(issue("target-message", "error", path, ta.error, b, t)); continue; }
    for (const w of ta.warnings || []) issues.push(issue("message-rule", /^Plural category |^Locale /.test(w)?"warning":"error", path, w, b, t));
    if (ba.error) continue;
    for (const [name, type] of ba.args) {
      if (!ta.args.has(name)) issues.push(issue("placeholder-missing", "error", path, `Target is missing placeholder ${name}.`, b, t));
      else if (ta.args.get(name) !== type) issues.push(issue("placeholder-type", "error", path, `Placeholder ${name} differs: base ${type}, target ${ta.args.get(name)}.`, b, t));
    }
    for (const name of ta.args.keys()) if (!ba.args.has(name)) issues.push(issue("placeholder-extra", "warning", path, `Target-only placeholder ${name}.`, b, t));
  }
  return issues;
}
const ACCENTS = { a:"á",e:"ë",i:"ï",o:"ô",u:"ü",A:"Á",E:"Ë",I:"Ï",O:"Ô",U:"Ü" };
function pseudoText(s) { return "［" + s.replace(/[aeiouAEIOU]/g, c => ACCENTS[c] || c).replace(/[A-Za-z]/g, c => c + (/[aeiouAEIOU]/.test(c) ? "" : "")) + " ɭσƈαɭє］"; }
function pseudoMessage(message, syntax = "icu") {
  if (syntax === "plain") return pseudoText(message);
  if (syntax === "i18next") {
    const masks = []; const masked = message.replace(/\{\{[\s\S]*?\}\}/g, x => `\u0000${masks.push(x)-1}\u0000`);
    return pseudoText(masked).replace(/\u0000(\d+)\u0000/g, (_, n) => masks[+n]);
  }
  const parsed = collectIcu(message); if (parsed.error) return message;
  const spans = parsed.literals.map(x => ({ start: x.start.offset, end: x.end.offset })).sort((a,b) => b.start-a.start);
  let out = message;
  for (const s of spans) out = out.slice(0, s.start) + pseudoText(out.slice(s.start, s.end)) + out.slice(s.end);
  return out;
}
function pseudoCatalog(value, syntax = "icu", depth = 0) {
  if (depth > MAX_DEPTH) throw Error("Catalog exceeds pseudolocalization depth limit.");
  if (typeof value === "string") return pseudoMessage(value, syntax);
  if (Array.isArray(value)) return value.map(v => pseudoCatalog(v, syntax, depth + 1));
  if (value && typeof value === "object") { const out = Object.create(null); for (const [k,v] of Object.entries(value)) out[k] = pseudoCatalog(v, syntax, depth + 1); return out; }
  return value;
}
module.exports = { parseCatalog, compareCatalogs, analyzeMessages, collectIcu, collectI18next, pseudoMessage, pseudoCatalog, pathName, lineAt, MAX_BYTES, MAX_DEPTH, MAX_ENTRIES };
