import { createRequire as arcRequire } from "node:module"; import { dirname as arcDirname } from "node:path"; import { fileURLToPath as arcPath } from "node:url"; const require = arcRequire(import.meta.url); const arcFolder = (url) => arcDirname(arcPath(url));

// plugin/kit/tool.ts
import { readFileSync as readFileSync6 } from "node:fs";

// node_modules/@earendil-works/pi-schema/dist/checks.js
var ALWAYS = () => true;
var NEVER = () => false;
var IS_STRING = (v) => typeof v === "string";
var IS_NUMBER = (v) => Number.isFinite(v);
var IS_INTEGER = (v) => Number.isInteger(v);
var IS_BOOLEAN = (v) => typeof v === "boolean";
var IS_NULL = (v) => v === null;
var IS_ARRAY = (v) => Array.isArray(v);
var IS_BYTES = (v) => v instanceof Uint8Array;
var IS_BIGINT = (v) => typeof v === "bigint";
var IS_UNDEFINED = (v) => v === void 0;
var IS_OBJECT = (v) => isObject(v);
function isObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Uint8Array);
}
var TYPE_CHECKS = /* @__PURE__ */ new Map([
  ["string", IS_STRING],
  ["number", IS_NUMBER],
  ["integer", IS_INTEGER],
  ["boolean", IS_BOOLEAN],
  ["null", IS_NULL],
  ["array", IS_ARRAY],
  ["object", IS_OBJECT],
  ["bytes", IS_BYTES],
  ["bigint", IS_BIGINT],
  ["undefined", IS_UNDEFINED]
]);
var leaves = new WeakMap([
  [IS_STRING, [1, void 0]],
  [IS_NUMBER, [2, void 0]],
  [IS_INTEGER, [3, void 0]],
  [IS_BOOLEAN, [4, void 0]],
  [IS_NULL, [5, void 0]],
  [ALWAYS, [6, void 0]]
]);
function leafOf(check2) {
  return leaves.get(check2);
}
function leaf(code2, arg, check2) {
  leaves.set(check2, [code2, arg]);
  return check2;
}
var Bounds = class {
  min;
  max;
  xmin;
  xmax;
  constructor(min, max, xmin, xmax) {
    this.min = min;
    this.max = max;
    this.xmin = xmin;
    this.xmax = xmax;
  }
};
function leafOk(code2, x, arg) {
  switch (code2) {
    case 1:
      return typeof x === "string";
    case 2:
      return Number.isFinite(x);
    case 3:
      return Number.isInteger(x);
    case 4:
      return typeof x === "boolean";
    case 5:
      return x === null;
    case 7:
      return x === arg;
    case 8: {
      const list = arg;
      for (let i = 0; i < list.length; i++)
        if (list[i] === x)
          return true;
      return false;
    }
    case 9:
      return (typeBits(x) & arg) !== 0;
    case 10:
      return Number.isInteger(x) && inBounds(x, arg);
    case 11:
      return Number.isFinite(x) && inBounds(x, arg);
    case 12:
      return typeof x === "string" && lengthOk(x, arg.min, arg.max);
    case 13:
      return typeof x === "string" && arg.test(x);
    default:
      return true;
  }
}
function inBounds(x, b) {
  return x >= b.min && x <= b.max && x > b.xmin && x < b.xmax;
}
var GUARD_NONE = 0;
var GUARD_STRICT = 1;
var GUARD_LOOSE = 2;
var CODE = 15;
var REQUIRED = 16;
var INHERITED = 32;
function and(parts2) {
  switch (parts2.length) {
    case 0:
      return ALWAYS;
    case 1:
      return parts2[0];
    case 2: {
      const [a, b] = parts2;
      return (v) => a(v) && b(v);
    }
    case 3: {
      const [a, b, c] = parts2;
      return (v) => a(v) && b(v) && c(v);
    }
    default:
      return (v) => {
        for (let i = 0; i < parts2.length; i++)
          if (!parts2[i](v))
            return false;
        return true;
      };
  }
}
function indirect(slot) {
  return (v) => slot.check(v);
}
function scopedCheck(scope, uri, check2) {
  return (v) => {
    scope.push(uri);
    const ok = check2(v);
    scope.pop();
    return ok;
  };
}
function typeCheck(types) {
  if (types.length === 1)
    return (typeof types[0] === "string" ? TYPE_CHECKS.get(types[0]) : void 0) ?? NEVER;
  return maskCheck(typeMask(types));
}
var TYPE_BITS = /* @__PURE__ */ new Map([
  ["string", 1],
  ["number", 2],
  ["integer", 4],
  ["boolean", 8],
  ["null", 16],
  ["array", 32],
  ["object", 64],
  ["bytes", 128],
  ["bigint", 256],
  ["undefined", 512]
]);
function typeMask(types) {
  let mask = 0;
  for (const t of types)
    if (typeof t === "string")
      mask |= TYPE_BITS.get(t) ?? 0;
  return mask;
}
function typeBits(v) {
  switch (typeof v) {
    case "string":
      return 1;
    case "number":
      return Number.isInteger(v) ? 6 : Number.isFinite(v) ? 2 : 0;
    case "boolean":
      return 8;
    case "object":
      return v === null ? 16 : Array.isArray(v) ? 32 : v instanceof Uint8Array ? 128 : 64;
    case "bigint":
      return 256;
    case "undefined":
      return 512;
    default:
      return 0;
  }
}
function maskCheck(mask) {
  return leaf(9, mask, (v) => (typeBits(v) & mask) !== 0);
}
function maskedAnyCheck(mask, checks) {
  if (checks.length === 0)
    return maskCheck(mask);
  const rest = checks.length === 1 ? checks[0] : anyCheck(checks);
  return (v) => (typeBits(v) & mask) !== 0 || rest(v);
}
function bytesCheck(min, max) {
  return (v) => v instanceof Uint8Array && v.length >= min && v.length <= max;
}
function codePoints(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++, n++) {
    const c = s.charCodeAt(i);
    if (c >= 55296 && c <= 56319 && i + 1 < s.length) {
      const next = s.charCodeAt(i + 1);
      if (next >= 56320 && next <= 57343)
        i++;
    }
  }
  return n;
}
function lengthOk(s, min, max) {
  const units = s.length;
  if (units < min)
    return false;
  if (units < 2 * min && codePoints(s) < min)
    return false;
  return units <= max || codePoints(s) <= max;
}
function stringCheck(strict, min, max, re, format2) {
  if (re !== void 0 && min === 0 && max === Number.POSITIVE_INFINITY && format2 === void 0) {
    return strict ? leaf(13, re, (v) => typeof v === "string" && re.test(v)) : (v) => typeof v !== "string" || re.test(v);
  }
  if (re === void 0 && format2 === void 0) {
    return strict ? leaf(12, new Bounds(min, max, 0, 0), (v) => typeof v === "string" && lengthOk(v, min, max)) : (v) => typeof v !== "string" || lengthOk(v, min, max);
  }
  return (v) => {
    if (typeof v !== "string")
      return !strict;
    return lengthOk(v, min, max) && (re === void 0 || re.test(v)) && (format2 === void 0 || format2(v));
  };
}
function numberCheck(mode, min, max, xmin, xmax, multipleOf) {
  const check2 = (v) => {
    if (typeof v !== "number" && typeof v !== "bigint")
      return mode === 0;
    if (mode === 3 ? typeof v !== "bigint" : mode !== 0 && !Number.isFinite(v))
      return false;
    if (mode === 2 && !Number.isInteger(v))
      return false;
    return v >= min && v <= max && v > xmin && v < xmax && (multipleOf === void 0 || isMultiple(v, multipleOf));
  };
  const plain = typeof min === "number" && typeof max === "number" && typeof xmin === "number" && typeof xmax === "number";
  if (mode === 0 || mode === 3 || multipleOf !== void 0 || !plain)
    return check2;
  return leaf(mode === 2 ? 10 : 11, new Bounds(min, max, xmin, xmax), check2);
}
function isMultiple(v, d) {
  if (typeof v === "bigint" || typeof d === "bigint") {
    if (typeof v === "number" && !Number.isInteger(v) || typeof d === "number" && !Number.isInteger(d))
      return false;
    const divisor = BigInt(d);
    return divisor !== 0n && BigInt(v) % divisor === 0n;
  }
  const q = v / d;
  if (Number.isInteger(q))
    return true;
  if (!Number.isFinite(q))
    return v % d === 0;
  const [vc, ve] = decimal(v);
  const [dc, de] = decimal(d);
  return ve >= de ? vc * 10n ** BigInt(ve - de) % dc === 0n : vc % (dc * 10n ** BigInt(de - ve)) === 0n;
}
function decimal(x) {
  const [mantissa, exponent = "0"] = Math.abs(x).toString().split("e");
  const point = mantissa.indexOf(".");
  const fraction = point < 0 ? 0 : mantissa.length - point - 1;
  return [BigInt(mantissa.replace(".", "")), Number(exponent) - fraction];
}
function guardObject(inner, strict) {
  return strict ? (v) => isObject(v) && inner(v) : (v) => !isObject(v) || inner(v);
}
function guardArray(inner, strict) {
  return strict ? (v) => Array.isArray(v) && inner(v) : (v) => !Array.isArray(v) || inner(v);
}
function declaredObject(entries2, requiredCount, closed, guard) {
  const n = entries2.length;
  return (v) => {
    if (guard !== GUARD_NONE && !isObject(v))
      return guard === GUARD_LOOSE;
    const o = v;
    let required = 0;
    let next = 0;
    for (const k in o) {
      let i = next;
      if (entries2[i] !== k) {
        i = 0;
        while (i < n && entries2[i] !== k)
          i += 3;
        if (i === n) {
          if (closed)
            return false;
          continue;
        }
      }
      next = i + 3;
      const x = o[k];
      const f = entries2[i + 2];
      if (x === void 0 && !(f & REQUIRED))
        continue;
      const c = f & CODE;
      if (c !== 0 ? !leafOk(c, x, entries2[i + 1]) : !entries2[i + 1](x))
        return false;
      if (f & REQUIRED)
        required++;
    }
    return required === requiredCount;
  };
}
function openObject(entries2, keys2, extraRequired, patterns, additional, guard) {
  const known = patterns.length > 0 || additional !== void 0 ? new Set(keys2) : void 0;
  return (v) => {
    if (guard !== GUARD_NONE && !isObject(v))
      return guard === GUARD_LOOSE;
    const o = v;
    for (let i = 0; i < entries2.length; i += 3) {
      const k = entries2[i];
      const x = o[k];
      const f = entries2[i + 2];
      if (x === void 0 && !(f & REQUIRED && Object.hasOwn(o, k)) || f & INHERITED && !Object.hasOwn(o, k)) {
        if (f & REQUIRED)
          return false;
        continue;
      }
      const c = f & CODE;
      if (c !== 0 ? !leafOk(c, x, entries2[i + 1]) : !entries2[i + 1](x))
        return false;
    }
    for (let i = 0; i < extraRequired.length; i++)
      if (!Object.hasOwn(o, extraRequired[i]))
        return false;
    if (known === void 0)
      return true;
    for (const k of Object.keys(o)) {
      let matched = known.has(k);
      for (let i = 0; i < patterns.length; i++) {
        if (patterns[i][0].test(k)) {
          matched = true;
          if (!patterns[i][1](o[k]))
            return false;
        }
      }
      if (!matched && additional !== void 0 && !additional(o[k]))
        return false;
    }
    return true;
  };
}
function propertyNamesCheck(check2) {
  return (v) => {
    for (const k in v)
      if (!check2(k))
        return false;
    return true;
  };
}
function propertyCountCheck(min, max) {
  return (v) => {
    let n = 0;
    for (const _ in v)
      n++;
    return n >= min && n <= max;
  };
}
function dependentRequiredCheck(entries2) {
  return (v) => {
    const o = v;
    for (const [k, list] of entries2)
      if (Object.hasOwn(o, k)) {
        for (const r of list)
          if (!Object.hasOwn(o, r))
            return false;
      }
    return true;
  };
}
function dependentSchemasCheck(entries2) {
  return (v) => {
    for (const [k, check2] of entries2)
      if (Object.hasOwn(v, k) && !check2(v))
        return false;
    return true;
  };
}
var NO_LEAF = [0, void 0];
function listCheck(guard, min, max, prefix, rest) {
  const n = prefix.length;
  const [code2, arg] = (rest === void 0 ? void 0 : leafOf(rest)) ?? NO_LEAF;
  return (v) => {
    if (!Array.isArray(v))
      return guard === GUARD_LOOSE;
    const length = v.length;
    if (length < min || length > max)
      return false;
    const m = length < n ? length : n;
    for (let i = 0; i < m; i++)
      if (!prefix[i](v[i]))
        return false;
    if (rest === void 0)
      return true;
    if (code2 !== 0) {
      for (let i = n; i < length; i++)
        if (!leafOk(code2, v[i], arg))
          return false;
      return true;
    }
    for (let i = n; i < length; i++)
      if (!rest(v[i]))
        return false;
    return true;
  };
}
function itemsCheck(prefix, rest) {
  return listCheck(GUARD_NONE, 0, Number.POSITIVE_INFINITY, prefix, rest);
}
function lengthCheck(min, max) {
  return (v) => v.length >= min && v.length <= max;
}
function containsCheck(check2, min, max) {
  return (v) => {
    const list = v;
    let n = 0;
    for (let i = 0; i < list.length; i++)
      if (check2(list[i]) && ++n > max)
        return false;
    return n >= min;
  };
}
function uniqueCheck(v) {
  const list = v;
  for (let i = 1; i < list.length; i++)
    for (let j = 0; j < i; j++)
      if (deepEqual(list[i], list[j]))
        return false;
  return true;
}
function enumCheck(values) {
  const primitives = values.filter((x) => typeof x !== "object" || x === null);
  if (primitives.length === values.length && primitives.length <= 8) {
    return leaf(8, primitives, (v) => {
      for (let i = 0; i < primitives.length; i++)
        if (primitives[i] === v)
          return true;
      return false;
    });
  }
  const set = new Set(primitives);
  const objects = values.filter((x) => typeof x === "object" && x !== null);
  return (v) => set.has(v) || typeof v === "object" && objects.some((o) => deepEqual(v, o));
}
function constCheck(value) {
  if (typeof value !== "object" || value === null)
    return leaf(7, value, (v) => v === value);
  return (v) => deepEqual(v, value);
}
function anyCheck(checks) {
  return (v) => {
    for (let i = 0; i < checks.length; i++)
      if (checks[i](v))
        return true;
    return false;
  };
}
function oneCheck(checks) {
  return (v) => {
    let n = 0;
    for (let i = 0; i < checks.length; i++)
      if (checks[i](v) && ++n > 1)
        return false;
    return n === 1;
  };
}
function notCheck(check2) {
  return (v) => !check2(v);
}
function ifCheck(cond, then, otherwise) {
  return (v) => cond(v) ? then(v) : otherwise(v);
}
function taggedCheck(key, tags, checks) {
  return (v) => {
    if (!isObject(v))
      return false;
    const tag = v[key];
    for (let i = 0; i < tags.length; i++)
      if (tags[i] === tag)
        return checks[i](v);
    return false;
  };
}
function deepEqual(a, b) {
  if (a === b)
    return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null)
    return false;
  const array = Array.isArray(a);
  if (array !== Array.isArray(b))
    return false;
  if (array) {
    const x2 = a;
    const y2 = b;
    if (x2.length !== y2.length)
      return false;
    for (let i = 0; i < x2.length; i++)
      if (!deepEqual(x2[i], y2[i]))
        return false;
    return true;
  }
  const x = a;
  const y = b;
  const keys2 = Object.keys(x);
  if (keys2.length !== Object.keys(y).length)
    return false;
  for (const k of keys2)
    if (!Object.hasOwn(y, k) || !deepEqual(x[k], y[k]))
      return false;
  return true;
}

// node_modules/@earendil-works/pi-schema/dist/resolver.js
var DEFAULT_BASE = "https://json-schema.invalid/root.json";
var Resolver = class {
  draft;
  /** The base URI the root schema is walked from; walkers apply the root's own `$id` through `baseFor`. */
  rootBase = DEFAULT_BASE;
  /** Schema object to the base URI it was indexed under. */
  baseOf = /* @__PURE__ */ new Map();
  /** URI (with a `#name` fragment) of every `$dynamicAnchor`, to its schema. */
  dynamicAnchors = /* @__PURE__ */ new Map();
  root;
  options;
  registry = /* @__PURE__ */ new Map();
  rejectUnresolved;
  /** The references that named nothing and resolved to `false` (with `unresolvedRefs: "reject"`). */
  unresolved = /* @__PURE__ */ new Set();
  resources = /* @__PURE__ */ new Map();
  anchors = /* @__PURE__ */ new Map();
  indexed = false;
  constructor(root, options) {
    this.draft = options.draft === "7" ? "7" : "2020-12";
    this.root = root;
    this.options = options;
    this.rejectUnresolved = options.unresolvedRefs === "reject";
  }
  /**
   * The base URI of `node`, whose parent has `base`: its `$id` changes it, unless draft 7 makes the `$id` inert. Once
   * the schema is indexed, the indexed base (a resolved reference target already has its own).
   */
  baseFor(node, base) {
    let indexed = this.baseOf.get(node);
    if (indexed !== void 0)
      return indexed;
    const id2 = node.$id;
    if (typeof id2 !== "string")
      return base;
    if (!this.indexed) {
      this.ensureIndexed();
      indexed = this.baseOf.get(node);
      if (indexed !== void 0)
        return indexed;
    }
    if (this.draft === "7" && (typeof node.$ref === "string" || id2.startsWith("#")))
      return base;
    return documentOf(resolveUri(id2, base));
  }
  /** Indexes the root schema and the registered documents' URIs (once). */
  ensureIndexed() {
    if (this.indexed)
      return;
    this.indexed = true;
    for (const [uri, schema] of Object.entries(this.options.schemas ?? {})) {
      this.registry.set(documentOf(resolveUri(uri, DEFAULT_BASE)), schema);
    }
    this.resources.set(DEFAULT_BASE, this.root);
    this.index(this.root, DEFAULT_BASE);
  }
  /**
   * The schema a reference names, with the base URI it compiles under. Throws if it names nothing, or, with
   * `unresolvedRefs: "reject"`, resolves to `false`, the schema no value passes.
   */
  resolve(ref, base) {
    this.ensureIndexed();
    if (!this.rejectUnresolved)
      return this.find(ref, base);
    try {
      return this.find(ref, base);
    } catch {
      this.unresolved.add(resolveUri(ref, base));
      return { node: false, base };
    }
  }
  /** Whether `ref`, from `base`, named nothing and resolved to `false`. */
  isUnresolved(ref, base) {
    return this.unresolved.has(resolveUri(ref, base));
  }
  find(ref, base) {
    const uri = resolveUri(ref, base);
    const doc = documentOf(uri);
    const fragment = uri.length > doc.length ? decodeURIComponent(uri.slice(doc.length + 1)) : "";
    const root = this.resources.has(doc) ? this.resources.get(doc) : this.load(doc);
    if (root === void 0)
      throw new Error(`Unresolved $ref ${ref} (no schema registered for ${doc})`);
    if (fragment === "")
      return { node: root, base: doc };
    if (fragment.startsWith("/"))
      return this.pointer(root, doc, fragment);
    const target = this.anchors.get(`${doc}#${fragment}`);
    if (target === void 0)
      throw new Error(`Unresolved $ref ${ref} (no anchor ${fragment} in ${doc})`);
    return { node: target, base: this.baseOf.get(target) ?? doc };
  }
  /** Whether `node` is the root of the schema resource at `base`. */
  isResource(node, base) {
    this.ensureIndexed();
    return this.resources.get(base) === node;
  }
  // Walks only keywords that hold subschemas: an `$id` inside `enum`, `const` or an unknown keyword names nothing.
  index(node, base) {
    if (!isSchemaObject(node) || this.baseOf.has(node))
      return;
    let b = base;
    const refOnly = this.draft === "7" && typeof node.$ref === "string";
    if (!refOnly && typeof node.$id === "string") {
      if (this.draft === "7" && node.$id.startsWith("#"))
        this.anchors.set(documentOf(b) + node.$id, node);
      else {
        const uri = resolveUri(node.$id, b);
        b = documentOf(uri);
        this.resources.set(b, node);
        if (uri.length > b.length + 1)
          this.anchors.set(uri, node);
      }
    }
    this.baseOf.set(node, b);
    if (refOnly)
      return;
    if (this.draft !== "7") {
      if (typeof node.$anchor === "string")
        this.anchors.set(`${b}#${node.$anchor}`, node);
      if (typeof node.$dynamicAnchor === "string") {
        this.anchors.set(`${b}#${node.$dynamicAnchor}`, node);
        this.dynamicAnchors.set(`${b}#${node.$dynamicAnchor}`, node);
      }
    }
    for (const key of SCHEMA_KEYWORDS)
      this.index(node[key], b);
    for (const key of MAP_KEYWORDS) {
      const map2 = node[key];
      if (isSchemaObject(map2))
        for (const k of Object.keys(map2))
          this.index(map2[k], b);
    }
    for (const key of ARRAY_KEYWORDS) {
      const list = node[key];
      if (Array.isArray(list))
        for (const s of list)
          this.index(s, b);
    }
  }
  load(doc) {
    const schema = this.registry.get(doc);
    if (schema === void 0)
      return void 0;
    this.resources.set(doc, schema);
    this.index(schema, doc);
    return schema;
  }
  pointer(root, base, fragment) {
    let node = root;
    let b = base;
    for (const raw of fragment.split("/").slice(1)) {
      const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
      node = typeof node === "object" && node !== null && Object.hasOwn(node, key) ? node[key] : void 0;
      if (node === void 0)
        throw new Error(`Unresolved $ref #${fragment} in ${base}`);
      if (typeof node === "object" && node !== null)
        b = this.baseOf.get(node) ?? b;
    }
    return { node, base: b };
  }
};
var SCHEMA_KEYWORDS = [
  "additionalProperties",
  "propertyNames",
  "contains",
  "not",
  "if",
  "then",
  "else",
  "unevaluatedProperties",
  "unevaluatedItems",
  "additionalItems",
  "contentSchema",
  "items"
];
var MAP_KEYWORDS = ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas", "dependencies"];
var ARRAY_KEYWORDS = ["allOf", "anyOf", "oneOf", "prefixItems", "items"];
function isSchemaObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function resolveUri(ref, base) {
  try {
    return new URL(ref, base).href;
  } catch {
    return ref.startsWith("#") ? documentOf(base) + ref : ref;
  }
}
function documentOf(uri) {
  const hash = uri.indexOf("#");
  return hash < 0 ? uri : uri.slice(0, hash);
}

// node_modules/@earendil-works/pi-schema/dist/shared.js
function sharedRegex(source) {
  const hit = regexes.get(source)?.deref();
  if (hit !== void 0)
    return hit;
  let re;
  try {
    re = new RegExp(source, "u");
  } catch {
    re = new RegExp(source);
  }
  regexes.set(source, new WeakRef(re));
  regexCleanup.register(re, source);
  return re;
}
var regexes = /* @__PURE__ */ new Map();
var regexCleanup = new FinalizationRegistry((source) => {
  if (regexes.get(source)?.deref() === void 0)
    regexes.delete(source);
});

// node_modules/@earendil-works/pi-schema/dist/coerce.js
var Coercer = class {
  c;
  schema;
  /**
   * The (schema node, value) pairs pass 2 is converting through a re-entry point, as a stack. Conversion can enter
   * a node again with the same value only through a `$ref` or by wrapping a single value into an array (also for
   * schemas that cycle through shared JS objects): a recursive schema that meets a value no branch accepts would
   * convert it without end. A pair already on the stack (primitives by value, objects by reference) leaves the value
   * unchanged. Only those two points push, so schemas without references or wraps pay nothing.
   */
  entered = [];
  /** How often a re-entry was cut short in this coerce() call; results computed across one are not memoized. */
  cuts = 0;
  /**
   * Results of `$ref` targets by (node, value) within one coerce() call: a recursive union whose branches all
   * convert the same children (and all fail) would convert them once per branch, exponentially in the depth.
   */
  memo = void 0;
  constructor(compiler2, schema) {
    this.c = compiler2;
    this.schema = schema;
  }
  /** `value` coerced: a copy along the changed paths only, or `value` itself when nothing changes. */
  coerce(value) {
    const base = this.c.r.rootBase;
    const withoutNulls = this.dropOptionalNulls(value, this.schema, base);
    return this.coerceTypes(this.convertOnly(withoutNulls), this.schema, base);
  }
  /** Pass 2 alone, as TypeBox's `Value.Convert` (the TypeBox conformance tests run it). */
  convertOnly(value) {
    try {
      return this.convert(this.schema, this.c.r.rootBase, value);
    } finally {
      this.memo = void 0;
      this.cuts = 0;
    }
  }
  /** `node` converted for `value` at a re-entry point: unchanged when that pair is already being converted. */
  reenter(node, base, value, memoize) {
    const entered = this.entered;
    for (let i = 0; i < entered.length; i += 2) {
      if (entered[i] === node && Object.is(entered[i + 1], value)) {
        this.cuts++;
        return value;
      }
    }
    const memo = memoize ? this.memo?.get(node) : void 0;
    if (memo?.has(value))
      return memo.get(value);
    const cuts = this.cuts;
    entered.push(node, value);
    let result;
    try {
      result = this.convert(node, base, value);
    } finally {
      entered.length -= 2;
    }
    if (memoize && this.cuts === cuts) {
      this.memo ??= /* @__PURE__ */ new Map();
      let values = this.memo.get(node);
      if (values === void 0) {
        values = /* @__PURE__ */ new Map();
        this.memo.set(node, values);
      }
      values.set(value, result);
    }
    return result;
  }
  /** Whether `value` passes the schema `node`; undefined when `node` cannot be compiled. */
  passes(node, base, value) {
    try {
      return this.c.check(node, this.baseOf(node, base))(value);
    } catch {
      return void 0;
    }
  }
  baseOf(node, base) {
    return isSchemaObject(node) ? this.c.r.baseFor(node, base) : base;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 1: optional nulls
  // ---------------------------------------------------------------------------------------------------------------
  dropOptionalNulls(value, schema, base) {
    if (!isSchemaObject(schema))
      return value;
    const b = this.baseOf(schema, base);
    if (Array.isArray(value)) {
      return mapItems(value, (item, i) => {
        const itemSchema = itemSchemaAt(schema, i);
        return itemSchema === void 0 ? item : this.dropOptionalNulls(item, itemSchema, b);
      });
    }
    if (!isPlainObject(value))
      return value;
    const properties = isSchemaObject(schema.properties) ? schema.properties : {};
    const patterns = isSchemaObject(schema.patternProperties) ? Object.entries(schema.patternProperties).map(([pattern, item]) => [sharedRegex(pattern), item]) : [];
    const additional = isSchemaObject(schema.additionalProperties) ? schema.additionalProperties : void 0;
    if (patterns.length === 0 && additional === void 0 && !isSchemaObject(schema.properties))
      return value;
    const required = new Set(Array.isArray(schema.required) ? schema.required : []);
    let out;
    const set = (key, next) => {
      if (next === (out ?? value)[key])
        return;
      out ??= { ...value };
      out[key] = next;
    };
    for (const [key, property] of Object.entries(properties)) {
      if (!Object.hasOwn(value, key))
        continue;
      const isRef = isSchemaObject(property) && typeof property.$ref === "string";
      if (value[key] === null && !required.has(key) && !isRef && this.passes(property, b, null) === false) {
        out ??= { ...value };
        delete out[key];
        continue;
      }
      set(key, this.dropOptionalNulls(value[key], property, b));
    }
    if (patterns.length > 0 || additional !== void 0) {
      for (const key of Object.keys(value)) {
        let matched = Object.hasOwn(properties, key);
        for (const [pattern, item] of patterns) {
          if (!pattern.test(key))
            continue;
          matched = true;
          set(key, this.dropOptionalNulls((out ?? value)[key], item, b));
        }
        if (!matched && additional !== void 0)
          set(key, this.dropOptionalNulls(value[key], additional, b));
      }
    }
    return out ?? value;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 2: TypeBox's conversion rules
  // ---------------------------------------------------------------------------------------------------------------
  convert(node, base, value) {
    if (!isSchemaObject(node))
      return value;
    const b = this.baseOf(node, base);
    if (typeof node.$ref === "string") {
      let target;
      try {
        target = this.c.r.resolve(node.$ref, b);
      } catch {
        return value;
      }
      return isSchemaObject(target.node) ? this.reenter(target.node, target.base, value, true) : value;
    }
    return this.convertNode(node, b, value);
  }
  /** One schema node's conversion: its first keyword among `const`, `enum`, the unions, `allOf` and `type`. */
  convertNode(node, b, value) {
    if (Object.hasOwn(node, "const"))
      return convertLiteral(node.const, value);
    if (Array.isArray(node.enum))
      return this.convertEnum(node, node.enum, b, value);
    if (Array.isArray(node.anyOf))
      return this.convertUnion(node, node.anyOf, b, value);
    if (Array.isArray(node.oneOf))
      return this.convertUnion(node, node.oneOf, b, value);
    if (Array.isArray(node.allOf)) {
      let next = value;
      for (const member of node.allOf)
        next = this.convert(member, b, next);
      return this.convertMembers(node, b, next);
    }
    switch (node.type) {
      case "string":
        return orValue(tryString(value), value);
      case "number":
        return orValue(tryNumber(value), value);
      case "integer": {
        const result = tryNumber(value);
        return result === void 0 ? value : Math.trunc(result.value);
      }
      case "boolean":
        return orValue(tryBoolean(value), value);
      case "null":
        return orValue(tryNull(value), value);
      case "bigint":
        return orValue(tryBigInt(value), value);
      case "undefined":
        return orValue(tryUndefined(value), value);
      case "array":
        return this.convertArray(node, b, value);
      case "object":
        return this.convertObject(node, b, value);
      case void 0:
        if (node.properties !== void 0 || node.patternProperties !== void 0) {
          return this.convertObject(node, b, value);
        }
        if (node.items !== void 0 || node.prefixItems !== void 0)
          return this.convertArray(node, b, value);
        return value;
      default:
        return value;
    }
  }
  /** An enum is a union of its values: a member stays, else the first value the input converts to. */
  convertEnum(node, values, base, value) {
    if (values.some((member) => member === value))
      return value;
    for (const member of values) {
      const candidate = convertLiteral(member, value);
      if (candidate !== value && this.passes(node, base, candidate) === true)
        return candidate;
    }
    return value;
  }
  /**
   * A value one branch accepts stays; else the first branch's conversion that the whole union accepts. Branches are
   * converted in order and only until one is accepted, so a later recursive branch is not entered needlessly. A node
   * that also declares members (plain JSON Schema; TypeBox's never do) converts them into each candidate before it is
   * checked, so a branch is not discarded for a sibling property that is converted after it.
   */
  convertUnion(node, branches, base, value) {
    if (branches.some((branch) => this.passes(branch, base, value) === true))
      return this.convertMembers(node, base, value);
    for (const branch of branches) {
      const candidate = this.convertMembers(node, base, this.convert(branch, base, value));
      if (this.passes(node, base, candidate) === true)
        return candidate;
    }
    return this.convertMembers(node, base, value);
  }
  /** The object members of a union or intersection node, when it declares any. */
  convertMembers(node, base, value) {
    const declares = node.properties !== void 0 || node.patternProperties !== void 0 || node.additionalProperties !== void 0;
    return declares ? this.convertObject(node, base, value) : value;
  }
  convertArray(node, base, value) {
    const prefix = Array.isArray(node.items) ? node.items : Array.isArray(node.prefixItems) ? node.prefixItems : void 0;
    if (prefix !== void 0) {
      if (!Array.isArray(value))
        return value;
      const rest = Array.isArray(node.items) ? void 0 : node.items;
      return mapItems(value, (item2, i) => {
        const schema = i < prefix.length ? prefix[i] : rest;
        return schema === void 0 ? item2 : this.convert(schema, base, item2);
      });
    }
    if (Array.isArray(value)) {
      return node.items === void 0 ? value : mapItems(value, (item2) => this.convert(node.items, base, item2));
    }
    const item = node.items;
    return [isSchemaObject(item) ? this.reenter(item, base, value, false) : value];
  }
  convertObject(node, base, value) {
    if (!isPlainObject(value))
      return value;
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const patterns = isSchemaObject(node.patternProperties) ? Object.entries(node.patternProperties).map(([pattern, schema]) => [sharedRegex(pattern), schema]) : [];
    const additional = isSchemaObject(node.additionalProperties) ? node.additionalProperties : void 0;
    let out;
    for (const key of Object.keys(value)) {
      if (value[key] === void 0)
        continue;
      let next = value[key];
      let matched = Object.hasOwn(properties, key);
      if (matched)
        next = this.convert(properties[key], base, next);
      for (const [pattern, schema] of patterns) {
        if (!pattern.test(key))
          continue;
        matched = true;
        next = this.convert(schema, base, next);
      }
      if (!matched && additional !== void 0)
        next = this.convert(additional, base, next);
      if (next !== value[key]) {
        out ??= { ...value };
        out[key] = next;
      }
    }
    return out ?? value;
  }
  // ---------------------------------------------------------------------------------------------------------------
  // Pass 3: primitive coercion by type
  // ---------------------------------------------------------------------------------------------------------------
  coerceTypes(value, schema, base) {
    if (!isSchemaObject(schema))
      return value;
    const b = this.baseOf(schema, base);
    let next = value;
    if (Array.isArray(schema.allOf))
      for (const member of schema.allOf)
        next = this.coerceTypes(next, member, b);
    if (Array.isArray(schema.anyOf))
      next = this.coerceUnion(next, schema.anyOf, b);
    if (Array.isArray(schema.oneOf))
      next = this.coerceUnion(next, schema.oneOf, b);
    const types = typesOf(schema);
    const matchesUnionMember = types.length > 1 && types.some((type) => matchesType(next, type));
    if (types.length > 0 && !matchesUnionMember) {
      for (const type of types) {
        const candidate = coercePrimitive(next, type);
        if (candidate !== next) {
          next = candidate;
          break;
        }
      }
    }
    if (types.includes("object") && isPlainObject(next))
      next = this.coerceProperties(next, schema, b);
    if (types.includes("array") && Array.isArray(next))
      next = this.coerceItems(next, schema, b);
    return next;
  }
  coerceUnion(value, branches, base) {
    for (const branch of branches)
      if (this.passes(branch, base, value) === true)
        return value;
    for (const branch of branches) {
      const coerced = this.coerceTypes(value, branch, base);
      if (this.passes(branch, base, coerced) === true)
        return coerced;
    }
    return value;
  }
  coerceProperties(value, schema, base) {
    const properties = isSchemaObject(schema.properties) ? schema.properties : {};
    const patterns = isSchemaObject(schema.patternProperties) ? Object.entries(schema.patternProperties).map(([pattern, item]) => [sharedRegex(pattern), item]) : [];
    const additional = isSchemaObject(schema.additionalProperties) ? schema.additionalProperties : void 0;
    let out;
    const set = (key, next) => {
      if (next === (out ?? value)[key])
        return;
      out ??= { ...value };
      out[key] = next;
    };
    for (const [key, property] of Object.entries(properties)) {
      if (key in value)
        set(key, this.coerceTypes(value[key], property, base));
    }
    for (const key of Object.keys(value)) {
      let matched = Object.hasOwn(properties, key);
      for (const [pattern, item] of patterns) {
        if (!pattern.test(key))
          continue;
        matched = true;
        set(key, this.coerceTypes((out ?? value)[key], item, base));
      }
      if (!matched && additional !== void 0)
        set(key, this.coerceTypes(value[key], additional, base));
    }
    return out ?? value;
  }
  coerceItems(value, schema, base) {
    return mapItems(value, (item, i) => {
      const itemSchema = itemSchemaAt(schema, i);
      return isSchemaObject(itemSchema) ? this.coerceTypes(item, itemSchema, base) : item;
    });
  }
};
function itemSchemaAt(schema, index) {
  if (Array.isArray(schema.items))
    return schema.items[index];
  if (Array.isArray(schema.prefixItems) && index < schema.prefixItems.length)
    return schema.prefixItems[index];
  return schema.items;
}
function mapItems(items, map2) {
  let out;
  for (let i = 0; i < items.length; i++) {
    const next = map2(items[i], i);
    if (next === items[i])
      continue;
    out ??= items.slice();
    out[i] = next;
  }
  return out ?? items;
}
function orValue(result, value) {
  return result === void 0 ? value : result.value;
}
function convertLiteral(literal, value) {
  if (literal === value)
    return value;
  const result = typeof literal === "string" ? tryString(value) : typeof literal === "number" ? tryNumber(value) : typeof literal === "boolean" ? tryBoolean(value) : typeof literal === "bigint" ? tryBigInt(value) : void 0;
  return result !== void 0 && result.value === literal ? result.value : value;
}
function tryString(value) {
  if (typeof value === "bigint" || typeof value === "boolean" || isFiniteNumber(value))
    return { value: String(value) };
  if (value === null)
    return { value: "null" };
  if (typeof value === "string")
    return { value };
  if (value === void 0)
    return { value: "" };
  return void 0;
}
var MAX_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
var MIN_BIGINT = BigInt(Number.MIN_SAFE_INTEGER);
function tryNumber(value) {
  if (typeof value === "bigint")
    return value <= MAX_BIGINT && value >= MIN_BIGINT ? { value: Number(value) } : void 0;
  if (typeof value === "boolean")
    return { value: value ? 1 : 0 };
  if (isFiniteNumber(value))
    return { value };
  if (value === null || value === void 0)
    return { value: 0 };
  if (typeof value !== "string")
    return void 0;
  const coerced = +value;
  if (Number.isFinite(coerced))
    return { value: coerced };
  const lowercase = value.toLowerCase();
  if (lowercase === "false")
    return { value: 0 };
  if (lowercase === "true")
    return { value: 1 };
  const big = bigIntOfString(value);
  return big !== void 0 && big <= MAX_BIGINT && big >= MIN_BIGINT ? { value: Number(big) } : void 0;
}
function bigIntOfString(value) {
  if (/^-?(0|[1-9]\d*)n$/.test(value))
    return BigInt(value.slice(0, -1));
  if (/^-?(0|[1-9]\d*)\.\d+$/.test(value))
    return BigInt(value.split(".")[0]);
  if (/^-?(0|[1-9]\d*)$/.test(value))
    return BigInt(value);
  return void 0;
}
function tryBigInt(value) {
  if (typeof value === "bigint")
    return { value };
  if (typeof value === "boolean")
    return { value: value ? 1n : 0n };
  if (isFiniteNumber(value))
    return { value: BigInt(Math.trunc(value)) };
  if (value === null || value === void 0)
    return { value: 0n };
  if (typeof value !== "string")
    return void 0;
  const big = bigIntOfString(value);
  if (big !== void 0)
    return { value: big };
  const lowercase = value.toLowerCase();
  return lowercase === "false" ? { value: 0n } : lowercase === "true" ? { value: 1n } : void 0;
}
function tryUndefined(value) {
  if (value === void 0 || value === null || value === 0n || value === false || value === 0)
    return { value: void 0 };
  if (typeof value !== "string")
    return void 0;
  const lowercase = value.toLowerCase();
  return lowercase === "undefined" || lowercase === "null" || value === "" || value === "0" ? { value: void 0 } : void 0;
}
function tryBoolean(value) {
  if (typeof value === "bigint")
    return value === 0n ? { value: false } : value === 1n ? { value: true } : void 0;
  if (typeof value === "boolean")
    return { value };
  if (isFiniteNumber(value))
    return value === 0 ? { value: false } : value === 1 ? { value: true } : void 0;
  if (value === null || value === void 0)
    return { value: false };
  if (typeof value !== "string")
    return void 0;
  const lowercase = value.toLowerCase();
  if (lowercase === "false" || value === "0")
    return { value: false };
  if (lowercase === "true" || value === "1")
    return { value: true };
  return void 0;
}
function tryNull(value) {
  if (typeof value === "bigint")
    return value === 0n ? { value: null } : void 0;
  if (typeof value === "boolean")
    return value === false ? { value: null } : void 0;
  if (isFiniteNumber(value))
    return value === 0 ? { value: null } : void 0;
  if (value === null || value === void 0)
    return { value: null };
  if (typeof value !== "string")
    return void 0;
  const lowercase = value.toLowerCase();
  return lowercase === "undefined" || lowercase === "null" || value === "" || value === "0" ? { value: null } : void 0;
}
function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}
function typesOf(schema) {
  if (typeof schema.type === "string")
    return [schema.type];
  if (Array.isArray(schema.type))
    return schema.type.filter((type) => typeof type === "string");
  return [];
}
function matchesType(value, type) {
  switch (type) {
    case "number":
      return Number.isFinite(value);
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "boolean":
      return typeof value === "boolean";
    case "string":
      return typeof value === "string";
    case "null":
      return value === null;
    case "bigint":
      return typeof value === "bigint";
    case "undefined":
      return value === void 0;
    case "array":
      return Array.isArray(value);
    case "object":
      return isPlainObject(value);
    default:
      return false;
  }
}
function coercePrimitive(value, type) {
  switch (type) {
    case "number":
    case "integer": {
      if (value === null)
        return 0;
      if (typeof value === "string" && value.trim() !== "") {
        const parsed = Number(value);
        if (type === "number" ? Number.isFinite(parsed) : Number.isInteger(parsed))
          return parsed;
      }
      if (typeof value === "boolean")
        return value ? 1 : 0;
      return value;
    }
    case "boolean":
      if (value === null)
        return false;
      if (value === "true" || value === 1)
        return true;
      if (value === "false" || value === 0)
        return false;
      return value;
    case "string":
      if (value === null)
        return "";
      if (typeof value === "number" || typeof value === "boolean")
        return String(value);
      return value;
    case "null":
      return value === "" || value === 0 || value === false ? null : value;
    default:
      return value;
  }
}
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// node_modules/@earendil-works/pi-schema/dist/annotations.js
function newAnnotations() {
  return { props: null, allProps: false, items: 0, allItems: false, indexes: null };
}
function merge(a, b) {
  if (b.props !== null)
    for (const k of b.props)
      addProp(a, k);
  a.allProps ||= b.allProps;
  if (b.items > a.items)
    a.items = b.items;
  a.allItems ||= b.allItems;
  if (b.indexes !== null)
    for (const i of b.indexes)
      addIndex(a, i);
}
function addProp(a, key) {
  if (a.props === null)
    a.props = /* @__PURE__ */ new Set();
  a.props.add(key);
}
function addIndex(a, index) {
  if (a.indexes === null)
    a.indexes = /* @__PURE__ */ new Set();
  a.indexes.add(index);
}
var ANNOTATING_TRUE = () => true;
var ANNOTATING_FALSE = () => false;
function indirectAnnotating(slot) {
  return (v, a) => slot.check(v, a);
}
function ignoreAnnotations(check2) {
  return (v) => check2(v);
}
function withFreshAnnotations(check2) {
  return (v) => check2(v, newAnnotations());
}
function scopedAnnotating(scope, uri, check2) {
  return (v, a) => {
    scope.push(uri);
    const ok = check2(v, a);
    scope.pop();
    return ok;
  };
}
function isolateAnnotations(check2) {
  return (v, a) => {
    const b = newAnnotations();
    if (!check2(v, b))
      return false;
    merge(a, b);
    return true;
  };
}
function annotateAll(plain, parts2) {
  return (v, a) => {
    if (!plain(v))
      return false;
    for (let i = 0; i < parts2.length; i++)
      if (!parts2[i](v, a))
        return false;
    return true;
  };
}
function annotateObject(props, patterns, additional) {
  const declared = new Set(props.map(([k]) => k));
  return (v, a) => {
    if (!isObject(v))
      return true;
    const seen = [];
    for (const [k, check2] of props) {
      if (!Object.hasOwn(v, k))
        continue;
      if (!check2(v[k]))
        return false;
      seen.push(k);
    }
    for (const k of Object.keys(v)) {
      let matched = declared.has(k);
      for (const [re, check2] of patterns) {
        if (re.test(k)) {
          if (!check2(v[k]))
            return false;
          matched = true;
          seen.push(k);
        }
      }
      if (!matched && additional !== void 0) {
        if (!additional(v[k]))
          return false;
        seen.push(k);
      }
    }
    for (const k of seen)
      addProp(a, k);
    return true;
  };
}
function annotateArray(prefix, rest, contains, minContains, maxContains) {
  return (v, a) => {
    if (!Array.isArray(v))
      return true;
    const m = Math.min(v.length, prefix.length);
    for (let i = 0; i < m; i++)
      if (!prefix[i](v[i]))
        return false;
    if (rest !== void 0) {
      for (let i = prefix.length; i < v.length; i++)
        if (!rest(v[i]))
          return false;
      a.allItems = true;
    }
    if (m > a.items)
      a.items = m;
    if (contains !== void 0) {
      let n = 0;
      for (let i = 0; i < v.length; i++) {
        if (contains(v[i])) {
          n++;
          addIndex(a, i);
        }
      }
      if (n < minContains || n > maxContains)
        return false;
    }
    return true;
  };
}
function annotateAny(branches, exactlyOne) {
  return (v, a) => {
    let n = 0;
    for (const branch of branches) {
      const b = newAnnotations();
      if (branch(v, b)) {
        n++;
        merge(a, b);
      }
    }
    return exactlyOne ? n === 1 : n > 0;
  };
}
function annotateIf(cond, then, otherwise) {
  return (v, a) => {
    const b = newAnnotations();
    if (cond(v, b)) {
      merge(a, b);
      return then === void 0 || then(v, a);
    }
    return otherwise === void 0 || otherwise(v, a);
  };
}
function annotateDependent(key, check2) {
  return (v, a) => !isObject(v) || !Object.hasOwn(v, key) || check2(v, a);
}
function unevaluatedProperties(check2) {
  return (v, a) => {
    if (!isObject(v) || a.allProps)
      return true;
    for (const k of Object.keys(v))
      if (!(a.props?.has(k) ?? false) && !check2(v[k]))
        return false;
    a.allProps = true;
    return true;
  };
}
function unevaluatedItems(check2) {
  return (v, a) => {
    if (!Array.isArray(v) || a.allItems)
      return true;
    for (let i = a.items; i < v.length; i++)
      if (!(a.indexes?.has(i) ?? false) && !check2(v[i]))
        return false;
    a.allItems = true;
    return true;
  };
}

// node_modules/@earendil-works/pi-schema/dist/compiler.js
var RESTART = /* @__PURE__ */ Symbol("restart");
var Compiler = class {
  r;
  draft;
  formats;
  /** Whether checks track the dynamic scope (the schema has a bookended `$dynamicRef`). */
  dynamic;
  schema;
  scope;
  cache = /* @__PURE__ */ new Map();
  annotatingCache = /* @__PURE__ */ new Map();
  constructor(schema, options, dynamic) {
    this.schema = schema;
    this.r = new Resolver(schema, options);
    this.draft = this.r.draft;
    this.formats = options.formats;
    this.dynamic = dynamic;
    this.scope = [];
  }
  /** The check of the root schema. */
  root() {
    return this.check(this.schema, this.r.rootBase);
  }
  /** The check of a schema (cached by schema object; a recursive reference goes through an indirection). */
  check(node, base) {
    if (node === true)
      return ALWAYS;
    if (node === false)
      return NEVER;
    if (!isSchemaObject(node))
      throw new Error(`A schema must be an object or a boolean, got ${JSON.stringify(node)}`);
    const cached = this.cache.get(node);
    if (cached !== void 0)
      return cached;
    const bare = this.bareType(node);
    if (bare !== void 0)
      return bare;
    const slot = { check: void 0 };
    this.cache.set(node, indirect(slot));
    const check2 = this.build(node, this.r.baseFor(node, base));
    slot.check = check2;
    this.cache.set(node, check2);
    return check2;
  }
  build(node, base) {
    if (this.draft === "7" && typeof node.$ref === "string")
      return this.ref(node.$ref, base);
    if (this.draft !== "7" && (node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0)) {
      return withFreshAnnotations(this.annotating(node, base));
    }
    const check2 = this.plain(node, base);
    return this.dynamic && this.r.isResource(node, base) ? scopedCheck(this.scope, base, check2) : check2;
  }
  /**
   * The module-level check of a schema that is only a `type` (with annotations), `ALWAYS` for one with no assertion
   * at all; undefined for every other schema. These are the most common subschemas and cost nothing to share.
   */
  bareType(node) {
    let type;
    for (const k in node) {
      if (k === "type")
        type = node.type;
      else if (!NEUTRAL_KEYWORDS.has(k))
        return void 0;
    }
    if (type === void 0)
      return ALWAYS;
    return typeof type === "string" ? TYPE_CHECKS.get(type) : void 0;
  }
  /** Every keyword of `node`, not tracking annotations. */
  plain(node, base) {
    const parts2 = [];
    const types = node.type === void 0 ? void 0 : Array.isArray(node.type) ? node.type : [node.type];
    const single = types?.length === 1 ? types[0] : void 0;
    let typeInGroup = false;
    if (single === "bytes") {
      parts2.push(bytesCheck(number(node.minLength) ?? 0, number(node.maxLength) ?? Number.POSITIVE_INFINITY));
      typeInGroup = true;
    } else {
      const string = this.stringGroup(node, single === "string");
      if (string !== void 0)
        parts2.push(string);
      const numeric = single === "number" || single === "integer" || single === "bigint";
      const mode = single === "number" ? 1 : single === "integer" ? 2 : single === "bigint" ? 3 : 0;
      const number3 = this.numberGroup(node, mode);
      if (number3 !== void 0)
        parts2.push(number3);
      const object = this.objectGroup(node, base, single === "object");
      if (object !== void 0)
        parts2.push(object);
      const array = this.arrayGroup(node, base, single === "array");
      if (array !== void 0)
        parts2.push(array);
      typeInGroup = single === "string" && string !== void 0 || numeric && number3 !== void 0 || single === "object" && object !== void 0 || single === "array" && array !== void 0;
    }
    if (types !== void 0 && !typeInGroup)
      parts2.unshift(typeCheck(types));
    this.inPlace(node, base, parts2);
    return and(parts2);
  }
  // The keywords that apply to the value itself, whatever its type.
  inPlace(node, base, parts2) {
    if (Array.isArray(node.enum))
      parts2.push(enumCheck(node.enum));
    if (Object.hasOwn(node, "const"))
      parts2.push(constCheck(node.const));
    if (Array.isArray(node.allOf))
      parts2.push(and(node.allOf.map((s) => this.check(s, base))));
    if (Array.isArray(node.anyOf))
      parts2.push(this.union(node.anyOf, base, false));
    if (Array.isArray(node.oneOf))
      parts2.push(this.union(node.oneOf, base, true));
    if (node.not !== void 0)
      parts2.push(notCheck(this.check(node.not, base)));
    if (node.if !== void 0 && (node.then !== void 0 || node.else !== void 0)) {
      const then = node.then === void 0 ? ALWAYS : this.check(node.then, base);
      const otherwise = node.else === void 0 ? ALWAYS : this.check(node.else, base);
      parts2.push(ifCheck(this.check(node.if, base), then, otherwise));
    }
    if (typeof node.$ref === "string")
      parts2.push(this.ref(node.$ref, base));
    if (this.draft !== "7" && typeof node.$dynamicRef === "string") {
      parts2.push(this.dynamicRef(node.$dynamicRef, base));
    }
  }
  union(branches, base, exactlyOne) {
    const checks = () => branches.map((s) => this.check(s, base));
    return constUnion(branches, exactlyOne) ?? this.tagged(branches, base) ?? (exactlyOne ? oneCheck(checks()) : anyOf(checks()));
  }
  ref(ref, base) {
    const target = this.r.resolve(ref, base);
    const check2 = this.check(target.node, target.base);
    return this.dynamic && target.base !== base ? scopedCheck(this.scope, target.base, check2) : check2;
  }
  dynamicRef(ref, base) {
    const resolved = this.bookended(ref, base);
    if (resolved === void 0)
      return this.ref(ref, base);
    const { initial, name } = resolved;
    const fallback = this.check(initial.node, initial.base);
    const lookup = this.dynamicLookup(name, (node, b) => this.check(node, b));
    const scope = this.scope;
    return (v) => {
      for (let i = 0; i < scope.length; i++) {
        const check2 = lookup(scope[i]);
        if (check2 !== null)
          return check2(v);
      }
      return fallback(v);
    };
  }
  /** The initial target and anchor name of a `$dynamicRef` that resolves dynamically, or undefined for a plain ref. */
  bookended(ref, base) {
    const initial = this.r.resolve(ref, base);
    const uri = resolveUri(ref, base);
    const name = uri.slice(documentOf(uri).length + 1);
    const anchored = isSchemaObject(initial.node) && initial.node.$dynamicAnchor === name;
    if (name === "" || name.startsWith("/") || !anchored)
      return void 0;
    if (!this.dynamic)
      throw RESTART;
    return { initial, name };
  }
  // Resolved at run time against the dynamic scope, so a schema with a bookended $dynamicRef keeps its compiler.
  dynamicLookup(name, compile2) {
    const found = /* @__PURE__ */ new Map();
    return (uri) => {
      const key = `${uri}#${name}`;
      let check2 = found.get(key);
      if (check2 === void 0) {
        const target = this.r.dynamicAnchors.get(key);
        check2 = target === void 0 ? null : compile2(target, this.r.baseOf.get(target) ?? uri);
        found.set(key, check2);
      }
      return check2;
    };
  }
  /** anyOf/oneOf whose branches are all objects with a distinct required const on one key: the tag picks the branch. */
  tagged(branches, base) {
    if (branches.length < 2)
      return void 0;
    const resolved = [];
    for (const branch of branches) {
      if (!isSchemaObject(branch))
        return void 0;
      const ref = typeof branch.$ref === "string" && Object.keys(branch).length === 1 ? branch.$ref : void 0;
      const node = ref === void 0 ? branch : this.r.resolve(ref, this.r.baseFor(branch, base)).node;
      if (!isSchemaObject(node))
        return void 0;
      resolved.push(node);
    }
    const first2 = resolved[0].properties;
    if (!isSchemaObject(first2))
      return void 0;
    for (const key of Object.keys(first2)) {
      const tags = resolved.map((s) => tagOf(s, key));
      if (tags.some((t) => t === void 0) || new Set(tags).size !== tags.length)
        continue;
      return taggedCheck(key, tags, branches.map((s) => this.check(s, base)));
    }
    return void 0;
  }
  stringGroup(node, strict) {
    const min = number(node.minLength) ?? 0;
    const max = number(node.maxLength) ?? Number.POSITIVE_INFINITY;
    const re = typeof node.pattern === "string" ? sharedRegex(node.pattern) : void 0;
    const format2 = this.formats !== void 0 && typeof node.format === "string" && Object.hasOwn(this.formats, node.format) ? this.formats[node.format] : void 0;
    if (min === 0 && max === Number.POSITIVE_INFINITY && re === void 0 && format2 === void 0)
      return void 0;
    return stringCheck(strict, min, max, re, format2);
  }
  numberGroup(node, mode) {
    const min = bound(node.minimum);
    const max = bound(node.maximum);
    const xmin = bound(node.exclusiveMinimum);
    const xmax = bound(node.exclusiveMaximum);
    const multipleOf = bound(node.multipleOf);
    if ([min, max, xmin, xmax, multipleOf].every((x) => x === void 0))
      return void 0;
    const inf = Number.POSITIVE_INFINITY;
    return numberCheck(mode, min ?? -inf, max ?? inf, xmin ?? -inf, xmax ?? inf, multipleOf);
  }
  objectGroup(node, base, strict) {
    const onlyCore = OBJECT_EXTRAS.every((k) => node[k] === void 0);
    const core = this.objectCore(node, base, onlyCore ? strict ? GUARD_STRICT : GUARD_LOOSE : GUARD_NONE);
    if (core !== void 0 && onlyCore)
      return core;
    const parts2 = core === void 0 ? [] : [core];
    if (node.propertyNames !== void 0)
      parts2.push(propertyNamesCheck(this.check(node.propertyNames, base)));
    const minProperties = number(node.minProperties);
    const maxProperties = number(node.maxProperties);
    if (minProperties !== void 0 || maxProperties !== void 0) {
      parts2.push(propertyCountCheck(minProperties ?? 0, maxProperties ?? Number.POSITIVE_INFINITY));
    }
    const dependentRequired = [];
    const dependentSchemas = [];
    if (this.draft !== "7") {
      for (const [k, list] of entries(node.dependentRequired))
        if (Array.isArray(list))
          dependentRequired.push([k, list]);
      for (const [k, s] of entries(node.dependentSchemas))
        dependentSchemas.push([k, this.check(s, base)]);
    }
    for (const [k, d] of entries(node.dependencies)) {
      if (Array.isArray(d))
        dependentRequired.push([k, d]);
      else
        dependentSchemas.push([k, this.check(d, base)]);
    }
    if (dependentRequired.length > 0)
      parts2.push(dependentRequiredCheck(dependentRequired));
    if (dependentSchemas.length > 0)
      parts2.push(dependentSchemasCheck(dependentSchemas));
    if (parts2.length === 0)
      return strict ? IS_OBJECT : void 0;
    return guardObject(and(parts2), strict);
  }
  objectCore(node, base, guard) {
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const required = Array.isArray(node.required) ? node.required.filter((k) => typeof k === "string") : [];
    const patterns = isSchemaObject(node.patternProperties) ? node.patternProperties : {};
    const additional = node.additionalProperties;
    const keys2 = Object.keys(properties);
    const patternKeys = Object.keys(patterns);
    if (keys2.length + required.length + patternKeys.length === 0 && (additional === void 0 || additional === true)) {
      return void 0;
    }
    const entries2 = [];
    for (const k of keys2) {
      const check2 = this.check(properties[k], base);
      const leaf2 = leafOf(check2);
      const flags = (leaf2?.[0] ?? 0) | (required.includes(k) ? REQUIRED : 0) | (k in Object.prototype ? INHERITED : 0);
      entries2.push(k, leaf2 === void 0 ? check2 : leaf2[1], flags);
    }
    const extraRequired = required.filter((k) => !Object.hasOwn(properties, k));
    const pats = patternKeys.map((p) => [sharedRegex(p), this.check(patterns[p], base)]);
    const extra = additional === void 0 || additional === true ? void 0 : this.check(additional, base);
    if (pats.length === 0 && extraRequired.length === 0 && (extra === void 0 || additional === false)) {
      const requiredCount = keys2.filter((k) => required.includes(k)).length;
      return declaredObject(entries2, requiredCount, additional === false, guard);
    }
    return openObject(entries2, keys2, extraRequired, pats, extra, guard);
  }
  arrayGroup(node, base, strict) {
    let prefix = [];
    let rest;
    if (Array.isArray(node.items)) {
      prefix = node.items;
      rest = node.additionalItems;
    } else {
      if (this.draft !== "7" && Array.isArray(node.prefixItems))
        prefix = node.prefixItems;
      rest = node.items;
    }
    const prefixChecks = prefix.map((s) => this.check(s, base));
    const restCheck = rest === void 0 || rest === true ? void 0 : this.check(rest, base);
    const minItems = number(node.minItems);
    const maxItems = number(node.maxItems);
    if (node.contains === void 0 && node.uniqueItems !== true && (prefixChecks.length > 0 || restCheck !== void 0)) {
      const guard = strict ? GUARD_STRICT : GUARD_LOOSE;
      return listCheck(guard, minItems ?? 0, maxItems ?? Number.POSITIVE_INFINITY, prefixChecks, restCheck);
    }
    const parts2 = [];
    if (prefixChecks.length > 0 || restCheck !== void 0)
      parts2.push(itemsCheck(prefixChecks, restCheck));
    if (minItems !== void 0 || maxItems !== void 0) {
      parts2.push(lengthCheck(minItems ?? 0, maxItems ?? Number.POSITIVE_INFINITY));
    }
    if (node.contains !== void 0) {
      const min = this.draft === "7" ? 1 : number(node.minContains) ?? 1;
      const max = this.draft === "7" ? Number.POSITIVE_INFINITY : number(node.maxContains) ?? Number.POSITIVE_INFINITY;
      parts2.push(containsCheck(this.check(node.contains, base), min, max));
    }
    if (node.uniqueItems === true)
      parts2.push(uniqueCheck);
    if (parts2.length === 0)
      return strict ? IS_ARRAY : void 0;
    return guardArray(and(parts2), strict);
  }
  /** The annotating check of a schema evaluated in place (only below `unevaluatedProperties`/`unevaluatedItems`). */
  annotating(node, base) {
    if (node === true)
      return ANNOTATING_TRUE;
    if (node === false)
      return ANNOTATING_FALSE;
    if (!isSchemaObject(node))
      throw new Error(`A schema must be an object or a boolean, got ${JSON.stringify(node)}`);
    const cached = this.annotatingCache.get(node);
    if (cached !== void 0)
      return cached;
    const slot = { check: void 0 };
    this.annotatingCache.set(node, indirectAnnotating(slot));
    const check2 = this.buildAnnotating(node, this.r.baseFor(node, base));
    slot.check = check2;
    this.annotatingCache.set(node, check2);
    return check2;
  }
  buildAnnotating(node, base) {
    const rest = {};
    let annotates = false;
    for (const k of Object.keys(node)) {
      if (ANNOTATING.has(k))
        annotates = true;
      else
        rest[k] = node[k];
    }
    const plain = this.plain(rest, base);
    const parts2 = [];
    if (annotates)
      this.annotatingParts(node, base, parts2);
    const all = parts2.length === 0 ? ignoreAnnotations(plain) : annotateAll(plain, parts2);
    const own = node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0 ? isolateAnnotations(all) : all;
    return this.dynamic && this.r.isResource(node, base) ? scopedAnnotating(this.scope, base, own) : own;
  }
  annotatingParts(node, base, parts2) {
    if (node.properties !== void 0 || node.patternProperties !== void 0 || node.additionalProperties !== void 0) {
      const props = entries(node.properties).map(([k, s]) => [k, this.check(s, base)]);
      const pats = entries(node.patternProperties).map(([p, s]) => [sharedRegex(p), this.check(s, base)]);
      const extra = node.additionalProperties === void 0 ? void 0 : this.check(node.additionalProperties, base);
      parts2.push(annotateObject(props, pats, extra));
    }
    if (node.prefixItems !== void 0 || node.items !== void 0 || node.contains !== void 0) {
      const prefix = Array.isArray(node.prefixItems) ? node.prefixItems : Array.isArray(node.items) ? node.items : [];
      const rest = Array.isArray(node.items) ? node.additionalItems : node.items;
      parts2.push(annotateArray(prefix.map((s) => this.check(s, base)), rest === void 0 ? void 0 : this.check(rest, base), node.contains === void 0 ? void 0 : this.check(node.contains, base), number(node.minContains) ?? 1, number(node.maxContains) ?? Number.POSITIVE_INFINITY));
    }
    if (Array.isArray(node.allOf))
      for (const s of node.allOf)
        parts2.push(this.annotating(s, base));
    if (Array.isArray(node.anyOf))
      parts2.push(annotateAny(node.anyOf.map((s) => this.annotating(s, base)), false));
    if (Array.isArray(node.oneOf))
      parts2.push(annotateAny(node.oneOf.map((s) => this.annotating(s, base)), true));
    if (node.if !== void 0) {
      const then = node.then === void 0 ? void 0 : this.annotating(node.then, base);
      const otherwise = node.else === void 0 ? void 0 : this.annotating(node.else, base);
      parts2.push(annotateIf(this.annotating(node.if, base), then, otherwise));
    }
    if (typeof node.$ref === "string")
      parts2.push(this.annotatingRef(node.$ref, base));
    if (typeof node.$dynamicRef === "string")
      parts2.push(this.annotatingDynamicRef(node.$dynamicRef, base));
    for (const [k, s] of entries(node.dependentSchemas))
      parts2.push(annotateDependent(k, this.annotating(s, base)));
    if (node.unevaluatedProperties !== void 0) {
      parts2.push(unevaluatedProperties(this.check(node.unevaluatedProperties, base)));
    }
    if (node.unevaluatedItems !== void 0)
      parts2.push(unevaluatedItems(this.check(node.unevaluatedItems, base)));
  }
  annotatingRef(ref, base) {
    const target = this.r.resolve(ref, base);
    const check2 = this.annotating(target.node, target.base);
    return this.dynamic && target.base !== base ? scopedAnnotating(this.scope, target.base, check2) : check2;
  }
  annotatingDynamicRef(ref, base) {
    const resolved = this.bookended(ref, base);
    if (resolved === void 0)
      return this.annotatingRef(ref, base);
    const { initial, name } = resolved;
    const fallback = this.annotating(initial.node, initial.base);
    const lookup = this.dynamicLookup(name, (node, b) => this.annotating(node, b));
    const scope = this.scope;
    return (v, a) => {
      for (let i = 0; i < scope.length; i++) {
        const check2 = lookup(scope[i]);
        if (check2 !== null)
          return check2(v, a);
      }
      return fallback(v, a);
    };
  }
};
var NEUTRAL_KEYWORDS = /* @__PURE__ */ new Set([
  "$schema",
  "$comment",
  "title",
  "description",
  "default",
  "examples",
  "deprecated",
  "readOnly",
  "writeOnly",
  "$defs",
  "definitions",
  "contentEncoding",
  "contentMediaType",
  "minContains",
  "maxContains",
  "$vocabulary"
]);
var OBJECT_EXTRAS = [
  "propertyNames",
  "minProperties",
  "maxProperties",
  "dependentRequired",
  "dependentSchemas",
  "dependencies"
];
var ANNOTATING = /* @__PURE__ */ new Set([
  "properties",
  "patternProperties",
  "additionalProperties",
  "prefixItems",
  "items",
  "additionalItems",
  "contains",
  "minContains",
  "maxContains",
  "allOf",
  "anyOf",
  "oneOf",
  "if",
  "then",
  "else",
  "$ref",
  "$dynamicRef",
  "dependentSchemas",
  "unevaluatedProperties",
  "unevaluatedItems"
]);
function constUnion(branches, exactlyOne) {
  const values = [];
  for (const branch of branches) {
    if (!isSchemaObject(branch) || !Object.hasOwn(branch, "const"))
      return void 0;
    for (const k of Object.keys(branch))
      if (k !== "const" && !NEUTRAL_KEYWORDS.has(k))
        return void 0;
    if (typeof branch.const === "object" && branch.const !== null)
      return void 0;
    if (exactlyOne && values.includes(branch.const))
      return void 0;
    values.push(branch.const);
  }
  return enumCheck(values);
}
function anyOf(checks) {
  const types = [];
  const rest = [];
  for (const check2 of checks) {
    const type = BARE_TYPES.get(check2);
    if (type === void 0)
      rest.push(check2);
    else
      types.push(type);
  }
  return types.length === 0 ? anyCheck(rest) : maskedAnyCheck(typeMask(types), rest);
}
var BARE_TYPES = new Map([...TYPE_CHECKS].map(([type, check2]) => [check2, type]));
function tagOf(branch, key) {
  const properties = branch.properties;
  if (branch.type !== "object" || !Array.isArray(branch.required) || !branch.required.includes(key))
    return void 0;
  const tag = isSchemaObject(properties) ? properties[key] : void 0;
  if (!isSchemaObject(tag) || !Object.hasOwn(tag, "const"))
    return void 0;
  return typeof tag.const === "object" && tag.const !== null ? void 0 : tag.const;
}
function bound(value) {
  return typeof value === "number" || typeof value === "bigint" ? value : void 0;
}
function number(value) {
  return typeof value === "number" ? value : void 0;
}
function entries(value) {
  return isSchemaObject(value) ? Object.entries(value) : [];
}

// node_modules/@earendil-works/pi-schema/dist/explain.js
var Explainer = class {
  c;
  schema;
  /**
   * The errors of `$ref` targets for object values, within one errors() call: a recursive union explains each branch
   * to pick the one to blame, and every branch would explain the same children again, exponentially in the depth.
   */
  memo = void 0;
  constructor(compiler2, schema) {
    this.c = compiler2;
    this.schema = schema;
    compiler2.root();
  }
  /** The errors of `value`, at least one (`value` failed the check). */
  errors(value) {
    const out = [];
    try {
      this.walk(this.schema, this.c.r.rootBase, value, "", out);
    } finally {
      this.memo = void 0;
    }
    if (out.length === 0)
      out.push({ path: "", keyword: "schema", message: "invalid" });
    return out;
  }
  ok(node, base, v) {
    return this.c.check(node, base)(v);
  }
  // For $dynamicRef schemas this check runs outside the original dynamic scope, so their errors are approximate.
  walk(node, base, v, path, out) {
    if (node === true)
      return;
    if (node === false) {
      out.push({ path, keyword: "false", message: "no value is allowed here" });
      return;
    }
    if (!isSchemaObject(node))
      return;
    const b = this.c.r.baseFor(node, base);
    if (this.ok(node, b, v))
      return;
    const start = out.length;
    const push = (keyword, message, at = path) => {
      out.push({ path: at, keyword, message });
    };
    if (this.c.draft === "7" && typeof node.$ref === "string") {
      this.walkRef(node.$ref, b, v, path, out);
      return;
    }
    if (node.type !== void 0) {
      const types = Array.isArray(node.type) ? node.type : [node.type];
      const checks = types.map((t) => (typeof t === "string" ? TYPE_CHECKS.get(t) : void 0) ?? NEVER);
      if (!checks.some((check2) => check2(v))) {
        push("type", `expected ${types.join(" or ")}, got ${typeName(v)}`);
        return;
      }
    }
    if (Array.isArray(node.enum) && !enumCheck(node.enum)(v))
      push("enum", `expected one of ${listValues(node.enum)}`);
    if (Object.hasOwn(node, "const") && !constCheck(node.const)(v))
      push("const", `expected ${JSON.stringify(node.const)}`);
    if (typeof v === "string" && node.type !== "bytes")
      this.walkString(node, v, push);
    if (v instanceof Uint8Array && node.type === "bytes")
      this.walkBytes(node, v, push);
    if (typeof v === "number" || typeof v === "bigint")
      this.walkNumber(node, v, push);
    if (isObject(v))
      this.walkObject(node, b, v, path, out, push);
    if (Array.isArray(v))
      this.walkArray(node, b, v, path, out, push);
    if (Array.isArray(node.allOf))
      for (const s of node.allOf)
        this.walk(s, b, v, path, out);
    if (Array.isArray(node.anyOf))
      this.walkUnion(node.anyOf, b, v, path, out, false);
    if (Array.isArray(node.oneOf))
      this.walkUnion(node.oneOf, b, v, path, out, true);
    if (node.not !== void 0 && this.ok(node.not, b, v))
      push("not", "must not match the schema in not");
    if (node.if !== void 0) {
      const branch = this.ok(node.if, b, v) ? node.then : node.else;
      if (branch !== void 0)
        this.walk(branch, b, v, path, out);
    }
    if (typeof node.$ref === "string")
      this.walkRef(node.$ref, b, v, path, out);
    if (out.length === start && (node.unevaluatedProperties !== void 0 || node.unevaluatedItems !== void 0)) {
      this.walkUnevaluated(node, b, v, path, out);
    }
    if (out.length === start && typeof node.$dynamicRef === "string") {
      push("$dynamicRef", "does not match the dynamically referenced schema");
    }
  }
  walkRef(ref, base, v, path, out) {
    const target = this.c.r.resolve(ref, base);
    if (target.node === false && this.c.r.isUnresolved(ref, base)) {
      out.push({ path, keyword: "$ref", message: `unresolved reference ${ref}` });
      return;
    }
    if (!isSchemaObject(target.node) || typeof v !== "object" || v === null) {
      this.walk(target.node, target.base, v, path, out);
      return;
    }
    this.memo ??= /* @__PURE__ */ new Map();
    let values = this.memo.get(target.node);
    const known = values?.get(v);
    if (known !== void 0 && known.path === path) {
      out.push(...known.errors);
      return;
    }
    const errors = [];
    this.walk(target.node, target.base, v, path, errors);
    if (values === void 0) {
      values = /* @__PURE__ */ new Map();
      this.memo.set(target.node, values);
    }
    values.set(v, { path, errors });
    out.push(...errors);
  }
  walkString(node, v, push) {
    const n = codePoints(v);
    if (typeof node.minLength === "number" && n < node.minLength) {
      push("minLength", `expected at least ${node.minLength} characters`);
    }
    if (typeof node.maxLength === "number" && n > node.maxLength) {
      push("maxLength", `expected at most ${node.maxLength} characters`);
    }
    if (typeof node.pattern === "string" && !sharedRegex(node.pattern).test(v)) {
      push("pattern", `expected to match ${node.pattern}`);
    }
    const formats = this.c.formats;
    const format2 = formats !== void 0 && typeof node.format === "string" && Object.hasOwn(formats, node.format) ? formats[node.format] : void 0;
    if (format2 !== void 0 && !format2(v))
      push("format", `expected format ${node.format}`);
  }
  walkBytes(node, v, push) {
    if (typeof node.minLength === "number" && v.length < node.minLength) {
      push("minLength", `expected at least ${node.minLength} bytes`);
    }
    if (typeof node.maxLength === "number" && v.length > node.maxLength) {
      push("maxLength", `expected at most ${node.maxLength} bytes`);
    }
  }
  // Numbers and bigints alike: bounds of either kind compare with values of either kind.
  walkNumber(node, v, push) {
    const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf } = node;
    if (isBound(minimum) && v < minimum)
      push("minimum", `expected >= ${minimum}`);
    if (isBound(maximum) && v > maximum)
      push("maximum", `expected <= ${maximum}`);
    if (isBound(exclusiveMinimum) && v <= exclusiveMinimum)
      push("exclusiveMinimum", `expected > ${exclusiveMinimum}`);
    if (isBound(exclusiveMaximum) && v >= exclusiveMaximum)
      push("exclusiveMaximum", `expected < ${exclusiveMaximum}`);
    if (isBound(multipleOf) && !isMultiple(v, multipleOf))
      push("multipleOf", `expected a multiple of ${multipleOf}`);
  }
  walkObject(node, b, v, path, out, push) {
    const properties = isSchemaObject(node.properties) ? node.properties : {};
    const required = Array.isArray(node.required) ? node.required : [];
    for (const k of required) {
      if (typeof k !== "string")
        continue;
      const accepted = v[k] === void 0 && Object.hasOwn(properties, k) && this.ok(properties[k], b, void 0);
      if (!Object.hasOwn(v, k) || v[k] === void 0 && !accepted)
        push("required", "missing", pointer(path, k));
    }
    for (const k of Object.keys(properties)) {
      if (Object.hasOwn(v, k) && v[k] !== void 0)
        this.walk(properties[k], b, v[k], pointer(path, k), out);
    }
    const patterns = isSchemaObject(node.patternProperties) ? Object.entries(node.patternProperties) : [];
    for (const k of Object.keys(v)) {
      let matched = Object.hasOwn(properties, k);
      for (const [p, s] of patterns) {
        if (sharedRegex(p).test(k)) {
          matched = true;
          this.walk(s, b, v[k], pointer(path, k), out);
        }
      }
      if (!matched && node.additionalProperties !== void 0) {
        if (node.additionalProperties === false)
          push("additionalProperties", "unknown field", pointer(path, k));
        else
          this.walk(node.additionalProperties, b, v[k], pointer(path, k), out);
      }
      if (node.propertyNames !== void 0 && !this.ok(node.propertyNames, b, k)) {
        push("propertyNames", "invalid property name", pointer(path, k));
      }
    }
    const count = Object.keys(v).length;
    if (typeof node.minProperties === "number" && count < node.minProperties) {
      push("minProperties", `expected at least ${node.minProperties} properties`);
    }
    if (typeof node.maxProperties === "number" && count > node.maxProperties) {
      push("maxProperties", `expected at most ${node.maxProperties} properties`);
    }
    const dependencies = {
      ...this.c.draft === "7" || !isSchemaObject(node.dependentRequired) ? {} : node.dependentRequired,
      ...isSchemaObject(node.dependencies) ? node.dependencies : {}
    };
    for (const [k, d] of Object.entries(dependencies)) {
      if (!Object.hasOwn(v, k))
        continue;
      if (!Array.isArray(d))
        this.walk(d, b, v, path, out);
      else
        for (const r of d)
          if (!Object.hasOwn(v, r))
            push("dependentRequired", `required when ${k} is present`, pointer(path, r));
    }
    if (this.c.draft !== "7" && isSchemaObject(node.dependentSchemas)) {
      for (const [k, s] of Object.entries(node.dependentSchemas))
        if (Object.hasOwn(v, k))
          this.walk(s, b, v, path, out);
    }
  }
  walkArray(node, b, v, path, out, push) {
    let prefix = [];
    let rest;
    if (Array.isArray(node.items)) {
      prefix = node.items;
      rest = node.additionalItems;
    } else {
      if (this.c.draft !== "7" && Array.isArray(node.prefixItems))
        prefix = node.prefixItems;
      rest = node.items;
    }
    for (let i = 0; i < v.length; i++) {
      const s = i < prefix.length ? prefix[i] : rest;
      if (s !== void 0)
        this.walk(s, b, v[i], `${path}/${i}`, out);
    }
    if (typeof node.minItems === "number" && v.length < node.minItems) {
      push("minItems", `expected at least ${node.minItems} items`);
    }
    if (typeof node.maxItems === "number" && v.length > node.maxItems) {
      push("maxItems", `expected at most ${node.maxItems} items`);
    }
    if (node.uniqueItems === true && !uniqueCheck(v))
      push("uniqueItems", "expected unique items");
    if (node.contains !== void 0) {
      const draft7 = this.c.draft === "7";
      const min = draft7 || typeof node.minContains !== "number" ? 1 : node.minContains;
      const max = draft7 || typeof node.maxContains !== "number" ? Number.POSITIVE_INFINITY : node.maxContains;
      if (!containsCheck(this.c.check(node.contains, b), min, max)(v)) {
        push("contains", containsMessage(min, max));
      }
    }
  }
  walkUnion(branches, b, v, path, out, exactlyOne) {
    const matches = branches.filter((s) => this.ok(s, b, v)).length;
    if (matches === 1 || !exactlyOne && matches > 0)
      return;
    const keyword = exactlyOne ? "oneOf" : "anyOf";
    if (matches > 1) {
      out.push({ path, keyword, message: "matches more than one alternative" });
      return;
    }
    const tag = this.tagOf(branches, b);
    if (tag !== void 0 && isObject(v)) {
      const i = tag.values.indexOf(v[tag.key]);
      if (i < 0)
        out.push({
          path: pointer(path, tag.key),
          keyword,
          message: `expected one of ${listValues(tag.values)}`
        });
      else
        this.walk(branches[i], b, v, path, out);
      return;
    }
    let best;
    for (const s of branches) {
      const errors = [];
      this.walk(s, b, v, path, errors);
      if (errors.length === 0)
        continue;
      const declared = isObject(v) ? this.declaredKeys(s, b, v) : 0;
      const better = best === void 0 || declared > best.declared || declared === best.declared && errors[0].path.length > best.errors[0].path.length;
      if (better)
        best = { errors, declared };
    }
    out.push(...best?.errors ?? [{ path, keyword, message: "matches no alternative" }]);
  }
  /** How many of the keys of `v` the branch `s` (through a `$ref`) declares in `properties`. */
  declaredKeys(s, b, v) {
    const node = isSchemaObject(s) && typeof s.$ref === "string" ? this.c.r.resolve(s.$ref, this.c.r.baseFor(s, b)).node : s;
    const properties = isSchemaObject(node) && isSchemaObject(node.properties) ? node.properties : {};
    return Object.keys(v).filter((k) => Object.hasOwn(properties, k)).length;
  }
  tagOf(branches, b) {
    const resolved = branches.map((s) => isSchemaObject(s) && typeof s.$ref === "string" ? this.c.r.resolve(s.$ref, this.c.r.baseFor(s, b)).node : s);
    const first2 = resolved[0];
    if (!isSchemaObject(first2) || !isSchemaObject(first2.properties))
      return void 0;
    for (const key of Object.keys(first2.properties)) {
      const values = resolved.map((s) => {
        const tag = isSchemaObject(s) && isSchemaObject(s.properties) ? s.properties[key] : void 0;
        return isSchemaObject(tag) ? tag.const : void 0;
      });
      const primitive = values.every((x) => x !== void 0 && (typeof x !== "object" || x === null));
      if (primitive && new Set(values).size === values.length)
        return { key, values };
    }
    return void 0;
  }
  walkUnevaluated(node, b, v, path, out) {
    const { unevaluatedProperties: unevaluatedProperties2, unevaluatedItems: unevaluatedItems2, $id: _id, ...rest } = node;
    const a = newAnnotations();
    this.c.annotating(rest, b)(v, a);
    if (isObject(v) && unevaluatedProperties2 !== void 0 && !a.allProps) {
      for (const k of Object.keys(v)) {
        if (a.props?.has(k))
          continue;
        if (unevaluatedProperties2 === false) {
          out.push({ path: pointer(path, k), keyword: "unevaluatedProperties", message: "unknown field" });
        } else
          this.walk(unevaluatedProperties2, b, v[k], pointer(path, k), out);
      }
    }
    if (Array.isArray(v) && unevaluatedItems2 !== void 0 && !a.allItems) {
      for (let i = a.items; i < v.length; i++) {
        if (a.indexes?.has(i))
          continue;
        if (unevaluatedItems2 === false) {
          out.push({ path: `${path}/${i}`, keyword: "unevaluatedItems", message: "unexpected item" });
        } else
          this.walk(unevaluatedItems2, b, v[i], `${path}/${i}`, out);
      }
    }
  }
};
var LISTED_VALUES = 20;
function listValues(values) {
  if (values.length <= LISTED_VALUES)
    return JSON.stringify(values);
  const listed = JSON.stringify(values.slice(0, LISTED_VALUES));
  return `${listed.slice(0, -1)}, ... and ${values.length - LISTED_VALUES} more]`;
}
function containsMessage(min, max) {
  if (max === Number.POSITIVE_INFINITY)
    return `expected at least ${min} matching ${min === 1 ? "item" : "items"}`;
  if (min === 0)
    return `expected at most ${max} matching ${max === 1 ? "item" : "items"}`;
  return `expected between ${min} and ${max} matching items`;
}
function isBound(value) {
  return typeof value === "number" || typeof value === "bigint";
}
function pointer(path, key) {
  return `${path}/${String(key).replace(/~/g, "~0").replace(/\//g, "~1")}`;
}
function typeName(v) {
  if (v === null)
    return "null";
  if (Array.isArray(v))
    return "array";
  if (v instanceof Uint8Array)
    return "bytes";
  if (typeof v === "bigint")
    return "bigint";
  if (typeof v === "number" && Number.isInteger(v))
    return "integer";
  if (typeof v === "number" && !Number.isFinite(v))
    return String(v);
  return typeof v;
}

// node_modules/@earendil-works/pi-schema/dist/validator.js
function compile(schema, options = NO_OPTIONS) {
  const check2 = compileCheck(schema, options);
  return options.coerce === true ? new CoercingValidator(schema, options, check2) : new Validator(schema, options, check2);
}
var NO_OPTIONS = Object.freeze({});
var Validator = class {
  /** Whether `value` is valid. A plain function: it may be passed around without its validator. */
  check;
  schema;
  options;
  explainer = void 0;
  constructor(schema, options, check2) {
    this.check = check2;
    this.schema = schema;
    this.options = options;
  }
  /**
   * Why `value` is invalid: one error per failing keyword, `[]` when it is valid. Built on the first failure and
   * kept, so a validator whose values always pass never pays for it.
   */
  errors(value) {
    if (this.check(value))
      return [];
    this.explainer ??= new Explainer(compiler(this.schema, this.options), this.schema);
    return this.explainer.errors(value);
  }
  /**
   * `value` itself when it is valid, else its errors: check() and errors() in one result, without coercion.
   *
   * Not TypeBox's `Value.Parse`, which also clones, fills defaults, converts and strips undeclared properties before
   * it checks. This only checks: the strict replacement where `Value.Parse` is used to validate (its other steps
   * change nothing for a valid value of a schema without defaults or extra properties). Use `parse()` with
   * `coerce: true` for conversion.
   */
  validate(value) {
    return this.check(value) ? { ok: true, value } : { ok: false, errors: this.errors(value) };
  }
};
var CoercingValidator = class extends Validator {
  coercer = void 0;
  /**
   * `value` coerced towards the schema: numeric strings to numbers, `"true"` to `true`, a single value to a one-item
   * array, an optional `null` dropped, the first union branch the value converts to (the README lists every rule).
   * Only the changed paths are copied; `value` comes back itself when nothing changes, and is never modified. Values
   * that cannot be coerced stay as they are. The rules are built on the first call.
   */
  coerce(value) {
    this.coercer ??= new Coercer(compiler(this.schema, this.options), this.schema);
    return this.coercer.coerce(value);
  }
  /** Coerces `value`, then checks it: the coerced value when it is valid, else its errors. */
  parse(value) {
    return this.validate(this.coerce(value));
  }
};
function compileCheck(schema, options) {
  return compiler(schema, options).root();
}
function compiler(schema, options) {
  const plain = new Compiler(schema, options, false);
  try {
    plain.root();
    return plain;
  } catch (error) {
    if (error !== RESTART)
      throw error;
    return new Compiler(schema, options, true);
  }
}

// node_modules/@earendil-works/pi-roam/dist/src/api/v1/shared/check-value.js
function checkValue(schema, value) {
  let validator = validators.get(schema);
  if (validator === void 0) {
    validator = compile(schema);
    validators.set(schema, validator);
  }
  if (validator.check(value))
    return void 0;
  const error = validator.errors(value)[0];
  return `${error.path || "/"}: ${error.message}`;
}
var validators = /* @__PURE__ */ new WeakMap();

// arc-object/src/core/ask.ts
import { createHash as createHash2 } from "node:crypto";

// arc-object/src/core/home.ts
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
var TYPES = ["markdown", "sqlite", "code", "agent", "graph"];
var SOURCE = "source";
var FIND = "find";
var MARKDOWN = "markdown";
var BUILTIN_KEYS = [SOURCE, FIND];
var HOME_ARC = "home";
var UUIDV7 = "xxxxxxxx-xxxx-7xxx-[89ab]xxx-xxxxxxxxxxxx".replaceAll("x", "[0-9a-f]");
function newestFirst(column) {
  return `case when ${column} glob '${UUIDV7}' then ${column} end desc, ${column}`;
}
var ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]*$/;
function isId(id2) {
  return ID.test(id2) && !id2.includes("..");
}
function assertId(id2) {
  if (!isId(id2)) throw new Error(`not a valid arc id: ${JSON.stringify(id2)}`);
}
var Home = class {
  db;
  s;
  constructor(path) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path, { timeout: 5e3 });
    this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = normal;
			pragma foreign_keys = on;
			create table if not exists arcs (id text primary key) without rowid;
			create table if not exists listings (
				arc text not null references arcs(id), pos integer not null, key text not null,
				primary key (arc, pos)
			) without rowid;
			create index if not exists arcs_by_time on arcs (${newestFirst("id")});
			create index if not exists listings_by_key_time on listings (key, ${newestFirst("arc")});
			create table if not exists keys (
				arc text primary key references arcs(id), type text not null, backing text references arcs(id)
			) without rowid;
			create table if not exists backings (
				arc text primary key references arcs(id), location text not null, scope text
			) without rowid;
		`);
    const p = (sql) => this.db.prepare(sql);
    this.s = {
      insertIfMissing: p("insert or ignore into arcs (id) values (?)"),
      has: p("select 1 from arcs where id = ?"),
      listed: p("select key from listings where arc = ? order by pos"),
      clear: p("delete from listings where arc = ?"),
      list: p("insert into listings (arc, pos, key) values (?, ?, ?)"),
      key: p("select type, backing from keys where arc = ?"),
      setKey: p("insert into keys (arc, type, backing) values (?, ?, ?) on conflict (arc) do update set type = excluded.type, backing = excluded.backing"),
      backing: p("select location, scope from backings where arc = ?"),
      setBacking: p("insert into backings (arc, location, scope) values (?, ?, ?) on conflict (arc) do update set location = excluded.location, scope = excluded.scope"),
      count: p("select count(*) as n from arcs"),
      allKeys: p("select arc from keys order by arc")
    };
  }
  /** Run many writes as one transaction. Nested calls join the outer one. */
  transaction(fn) {
    if (this.db.isTransaction) return fn();
    this.db.exec("begin immediate");
    try {
      const out = fn();
      this.db.exec("commit");
      return out;
    } catch (error) {
      this.db.exec("rollback");
      throw error;
    }
  }
  has(id2) {
    return this.s.has.get(id2) !== void 0;
  }
  /** Create an arc. Throws if the id exists. */
  create(id2) {
    if (!this.ensure(id2)) throw new Error(`arc exists: ${id2}`);
    return { id: id2, keys: [] };
  }
  /** Create an arc unless it exists. Returns whether it was created. */
  ensure(id2) {
    assertId(id2);
    return Number(this.s.insertIfMissing.run(id2).changes) > 0;
  }
  get(id2) {
    if (!this.has(id2)) return void 0;
    return { id: id2, keys: this.s.listed.all(id2).map((r) => r.key) };
  }
  /** Replace an arc's list. Every listed key is either built in or a declared key arc. */
  setKeys(id2, keys2) {
    if (!this.has(id2)) throw new Error(`unknown arc: ${id2}`);
    const seen = /* @__PURE__ */ new Set();
    for (const key of keys2) {
      if (seen.has(key)) throw new Error(`key listed twice on ${id2}: ${key}`);
      seen.add(key);
      if (BUILTIN_KEYS.includes(key)) continue;
      if (!this.key(key)) throw new Error(`not a key: ${key}`);
    }
    if (keys2.includes(SOURCE) && !this.key(id2)) throw new Error(`only a key lists \`source\`: ${id2}`);
    this.transaction(() => {
      this.s.clear.run(id2);
      keys2.forEach((key, pos) => this.s.list.run(id2, pos, key));
    });
    return { id: id2, keys: [...keys2] };
  }
  /** Add keys to an arc's list, ahead of what it lists already. Keys it lists stay where they are. */
  addKeys(id2, keys2) {
    const have = this.get(id2)?.keys;
    if (!have) throw new Error(`unknown arc: ${id2}`);
    const add = keys2.filter((k) => !have.includes(k));
    return add.length ? this.setKeys(id2, [...add, ...have]) : { id: id2, keys: have };
  }
  /** Declare an arc to be a key. */
  declareKey(id2, decl) {
    if (!this.has(id2)) throw new Error(`unknown arc: ${id2}`);
    if (!TYPES.includes(decl.type)) throw new Error(`unknown type: ${decl.type}`);
    if (decl.backing !== void 0 && !this.backing(decl.backing)) throw new Error(`not a backing: ${decl.backing}`);
    this.s.setKey.run(id2, decl.type, decl.backing ?? null);
  }
  key(id2) {
    const row = this.s.key.get(id2);
    if (!row) return void 0;
    return { type: row.type, ...row.backing ? { backing: row.backing } : {} };
  }
  /** Every key arc, sorted. */
  keys() {
    return this.s.allKeys.all().map((r) => r.arc);
  }
  /** Declare an arc to be a backing. */
  declareBacking(id2, decl) {
    if (!this.has(id2)) throw new Error(`unknown arc: ${id2}`);
    this.s.setBacking.run(id2, decl.location, decl.scope ? JSON.stringify(decl.scope) : null);
  }
  backing(id2) {
    const row = this.s.backing.get(id2);
    if (!row) return void 0;
    return { location: row.location, ...row.scope ? { scope: JSON.parse(row.scope) } : {} };
  }
  /** Arc ids: UUIDv7s first, newest first, then every other id in text order. */
  list(options = {}) {
    const where = [];
    const params2 = [];
    const byKey = options.key !== void 0;
    const col = byKey ? "l.arc" : "a.id";
    if (byKey) {
      where.push("l.key = ?");
      params2.push(options.key);
    }
    if (options.query) {
      where.push(`instr(${col}, ?) > 0`);
      params2.push(options.query);
    }
    params2.push(options.limit ?? -1, options.offset ?? 0);
    const sql = `select ${col} as id from ${byKey ? "listings l" : "arcs a"}${where.length ? ` where ${where.join(" and ")}` : ""} order by ${newestFirst(col)} limit ? offset ?`;
    return this.db.prepare(sql).all(...params2).map((r) => r.id);
  }
  count() {
    return this.s.count.get().n;
  }
  close() {
    this.db.close();
  }
};

// arc-object/src/core/find.ts
import { existsSync as existsSync3 } from "node:fs";

// arc-object/src/core/sync.ts
import { DatabaseSync as DatabaseSync5 } from "node:sqlite";

// arc-object/src/core/world.ts
import { homedir } from "node:os";
import { dirname as dirname4, isAbsolute as isAbsolute2, join as join3, resolve as resolve3 } from "node:path";
import { fileURLToPath } from "node:url";

// arc-object/src/core/links.ts
import { mkdirSync as mkdirSync2 } from "node:fs";
import { dirname as dirname2 } from "node:path";
import { DatabaseSync as DatabaseSync2 } from "node:sqlite";
var KIND = /^[A-Za-z][A-Za-z0-9_]*$/;
var Links = class {
  db;
  home;
  constructor(path, home) {
    if (path !== ":memory:") mkdirSync2(dirname2(path), { recursive: true });
    this.home = home;
    this.db = new DatabaseSync2(path, { timeout: 5e3 });
    this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = normal;
			create table if not exists links (
				"from" text not null, kind text not null, "to" text not null,
				primary key ("from", kind, "to")
			) without rowid;
			create index if not exists links_by_to on links ("to", kind, "from");
		`);
  }
  link(from, kind, to) {
    if (!KIND.test(kind)) throw new Error(`not a link kind: ${JSON.stringify(kind)}`);
    for (const end of [from, to]) if (!this.home.has(end)) throw new Error(`unknown arc: ${end}`);
    this.db.prepare(`insert or ignore into links ("from", kind, "to") values (?, ?, ?)`).run(from, kind, to);
  }
  unlink(from, kind, to) {
    this.db.prepare(`delete from links where "from" = ? and kind = ? and "to" = ?`).run(from, kind, to);
  }
  /** Arcs this arc links to with `kind`. */
  out(arc2, kind) {
    return this.db.prepare(`select "to" as id from links where "from" = ? and kind = ? order by 1`).all(arc2, kind).map((r) => r.id);
  }
  /** Arcs that link to this arc with `kind`. */
  in(arc2, kind) {
    return this.db.prepare(`select "from" as id from links where "to" = ? and kind = ? order by 1`).all(arc2, kind).map((r) => r.id);
  }
  /** Every link touching this arc, either end. */
  around(arc2) {
    return {
      out: this.db.prepare(`select kind, "to" from links where "from" = ? order by kind, "to"`).all(arc2).map((r) => ({ kind: r.kind, to: r.to })),
      in: this.db.prepare(`select kind, "from" from links where "to" = ? order by kind, "from"`).all(arc2).map((r) => ({ kind: r.kind, from: r.from }))
    };
  }
  close() {
    this.db.close();
  }
};

// arc-object/src/core/receipts.ts
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync as mkdirSync3 } from "node:fs";
import { dirname as dirname3 } from "node:path";
import { DatabaseSync as DatabaseSync3 } from "node:sqlite";
function readArc(text) {
  if (!text.startsWith("[")) return text;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
function receiptId(askId) {
  const tail = askId ? createHash("sha256").update(askId).digest("hex").slice(0, 24) : randomUUID().replaceAll("-", "").slice(0, 24);
  return `receipt.${tail}`;
}
var RECEIPT_ID = /\breceipt\.[0-9a-f]{24}\b/g;
function isReceiptId(id2) {
  return new RegExp(`^${RECEIPT_ID.source}$`).test(id2);
}
function receiptIdsIn(text) {
  return [...new Set(text.match(RECEIPT_ID) ?? [])];
}
var COLUMNS = ["id", "arc", "key", "type", "source", "input", "output", "ms", "bytes", "status", "error", "variant", "ask_id", "at"];
var KEPT = ["args", "value"];
var LIGHT = COLUMNS.map((c) => `"${c}"`).join(", ");
var ABOUT = String.raw`(arc = :arc or (arc >= '[' and arc < '\' and case when json_valid(arc) then exists (select 1 from json_each(arc) where value = :arc) end))`;
function answerHash(value) {
  return createHash("sha256").update(value).digest();
}
function isCompact(db) {
  return db.prepare("select type from sqlite_master where name = 'receipts'").get()?.type === "view";
}
var Receipts = class {
  db;
  compact;
  constructor(path) {
    if (path !== ":memory:") mkdirSync3(dirname3(path), { recursive: true });
    this.db = new DatabaseSync3(path, { timeout: 5e3 });
    this.db.exec(`
			pragma journal_mode = wal;
			pragma synchronous = full;
			create table if not exists last_sync (id integer primary key, report text not null);
		`);
    this.compact = isCompact(this.db);
    if (this.compact) return;
    this.db.exec(`
			create table if not exists receipts (
				seq integer primary key autoincrement,
				id text not null unique, arc text not null, key text not null, type text,
				source text, input text not null, output text, ms real not null, bytes integer not null,
				status text not null, error text, variant text, ask_id text unique, at text not null,
				args text, value text
			);
			create index if not exists receipts_by_arc on receipts (arc, seq);
		`);
    this.migrate();
  }
  /** Add the kept columns to a file made before them. Its rows stay null: not kept. */
  migrate() {
    const missing = () => {
      const have = new Set(this.db.prepare("select name from pragma_table_info('receipts')").all().map((r) => r.name));
      return KEPT.filter((c) => !have.has(c));
    };
    if (!missing().length) return;
    this.db.exec("begin immediate");
    try {
      for (const column of missing()) this.db.exec(`alter table receipts add column "${column}" text`);
      this.db.exec("commit");
    } catch (error) {
      this.db.exec("rollback");
      throw error;
    }
  }
  /** Append a receipt. False when its ask id is already here. Without `kept` (a receipt from elsewhere), its args and value read as not kept. */
  append(r, kept) {
    const values = [
      r.id,
      typeof r.arc === "string" ? r.arc : JSON.stringify(r.arc),
      r.key,
      r.type,
      r.source,
      r.input,
      r.output,
      r.ms,
      r.bytes,
      r.status,
      r.error ?? null,
      r.variant ?? null,
      r.askId ?? null,
      r.at,
      kept?.args ?? null
    ];
    const value = kept?.value ?? null;
    const insert = (table, column, last) => Number(this.db.prepare(`insert or ignore into ${table} (${LIGHT}, args, ${column}) values (${values.map(() => "?").join(", ")}, ?)`).run(...values, last).changes) > 0;
    if (!this.compact) return insert("receipts", "value", value);
    const hash = value === null ? null : answerHash(value);
    const both = () => {
      const added = insert("receipt_rows", "answer", hash);
      if (added && hash) this.db.prepare("insert or ignore into answers (hash, value) values (?, ?)").run(hash, value);
      return added;
    };
    if (this.db.isTransaction) return both();
    this.db.exec("begin immediate");
    try {
      const added = both();
      this.db.exec("commit");
      return added;
    } catch (error) {
      this.db.exec("rollback");
      throw error;
    }
  }
  get(id2) {
    const row = this.db.prepare(`select ${LIGHT} from receipts where id = ?`).get(id2);
    return row && toReceipt(row);
  }
  /** Ids of the receipts about an arc, newest first. */
  about(arc2, limit = -1, offset = 0) {
    return this.db.prepare(`select id from receipts where ${ABOUT} order by seq desc limit :limit offset :offset`).all({ ":arc": arc2, ":limit": limit, ":offset": offset }).map((r) => r.id);
  }
  countAbout(arc2) {
    return this.db.prepare(`select count(*) as n from receipts where ${ABOUT}`).get({ ":arc": arc2 }).n;
  }
  /** The representation kept on a receipt, as JSON text. Null when there is none or it wasn't kept. */
  keptValue(id2) {
    return this.db.prepare("select value from receipts where id = ?").get(id2)?.value ?? null;
  }
  all() {
    return this.db.prepare(`select ${LIGHT} from receipts order by seq`).all().map(toReceipt);
  }
  close() {
    this.db.close();
  }
};
function toReceipt(row) {
  const r = {
    id: row.id,
    arc: readArc(row.arc),
    key: row.key,
    type: row.type ?? null,
    source: row.source ?? null,
    input: row.input,
    output: row.output ?? null,
    ms: row.ms,
    bytes: row.bytes,
    status: row.status,
    at: row.at
  };
  if (row.error) r.error = row.error;
  if (row.variant) r.variant = row.variant;
  if (row.ask_id) r.askId = row.ask_id;
  return r;
}

// arc-object/src/core/runners.ts
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync as DatabaseSync4 } from "node:sqlite";
function needBacking(type, ctx) {
  if (!ctx.backing) throw new Error(`a ${type} key needs a backing`);
  return ctx.backing;
}
var markdown = (source, arc2, _args, ctx) => {
  assertId(arc2);
  const root = needBacking("markdown", ctx).location;
  const file = join(root, source.trim().replaceAll("{arc}", arc2));
  const rel = relative(root, file);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error("a markdown key reads under its backing only");
  return existsSync(file) ? readFileSync(file, "utf-8") : "";
};
var sqlite = (source, arcs2, args, ctx) => {
  const backing = needBacking("sqlite", ctx);
  if (!backing.scope || !Object.keys(backing.scope).length) throw new Error("a sqlite backing needs a scope: which column holds the arc's id in each table");
  if (!existsSync(backing.location)) return [];
  const db = new DatabaseSync4(":memory:");
  try {
    db.prepare("attach database ? as src").run(`file:${encodeURI(backing.location).replaceAll("?", "%3f").replaceAll("#", "%23")}?mode=ro`);
    for (const [table, column] of Object.entries(backing.scope)) {
      const owner = `"${ident(column)}"`, asked = "(select value from json_each(?1))";
      db.prepare(`create table "${ident(table)}" as select * from src."${ident(table)}" where ${owner} in ${asked} and cast(${owner} as text) collate binary in ${asked}`).run(JSON.stringify([arcs2].flat()));
    }
    db.exec("detach database src");
    const stmt = db.prepare(source);
    stmt.setReadBigInts(false);
    return stmt.all(bind(source, arcs2, args)).map(readRow);
  } finally {
    db.close();
  }
};
function readRow(row) {
  return Object.fromEntries(Object.entries(row).map(([column, value]) => {
    const name = /^(.+) \[json\]$/.exec(column)?.[1];
    return name === void 0 ? [column, value] : [name, typeof value === "string" ? JSON.parse(value) : value];
  }));
}
function ident(name) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`not a table or column name: ${JSON.stringify(name)}`);
  return name;
}
function bind(source, arcs2, args) {
  const sql = source.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]|--[^\n]*|\/\*[^]*?(?:\*\/|$)/g, " ");
  const params2 = {};
  for (const [, name] of sql.matchAll(/(?<!:):([A-Za-z_]\w*)/g)) {
    if (name === "arc" && typeof arcs2 !== "string") throw new Error("`:arc` is one id and this ask is of several arcs: use the scope column");
    const value = name === "arc" ? arcs2 : args[name];
    if (value === void 0) throw new Error(`sqlite key needs arg \`${name}\``);
    params2[`:${name}`] = typeof value === "object" && value !== null ? JSON.stringify(value) : typeof value === "boolean" ? Number(value) : value;
  }
  return params2;
}
async function runCommand(failed, { command, argv, input, cwd, env, timeoutMs, signal, serve }) {
  const { status, stdout, stderr } = await new Promise((done, fail) => {
    const child = spawn(command, argv, {
      cwd,
      env,
      stdio: [input === void 0 ? "ignore" : "pipe", "pipe", "pipe", ...serve ? ["pipe", "pipe"] : []],
      signal,
      timeout: timeoutMs,
      killSignal: "SIGTERM"
    });
    let out = "";
    let err = "";
    child.stdin?.on("error", () => {
    }).end(input);
    child.stdout.setEncoding("utf-8").on("data", (d) => out += d);
    child.stderr.setEncoding("utf-8").on("data", (d) => err += d);
    if (serve) {
      const replies = child.stdio[4].on("error", () => {
      });
      createInterface({ input: child.stdio[3] }).on("line", (line) => void serve(line).then((reply) => replies.write(`${reply}
`)));
    }
    child.on("error", fail);
    child.on("close", (status2) => done({ status: status2, stdout: out, stderr: err }));
  });
  if (status !== 0) {
    const lines = stderr.trim().split("\n");
    throw new Error(`${failed}: ${lines[lines.length - 1] || (status === null ? `stopped before it finished (limit ${timeoutMs / 1e3}s)` : `exit ${status}`)}`);
  }
  return stdout;
}
function limiter(size) {
  let free = size;
  const waiting = [];
  const take = async () => {
    if (free > 0) free--;
    else await new Promise((go) => waiting.push(go));
  };
  const give = () => {
    const next = waiting.shift();
    if (next) next();
    else free++;
  };
  return {
    async run(fn) {
      await take();
      try {
        return await fn();
      } finally {
        give();
      }
    },
    /** For a holder of a place that waits on others: they may use it meanwhile. Without this, keys that ask keys could fill every place and wait forever. */
    async lend(fn) {
      give();
      try {
        return await fn();
      } finally {
        await take();
      }
    }
  };
}
var pythons = limiter(availableParallelism());
var BOOTSTRAP = `
import inspect, json, os, sys, threading
req = json.load(sys.stdin)
# Only the answer goes to stdout. What the key prints, or a command it runs, goes to stderr.
out = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)
sys.stdout = sys.stderr
turn = threading.Lock()
asks, answers = os.fdopen(3, "w", encoding="utf-8"), os.fdopen(4, encoding="utf-8")
def ask(arc, key, args=None):
    with turn:
        asks.write(json.dumps({"arc": arc, "key": key, "args": args or {}}, allow_nan=False) + "\\n")
        asks.flush()
        answer = json.loads(answers.readline())
    if "error" in answer:
        raise RuntimeError(answer["error"])
    return answer["value"]
ns = {"__name__": "representation_key", "ask": ask}
exec(compile(req["source"], "<representation key>", "exec"), ns)
fns = [v for v in ns.values() if inspect.isfunction(v) and v.__module__ == "representation_key"]
if not fns:
    raise SystemExit("code key defines no function")
fn = fns[-1]
params = inspect.signature(fn).parameters
offered = dict(req["args"]); offered["arc"] = req["arc"]
if any(p.kind is p.VAR_KEYWORD for p in params.values()):
    kwargs = offered
else:
    kwargs = {k: v for k, v in offered.items() if k in params}
out.write(json.dumps(fn(**kwargs), sort_keys=True, allow_nan=False))
out.close()
`;
var code = async (source, arc2, args, ctx) => {
  const over = new AbortController();
  const signal = ctx.signal ? AbortSignal.any([ctx.signal, over.signal]) : over.signal;
  const inner = /* @__PURE__ */ new Set();
  const answer2 = async (line) => {
    try {
      if (!ctx.ask) throw new Error("this key can't ask others here");
      const asked = JSON.parse(line);
      return JSON.stringify({ value: await ctx.ask(asked.arc, asked.key, asked.args, signal) });
    } catch (error) {
      return JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    }
  };
  const stdout = await pythons.run(async () => {
    try {
      return await runCommand("code key failed", {
        command: ctx.python,
        argv: ["-I", "-c", BOOTSTRAP],
        cwd: ctx.backing?.location,
        env: ctx.dataDir ? { ...process.env, ARC_DATA_DIR: ctx.dataDir } : process.env,
        input: JSON.stringify({ source, arc: arc2, args }),
        timeoutMs: ctx.codeTimeoutMs ?? 3e4,
        signal: ctx.signal,
        serve(line) {
          const one2 = pythons.lend(() => answer2(line));
          inner.add(one2);
          return one2.finally(() => inner.delete(one2));
        }
      });
    } finally {
      over.abort(new Error("the key that asked is over"));
      await Promise.all(inner);
    }
  });
  return JSON.parse(stdout);
};
var graph = (source, arc2, _args, ctx) => {
  const { direction, kind } = parseGraphSource(source);
  const backing = needBacking("graph", ctx);
  if (!existsSync(backing.location)) return [];
  const db = new DatabaseSync4(backing.location, { readOnly: true });
  try {
    const sql = direction === "out" ? `select "to" as id from links where "from" = ? and kind = ? order by 1` : `select "from" as id from links where "to" = ? and kind = ? order by 1`;
    return db.prepare(sql).all(arc2, kind).map((r) => r.id);
  } finally {
    db.close();
  }
};
function parseGraphSource(source) {
  const lines = source.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const m = lines.length === 1 ? /^(out|in)\s+([A-Za-z][A-Za-z0-9_]*)$/.exec(lines[0]) : null;
  if (!m) throw new Error("a graph key's source is one line: `out <kind>` or `in <kind>`");
  return { direction: m[1], kind: m[2] };
}
function arcHarness(cli = join(arcFolder(new URL("../core/src/core/runners.ts", import.meta.url)), "../cli.ts")) {
  return ({ model, prompt }, arc2, { root, dataDir, keysDir, python, agentTimeoutMs, receipt }) => {
    if (model) throw new Error("the arc harness runs the model in src/model.ts: drop the key's `model:` line");
    if (!root || !dataDir || !keysDir) throw new Error("the arc harness needs the world's root, dataDir and keysDir");
    const world2 = { root: resolve(root), dataDir: resolve(dataDir), keysDir: resolve(keysDir), python, agentTimeoutMs };
    return {
      command: process.execPath,
      argv: ["--disable-warning=ExperimentalWarning", cli, "once", arc2, "--prompt", "-", "--world", JSON.stringify(world2), ...receipt ? ["--during", receipt] : []],
      input: prompt
    };
  };
}
var HARNESSES = {
  arc: arcHarness(),
  pi: ({ model, prompt }) => ({
    command: "pi",
    argv: ["-p", "--no-session", "--no-extensions", "--no-skills", "--no-prompt-templates", "--no-mcp", "--tools", "read,grep,find,ls", ...model ? ["--model", model] : [], "--", prompt]
  })
};
function parseAgentSource(source) {
  const split = /^---\s*$/m.exec(source);
  if (!split) throw new Error("agent key has no `---` line between its header and its prompt");
  const header = {};
  for (const line of source.slice(0, split.index).split("\n")) {
    const m = /^\s*([A-Za-z]\w*)\s*:\s*(.*?)\s*$/.exec(line);
    if (m) header[m[1]] = m[2];
  }
  if (!header.harness) throw new Error("agent key has no `harness:` line");
  const prompt = source.slice(split.index + split[0].length).trim();
  if (!prompt) throw new Error("agent key has an empty prompt");
  return { harness: header.harness, ...header.model ? { model: header.model } : {}, prompt };
}
function fill(prompt, arc2, args) {
  return prompt.replace(/\{(arc|args)(?:\.([A-Za-z_]\w*))?\}/g, (_, root, name) => {
    if (root === "arc") return arc2;
    if (!name) return JSON.stringify(Object.fromEntries(Object.entries(args).sort(([a], [b]) => a < b ? -1 : 1)));
    const value = args[name];
    if (value === void 0) throw new Error(`agent key needs arg \`${name}\``);
    return typeof value === "string" ? value : JSON.stringify(value);
  });
}
var agent = async (source, arc2, args, ctx) => {
  assertId(arc2);
  const spec = parseAgentSource(source);
  const harness = ctx.harnesses[spec.harness];
  if (!harness) throw new Error(`agent key names an unknown harness: ${spec.harness}`);
  const cwd = needBacking("agent", ctx).location;
  const run2 = harness({ ...spec, prompt: fill(spec.prompt, arc2, args) }, arc2, ctx);
  const scratch = mkdtempSync(join(tmpdir(), "arc-agent-"));
  try {
    const stdout = await runCommand(`agent key failed (${spec.harness})`, {
      ...run2,
      cwd,
      env: { ...process.env, TMPDIR: scratch },
      timeoutMs: ctx.agentTimeoutMs,
      signal: ctx.signal
    });
    return stdout.trim();
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};
var RUNNERS = { markdown, sqlite, code, graph, agent };

// arc-object/src/core/sources.ts
import { existsSync as existsSync2, lstatSync, mkdirSync as mkdirSync4, readdirSync, readFileSync as readFileSync2, readlinkSync, realpathSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { join as join2, resolve as resolve2 } from "node:path";
var EXTENSIONS = {
  markdown: ".path",
  sqlite: ".sql",
  code: ".py",
  agent: ".agent",
  graph: ".graph"
};
function linkKeys(target, folders2) {
  const want = /* @__PURE__ */ new Map();
  for (const folder of folders2) {
    for (const name of readdirSync(folder)) {
      const path = resolve2(folder, name);
      if (!statSync(path).isDirectory()) continue;
      const other = want.get(name);
      if (other !== void 0 && realpathSync(other) !== realpathSync(path)) throw new Error(`two folders hold the key ${name}: ${other} and ${path}`);
      if (other === void 0) want.set(name, path);
    }
  }
  mkdirSync4(target, { recursive: true });
  const linked2 = (path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ? readlinkSync(path) : void 0;
  for (const name of readdirSync(target)) {
    const path = join2(target, name);
    const at = linked2(path);
    if (at !== void 0 && at !== want.get(name)) unlinkSync(path);
  }
  for (const [name, path] of want) {
    const link = join2(target, name);
    if (linked2(link) === path) continue;
    try {
      symlinkSync(path, link);
    } catch (error) {
      if (linked2(link) !== path) throw error;
    }
  }
  return target;
}
var KeySources = class {
  keys;
  variants;
  constructor(keys2, variants) {
    this.keys = keys2;
    this.variants = variants;
  }
  read(key) {
    assertId(key);
    for (const root of [this.keys, this.variants]) {
      const folder = join2(root, key);
      if (!existsSync2(folder)) continue;
      const name = readdirSync(folder).find((file) => file.startsWith("source."));
      if (name) return readFileSync2(join2(folder, name), "utf-8");
    }
  }
  write(key, type, source) {
    assertId(key);
    const folder = join2(this.variants, key);
    mkdirSync4(folder, { recursive: true });
    writeFileSync(join2(folder, `source${EXTENSIONS[type]}`), source);
  }
};

// arc-object/src/core/world.ts
var REPO_ROOT = resolve3(dirname4(fileURLToPath(new URL("../core/src/core/world.ts", import.meta.url).href)), "../..");
function resolveLocation(world2, location) {
  if (location === "~" || location.startsWith("~/")) return join3(homedir(), location.slice(1));
  return isAbsolute2(location) ? location : join3(world2.root, location);
}
function resolveBacking(world2, backing) {
  return { ...backing, location: resolveLocation(world2, backing.location) };
}
function declare(world2, decls) {
  const { home } = world2;
  home.transaction(() => {
    for (const [id2, decl] of Object.entries(decls.backings ?? {})) {
      home.ensure(id2);
      home.declareBacking(id2, decl);
    }
    const keys2 = Object.entries(decls.keys ?? {});
    for (const [id2] of keys2) home.ensure(id2);
    for (const [id2, decl] of keys2) home.declareKey(id2, decl);
    for (const [id2] of keys2) {
      const have = home.get(id2).keys;
      const add = [SOURCE, MARKDOWN].filter((k) => !have.includes(k));
      if (add.length) home.setKeys(id2, [...add, ...have]);
    }
  });
}
function openWorld(options = {}) {
  const root = options.root ?? REPO_ROOT;
  const dataDir = resolve3(options.dataDir ?? process.env.ARC_DATA_DIR ?? join3(root, "data"));
  const folders2 = [options.keysDir ?? process.env.ARC_KEYS_DIR ?? join3(REPO_ROOT, "keys")].flat();
  const keysDir = folders2.length === 1 ? resolve3(folders2[0]) : linkKeys(join3(dataDir, "keys"), folders2);
  const home = new Home(join3(dataDir, "home.sqlite3"));
  const world2 = {
    home,
    dataDir,
    keysDir,
    links: new Links(join3(dataDir, "links.sqlite3"), home),
    receipts: new Receipts(join3(dataDir, "receipts.sqlite3")),
    sources: new KeySources(keysDir, join3(dataDir, "variants")),
    root,
    python: options.python ?? process.env.ARC_PYTHON ?? "python3",
    harnesses: options.harnesses ?? HARNESSES,
    agentTimeoutMs: options.agentTimeoutMs ?? 6e5,
    codeTimeoutMs: options.codeTimeoutMs
  };
  declare(world2, {
    backings: {
      keys: { location: keysDir },
      links: { location: join3(dataDir, "links.sqlite3") },
      receipts: { location: join3(dataDir, "receipts.sqlite3"), scope: { receipts: "id" } }
    },
    keys: {
      [MARKDOWN]: { type: "markdown", backing: "keys" },
      receipt: { type: "sqlite", backing: "receipts" },
      about: { type: "graph", backing: "links" },
      variantOf: { type: "graph", backing: "links" },
      during: { type: "graph", backing: "links" },
      asked: { type: "graph", backing: "links" }
    }
  });
  home.transaction(() => {
    home.ensure(HOME_ARC);
    const have = home.get(HOME_ARC).keys;
    if (!have.includes(FIND)) home.setKeys(HOME_ARC, [FIND, ...have]);
  });
  return world2;
}
function closeWorld(world2) {
  world2.home.close();
  world2.links.close();
  world2.receipts.close();
}

// arc-object/src/core/sync.ts
function lastSync(world2) {
  const row = world2.receipts.db.prepare("select report from last_sync where id = 1").get();
  return row ? JSON.parse(row.report) : null;
}

// arc-object/src/core/find.ts
function meaning(world2, key) {
  if (!world2.home.get(key)?.keys.includes(MARKDOWN)) return "";
  const decl = world2.home.key(MARKDOWN);
  const source = world2.sources.read(MARKDOWN);
  if (!decl?.backing || source === void 0) return "";
  const backing = world2.home.backing(decl.backing);
  if (!backing) return "";
  const ctx = { backing: resolveBacking(world2, backing), python: world2.python, harnesses: world2.harnesses, agentTimeoutMs: world2.agentTimeoutMs };
  return String(RUNNERS.markdown(source, key, {}, ctx) ?? "");
}
function legendLine(world2, key) {
  if (Object.hasOwn(BUILTIN_LINES, key)) return BUILTIN_LINES[key];
  return meaning(world2, key).split("\n").map((l) => l.trim()).find(Boolean) ?? "";
}
var STOP = /* @__PURE__ */ new Set(["the", "and", "for", "with", "that", "this", "what", "which", "how", "are", "was", "its", "from", "has", "have", "one", "per", "any", "all", "into", "about", "does", "did", "arc", "arcs", "key", "keys"]);
function words(text) {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
}
function stem(w) {
  return w.replace(/(ing|ed|es|s)$/, "");
}
function find(world2, args) {
  const limit = args.limit === void 0 ? 20 : args.limit;
  const offset = args.offset === void 0 ? 0 : args.offset;
  if (typeof limit !== "number" || typeof offset !== "number" || !Number.isSafeInteger(limit + offset) || !Number.isInteger(limit) || limit < 0 || offset < 0) throw new Error("limit and offset must be nonnegative integers");
  const key = typeof args.key === "string" ? args.key : void 0;
  const query = typeof args.query === "string" ? args.query : void 0;
  const about = typeof args.about === "string" ? args.about : void 0;
  if (args.view !== void 0) {
    switch (args.view) {
      case "overview":
        return overview(world2);
      case "sync":
        return lastSync(world2);
      case "ids":
        return world2.home.list({ key, query, limit, offset });
      case "arc": {
        if (typeof args.id !== "string") throw new Error("arc view needs an id");
        const arc2 = arcView(world2, args.id);
        if (!arc2) throw new Error(`unknown arc: ${args.id}`);
        return arc2;
      }
      default:
        throw new Error("unknown find view");
    }
  }
  if (about !== void 0) {
    return world2.receipts.about(about, limit, offset);
  }
  if (key !== void 0) return world2.home.list({ key, query, limit, offset });
  if (query === void 0) throw new Error("find takes `key`, `query` or `about`");
  const out = [];
  if (query.length) {
    for (const id2 of world2.home.list({ query, limit: offset + limit + 1 })) if (id2 !== HOME_ARC) out.push({ id: id2, match: "id" });
  }
  const wanted = [...new Set(words(query).map(stem))];
  if (wanted.length) {
    const scored = world2.home.keys().map((k) => {
      const text = meaning(world2, k);
      if (!text) return void 0;
      const have = new Set(words(`${k} ${text}`).map(stem));
      const score = wanted.filter((w) => have.has(w)).length;
      return score ? { k, score, text } : void 0;
    }).filter((x) => x !== void 0).sort((a, b) => b.score - a.score || (a.k < b.k ? -1 : 1));
    for (const { k, text } of scored) {
      if (out.length >= offset + limit) break;
      if (out.some((o) => o.id === k)) continue;
      out.push({ id: k, match: "meaning", line: text.split("\n").map((l) => l.trim()).find(Boolean) ?? "" });
    }
  }
  return out.slice(offset, offset + limit);
}
var BUILTIN_LINES = {
  [SOURCE]: "The code of this key, as text.",
  [FIND]: `Find by {query}, {key}, {about: arc} for receipts or {view: "ids"} (limit 20, offset 0). Receipts come newest first by {about}; arc lists put UUIDv7 ids newest first, then other ids in text order. Inspect {view: "overview"}, {view: "arc", id} (on a receipt: the asks it rests on), or {view: "sync"}.`
};
function kindOf(world2, id2) {
  if (id2 === HOME_ARC) return "home";
  const arc2 = world2.home.get(id2);
  if (!arc2) return "unknown";
  if (world2.home.key(id2)) return world2.links.out(id2, "variantOf").length ? "variant" : "key";
  if (world2.home.backing(id2)) return "backing";
  if (arc2.keys.includes("receipt")) return "receipt";
  if (arc2.keys.includes("asked")) return "conversation";
  if (arc2.keys.includes("note")) return "note";
  return arc2.keys.length ? "arc" : "bare arc";
}
function keyInfo(world2, key) {
  const decl = world2.home.key(key);
  const backing = decl?.backing && world2.home.backing(decl.backing);
  const builtin = Object.hasOwn(BUILTIN_LINES, key);
  return {
    key,
    type: builtin ? "builtin" : decl?.type ?? "unknown",
    backing: decl?.backing ?? null,
    line: legendLine(world2, key),
    unavailable: !builtin && world2.sources.read(key) === void 0 ? "missing source" : backing && !existsSync3(resolveLocation(world2, backing.location)) ? "missing backing" : null
  };
}
function overview(world2) {
  const keys2 = [];
  const variants = [];
  for (const id2 of world2.home.keys()) {
    const [of] = world2.links.out(id2, "variantOf");
    if (of) variants.push({ id: id2, of });
    else keys2.push(keyInfo(world2, id2));
  }
  const backings = world2.home.db.prepare("select arc from backings order by arc").all().map((row) => row.arc).map((id2) => {
    const b = world2.home.backing(id2);
    return { id: id2, location: b.location, resolved: resolveLocation(world2, b.location), scope: b.scope ?? null, keys: keys2.filter((k) => k.backing === id2).map((k) => k.key) };
  });
  const receipts = world2.receipts.db.prepare("select id, arc, key, type, status, variant, ms, at from receipts order by seq desc limit 40").all().map((r) => ({ ...r, arc: readArc(r.arc) }));
  const conversations = world2.home.list({ key: "asked" }).filter((id2) => !isReceiptId(id2));
  const count = (key) => world2.home.db.prepare("select count(*) as n from listings where key = ?").get(key).n;
  return {
    counts: {
      arcs: world2.home.count(),
      notes: count("note"),
      conversations: conversations.length,
      receipts: count("receipt"),
      keys: keys2.length,
      variants: variants.length,
      backings: backings.length
    },
    keys: keys2.map((k) => ({ ...k, listedBy: count(k.key) })),
    variants,
    backings,
    conversations: conversations.map((id2) => ({ id: id2, asks: world2.links.in(id2, "during").length })),
    receipts
  };
}
function restsOn(world2, id2) {
  const within = world2.links.in(id2, "during");
  if (!within.length || !isReceiptId(id2)) return null;
  const sessions = within.filter((w) => !isReceiptId(w));
  const receipts = [...within.filter(isReceiptId), ...sessions.flatMap((s) => world2.links.in(s, "during"))].flatMap((r) => world2.receipts.get(r) ?? []).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1).map(({ id: id3, arc: arc2, key, status }) => ({ id: id3, arc: arc2, key, status }));
  const kept = world2.receipts.keptValue(id2);
  const answer2 = kept === null ? null : JSON.parse(kept);
  if (answer2 === null || !sessions.length) return { sessions, receipts, cited: null, citedNotMade: null, madeNotCited: null };
  const cited = receiptIdsIn(typeof answer2 === "string" ? answer2 : JSON.stringify(answer2));
  const made = new Set(receipts.map((r) => r.id));
  return {
    sessions,
    receipts,
    cited,
    citedNotMade: cited.filter((c) => !made.has(c)),
    madeNotCited: receipts.map((r) => r.id).filter((m) => !cited.includes(m))
  };
}
function arcView(world2, id2) {
  const arc2 = world2.home.get(id2);
  if (!arc2) return void 0;
  const decl = world2.home.key(id2);
  const backing = world2.home.backing(id2);
  return {
    id: id2,
    kind: kindOf(world2, id2),
    keys: arc2.keys.map((k) => keyInfo(world2, k)),
    asKey: decl ? { ...decl, listedBy: world2.home.list({ key: id2, limit: 12 }), listedCount: world2.home.db.prepare("select count(*) as n from listings where key = ?").get(id2).n } : null,
    asBacking: backing ? { ...backing, resolved: resolveLocation(world2, backing.location) } : null,
    links: world2.links.around(id2),
    receipt: arc2.keys.includes("receipt") ? world2.receipts.get(id2) ?? null : null,
    restsOn: restsOn(world2, id2),
    asksAbout: world2.receipts.countAbout(id2)
  };
}

// arc-object/src/core/ask.ts
var DEEPEST = 8;
function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries2 = Object.entries(value).filter(([, v]) => v !== void 0);
  entries2.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return `{${entries2.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}
function fingerprint(text) {
  return `sha256:${createHash2("sha256").update(text).digest("hex")}`;
}
function render(value) {
  return typeof value === "string" ? value : canonical(value);
}
function isEmpty(value) {
  return value === null || value === "" || Array.isArray(value) && value.length === 0;
}
var BUILTIN = fingerprint("builtin");
function variantId(key, source) {
  return `${key}.v${fingerprint(source).slice(7, 19)}`;
}
function run(world2, receipt, args, options, around2) {
  const { arc: arc2, key } = receipt;
  const several = typeof arc2 !== "string";
  const arcs2 = [arc2].flat();
  if (!arcs2.length) throw new Error("an ask needs at least one arc");
  const refuse = (status, refused) => {
    receipt.status = status;
    if (several) receipt.error = `${status}: ${refused.join(", ")}`;
    return null;
  };
  const unknown2 = arcs2.filter((id2) => !world2.home.has(id2));
  if (unknown2.length) return refuse("unknown-arc", unknown2);
  const unlisted = arcs2.filter((id2) => !world2.home.get(id2).keys.includes(key));
  if (unlisted.length) return refuse("unlisted", unlisted);
  if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("args must be a JSON object");
  if (several && world2.home.key(key)?.type !== "sqlite") throw new Error(`only a sqlite key takes several arcs at once: ask each one for ${key}`);
  if (key === SOURCE || key === FIND) {
    receipt.type = "builtin";
    receipt.source = BUILTIN;
    if (options.source !== void 0) throw new Error(`\`${key}\` is built in and has no variants`);
    if (key === SOURCE) return world2.sources.read(arc2) ?? "";
    return arc2 === HOME_ARC ? find(world2, args) : [];
  }
  const decl = world2.home.key(key);
  if (!decl) throw new Error(`listed key is not declared: ${key}`);
  const { type } = decl;
  const asks = canonical([arc2, key, args]);
  if (around2.some((a) => a.asks === asks)) throw new Error(`keys ask each other in a circle: ${arc2} ${key}`);
  if (around2.length >= DEEPEST) throw new Error(`keys ask each other more than ${DEEPEST} deep: ${arc2} ${key}`);
  if (around2.length && type === "agent") throw new Error(`a code key can't ask an agent key: ${key}`);
  receipt.type = type;
  const own = world2.sources.read(key);
  let source = own;
  if (options.source !== void 0 && options.source !== own) {
    if (world2.variants === false) throw new Error("variants disabled in this home");
    source = options.source;
    receipt.variant = mintVariant(world2, key, type, decl.backing, source);
  }
  if (source === void 0) return null;
  receipt.source = fingerprint(source);
  const backing = decl.backing === void 0 ? void 0 : world2.home.backing(decl.backing);
  const { root, dataDir, keysDir, python, harnesses, agentTimeoutMs, codeTimeoutMs } = world2;
  const ctx = {
    root,
    dataDir,
    keysDir,
    python,
    harnesses,
    agentTimeoutMs,
    codeTimeoutMs,
    signal: options.signal,
    receipt: receipt.id,
    backing: backing && resolveBacking(world2, backing),
    ask: inside(world2, receipt, options.askId, [...around2, { id: receipt.id, asks }])
  };
  return type === "sqlite" ? RUNNERS.sqlite(source, arc2, args, ctx) : RUNNERS[type](source, arc2, args, ctx);
}
function inside(world2, outer, askId, around2) {
  let n = 0;
  return async (arc2, key, args, signal) => {
    if (typeof arc2 !== "string" || typeof key !== "string") throw new Error("ask takes an arc id and a key");
    world2.home.ensure(outer.id);
    const { status, value, receipt } = await askIn(world2, arc2, key, args, { signal, during: outer.id, askId: askId && `${askId}/${n++}` }, around2);
    if (status !== "ok" && status !== "empty") throw new Error(`${arc2} ${key}: ${receipt.error ?? status}`);
    return value;
  };
}
function mintVariant(world2, key, type, backing, source) {
  const id2 = variantId(key, source);
  world2.home.transaction(() => {
    if (world2.home.ensure(id2)) {
      world2.sources.write(id2, type, source);
      world2.home.declareKey(id2, { type, ...backing ? { backing } : {} });
      world2.home.setKeys(id2, [SOURCE, "variantOf"]);
    }
  });
  world2.links.link(id2, "variantOf", key);
  return id2;
}
function finish(world2, pending, value, error, during) {
  const { receipt, kept } = pending;
  if (error !== void 0) {
    value = null;
    receipt.status = "error";
    receipt.error = error instanceof Error ? error.message : String(error);
  } else if (receipt.status === "ok") {
    const text = render(value);
    receipt.output = fingerprint(text);
    receipt.bytes = Buffer.byteLength(text);
    kept.value = JSON.stringify(value ?? null);
    receipt.status = isEmpty(value) ? "empty" : "ok";
  }
  receipt.ms = Math.round((performance.now() - pending.started) * 1e3) / 1e3;
  receipt.at = (/* @__PURE__ */ new Date()).toISOString();
  if (world2.receipts.append(receipt, kept)) {
    place(world2, receipt, during);
    return { status: receipt.status, value, receipt };
  }
  const first2 = world2.receipts.get(receipt.id);
  const answer2 = answered(world2, first2) ?? (first2.output === receipt.output ? { status: first2.status, value, receipt: first2 } : void 0);
  if (answer2) {
    place(world2, first2, during);
    return answer2;
  }
  const { askId: _, ...own } = receipt;
  return finish(world2, { ...pending, receipt: { ...own, id: receiptId(), output: null, bytes: 0 }, kept: { ...kept, value: null } }, null, new Error(`${receipt.id} holds another answer to this ask, and its value wasn't kept`), during);
}
function answered(world2, receipt) {
  const value = world2.receipts.keptValue(receipt.id);
  if (value === null && receipt.output !== null) return void 0;
  return { status: receipt.status, value: value === null ? null : JSON.parse(value), receipt };
}
function isOf(first2, ask3, source) {
  if (first2.key !== ask3.key || first2.input !== ask3.input) return false;
  if (source === void 0) return first2.variant === void 0;
  return first2.source === null || first2.source === BUILTIN || first2.source === fingerprint(source);
}
function place(world2, receipt, during) {
  const linkDuring = during !== void 0 && world2.home.has(during);
  world2.home.transaction(() => {
    world2.home.ensure(receipt.id);
    world2.home.addKeys(receipt.id, linkDuring ? ["receipt", "about", "during"] : ["receipt", "about"]);
  });
  if (world2.links.in(receipt.id, "during").some(isReceiptId)) world2.home.addKeys(receipt.id, ["asked"]);
  for (const arc2 of [receipt.arc].flat()) if (world2.home.has(arc2)) world2.links.link(receipt.id, "about", arc2);
  if (linkDuring) world2.links.link(receipt.id, "during", during);
}
function emptyReceipt(arc2, key, args, options) {
  return {
    id: receiptId(options.askId),
    arc: arc2,
    key,
    type: null,
    source: null,
    input: fingerprint(canonical({ arc: arc2, args })),
    output: null,
    ms: 0,
    bytes: 0,
    status: "ok",
    at: "",
    ...options.askId ? { askId: options.askId } : {}
  };
}
function subjects(arc2) {
  if (typeof arc2 === "string") return arc2;
  const ids = [...new Set(arc2)];
  return ids.length === 1 ? ids[0] : ids;
}
async function ask(world2, arc2, key, args = {}, options = {}) {
  return askIn(world2, arc2, key, args, options, []);
}
async function askIn(world2, arc2, key, args, options, around2) {
  const started = performance.now();
  let receipt = emptyReceipt(subjects(arc2), key, args, options);
  const first2 = options.askId ? world2.receipts.get(receipt.id) : void 0;
  if (first2 && isOf(first2, receipt, options.source)) {
    const answer2 = answered(world2, first2);
    if (answer2) {
      place(world2, first2, options.during);
      return answer2;
    }
  } else if (first2) {
    options = { ...options, askId: void 0 };
    receipt = emptyReceipt(subjects(arc2), key, args, options);
  }
  const pending = { started, receipt, kept: { args: canonical(args), value: null } };
  let value;
  try {
    value = await run(world2, pending.receipt, args, options, around2);
  } catch (error) {
    return finish(world2, pending, null, error, options.during);
  }
  return finish(world2, pending, value, void 0, options.during);
}
var askAsync = ask;

// plugin/arc/world.ts
import {
  existsSync as existsSync4,
  lstatSync as lstatSync2,
  mkdirSync as mkdirSync5,
  readdirSync as readdirSync2,
  readFileSync as readFileSync3,
  readlinkSync as readlinkSync2,
  symlinkSync as symlinkSync2,
  unlinkSync as unlinkSync2
} from "node:fs";
import { tmpdir as tmpdir2 } from "node:os";
import { dirname as dirname6, extname, join as join5, resolve as resolve4 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// plugin/arc/scripts.ts
import { basename, dirname as dirname5, join as join4 } from "node:path";
import { DatabaseSync as DatabaseSync6 } from "node:sqlite";
var library = (dataDir) => basename(dirname5(dataDir)) === "rooms" ? dirname5(dirname5(dataDir)) : dataDir;
var scriptFolder = (dataDir) => join4(library(dataDir), "scripts");

// plugin/arc/world.ts
var ROOT = resolve4(dirname6(fileURLToPath2(new URL("../arc/world.ts", import.meta.url).href)), "..");
var place2 = () => process.env.ARC_WORLD ? resolve4(process.env.ARC_WORLD) : ROOT;
function gather(target, want) {
  mkdirSync5(target, { recursive: true });
  for (const name of readdirSync2(target)) {
    const path = join5(target, name);
    if (lstatSync2(path).isSymbolicLink() && readlinkSync2(path) !== want.get(name)) unlinkSync2(path);
  }
  for (const [name, path] of want) if (!existsSync4(join5(target, name))) symlinkSync2(path, join5(target, name));
  return target;
}
var folders = () => /* @__PURE__ */ new Set([join5(place2(), "keys"), join5(ROOT, "keys"), join5(REPO_ROOT, "keys")]);
function linkKeys2(dataDir) {
  const want = /* @__PURE__ */ new Map();
  for (const from of [...folders(), scriptFolder(dataDir)])
    for (const name of existsSync4(from) ? readdirSync2(from) : [])
      if (!want.has(name)) want.set(name, join5(from, name));
  return gather(join5(dataDir, "keys"), want);
}
function open(dataDir = process.env.ARC_DATA_DIR ?? join5(place2(), place2() === ROOT ? "../data" : "data")) {
  process.env.ARC_NODE = process.execPath;
  const built = join5(ROOT, "kit/tool.mjs");
  process.env.ARC_KIT_TOOL = existsSync4(built) ? built : join5(ROOT, "kit/tool.ts");
  process.env.NODE_COMPILE_CACHE ??= join5(tmpdir2(), "arc-roam-compiled");
  return openWorld({ root: place2(), dataDir, keysDir: linkKeys2(dataDir), codeTimeoutMs: 12e4 });
}

// node_modules/@earendil-works/pi-schema/dist/builders.js
function str(options = {}) {
  return { type: "string", ...options };
}
function num(options = {}) {
  return { type: "number", ...options };
}
function int(options = {}) {
  return { type: "integer", ...options };
}
function bool(options = {}) {
  return { type: "boolean", ...options };
}
function unknown(options = {}) {
  return { ...options };
}
function union(schemas, options = {}) {
  return { anyOf: schemas, ...options };
}
function nullable(schema, options = {}) {
  return { anyOf: [schema, { type: "null" }], ...options };
}
function arr(items, options = {}) {
  return { type: "array", items, ...options };
}
function map(value, options = {}) {
  return { type: "object", additionalProperties: value, ...options };
}
function unsafe(schema = {}) {
  return schema;
}
var Optional = class {
  schema;
  constructor(schema) {
    this.schema = schema;
  }
};
function opt(schema) {
  return new Optional(schema);
}
function obj(properties, options = {}) {
  const { open: open2, ...annotations } = options;
  const props = {};
  const required = [];
  for (const [name, property] of Object.entries(properties)) {
    if (property instanceof Optional)
      props[name] = property.schema;
    else {
      props[name] = property;
      required.push(name);
    }
  }
  return {
    type: "object",
    properties: props,
    ...required.length > 0 ? { required } : {},
    ...open2 === true ? {} : { additionalProperties: false },
    ...annotations
  };
}

// plugin/components/spec.ts
var component = () => (said3) => said3;
var one = (words2, more = {}) => unsafe({ enum: words2, ...more });
var format = {
  kind: opt(
    one(["text", "number", "date", "time", "tag"], {
      description: "How a value reads. A measure is number. date is 2026-10-14, time is 2026-10-14T16:50; 16:50 alone is text"
    })
  ),
  unit: opt(str({ description: "Said once, beside the label" })),
  digits: opt(int({ minimum: 0, description: "Decimals. 0 if left out" })),
  signed: opt(bool({ description: "A plus sign on what is above zero" }))
};
var reddened = {
  ...format,
  red: opt(bool({ description: "false: below zero is not red, as where a fall is good. Red if left out" }))
};
var help = opt(
  str({ minLength: 1, description: "What the name means, or how it is worked out: a tooltip on it" })
);
var id = str({ minLength: 1, description: "A column of the answer" });
var label = str({ minLength: 1, description: "What a reader sees" });
var measure = obj({ id, label, ...format });
var linked = {
  page: str({ minLength: 1 }),
  sets: map(str(), { description: 'What that page takes: { "ward": "<column of the row>" }' })
};
var axis = obj({
  id,
  label,
  scale: opt(one(["number", "date", "category"], { description: "number if left out. For bars, x is a category" })),
  zero: opt(bool({ description: "Starts at zero. Bars always do" })),
  ...format
});
var pair = (description) => unsafe({
  type: "array",
  items: { type: "string", minLength: 1 },
  minItems: 2,
  maxItems: 2,
  description
});
var states = arr(
  obj({
    id: str({ minLength: 1, description: "The word in the answer" }),
    label: opt(str({ minLength: 1, description: "What a reader sees. The word itself if left out" })),
    look: one(["plain", "hollow", "bad", "none"], {
      description: "plain is filled, hollow is outlined, bad is red, none is grey or dashed: nothing there"
    })
  }),
  { minItems: 1, description: "Your own words for the states, in order, and how each is drawn" }
);
var rows = arr(map(unknown()), { description: "One object per row, all with the same columns" });
var has = (row, name) => row[name] !== null && row[name] !== void 0;
var below = (rows2, column) => rows2.find((row) => Number(row[column]) < 0);
var byState = ({ states: known = [] }) => ({
  column: "state",
  states: known
});
var loop = (links2, ids) => ids.find((id2) => {
  const found = new Set(links2.filter((link) => link.from === id2).map((link) => link.to));
  for (const at of found) for (const link of links2) if (link.from === at) found.add(link.to);
  return found.has(id2);
});
var starts = (levers) => levers.length === 0 ? [] : [Object.fromEntries(levers.map((lever) => [lever.id, lever.start ?? null]))];
function unknownOf(what2, rows2, set, presets = []) {
  const ids = rows2.map((row) => String(row.id));
  const lost2 = set.find((name) => !ids.includes(name));
  if (lost2 !== void 0) return `sets: there is no ${what2} "${lost2}". There are ${ids.join(", ")}`;
  const odd = presets.flatMap((preset) => Object.keys(preset.values)).find((name) => !ids.includes(name));
  return odd === void 0 ? void 0 : `options.presets: there is no ${what2} "${odd}"`;
}
var MOMENT = { date: /^\d{4}-\d\d-\d\d/, time: /^\d{4}-\d\d-\d\dT\d\d:\d\d/ };
var isMoment = (as, said3) => MOMENT[as].test(String(said3)) && !Number.isNaN(Date.parse(String(said3)));
var dated = ({ today }) => ({
  columns: today ? [today] : [],
  moments: [{ id: "date", kind: "date" }, ...today ? [{ id: today, kind: "date" }] : []]
});

// plugin/components/activity/spec.ts
var spec_default = component()({
  data: arr(obj({ date: str({ description: "2026-10-14" }), value: num({ minimum: 0 }) }, { open: true }), {
    description: "One object per day. Zero is a day with nothing. A day left out is not known, and stays blank"
  }),
  options: obj({ value: obj(format) }),
  still: () => "activity",
  named: () => ({ columns: [], moments: [{ id: "date", kind: "date" }] }),
  once: () => ({ what: "day", of: (row) => String(row.date).slice(0, 10) })
});

// plugin/components/bridge/spec.ts
var spec_default2 = component()({
  data: arr(
    obj(
      {
        id: str(),
        label: str({ minLength: 1 }),
        value: num(),
        total: opt(bool({ description: "Stands on the axis. The rest are changes" }))
      },
      { open: true }
    ),
    { description: "In order: a total, the changes, the total they come to" }
  ),
  options: obj({ value: obj(format) }),
  room: () => "short",
  still: () => "bridge",
  untrue(rows2) {
    let level = 0;
    for (const [i, row] of rows2.entries()) {
      const value = Number(row.value);
      const sum = level + value;
      if (row.total && i > 0 && Math.abs(value - level) > 1e-6 * Math.max(1, Math.abs(value)))
        return `"${row.label}" is ${value}, but what comes before it adds up to ${Number(level.toFixed(6))}`;
      level = row.total ? value : sum;
      if (level < 0)
        return `it goes below zero at "${row.label}", which can\u2019t be drawn. Use a bar chart of the changes`;
    }
    return void 0;
  }
});

// plugin/components/builder/spec.ts
var spec_default3 = component()({
  data: obj({ desks: arr(obj({ id: str(), name: str(), revision: int(), at: str() })), designs: map(str()) }),
  options: obj({}),
  whole: true,
  still: () => "builder"
});

// plugin/components/calendar/spec.ts
var spec_default4 = component()({
  data: arr(
    obj(
      {
        id: str(),
        date: str({ description: "2026-10-14" }),
        kind: str({ description: "A word or two. A reader can leave a kind out" }),
        title: str()
      },
      { open: true }
    ),
    { description: "One object per event" }
  ),
  options: obj({
    today: opt(
      str({
        minLength: 1,
        description: "A column with the day the data is from, the same in every row. Marks it, and opens on its month"
      })
    )
  }),
  room: () => "listed",
  named: dated
});

// plugin/components/cells/spec.ts
var spec_default5 = component()({
  data: arr(
    obj(
      {
        id: str(),
        group: str({ description: "The line it stands in" }),
        kind: str({ description: "What it is. Those of one kind stand together" }),
        state: str(),
        label: str(),
        head: opt(bool({ description: "The row for the whole line. Its note is said at the end of it" })),
        note: opt(str())
      },
      { open: true }
    ),
    { description: "One object per member, and one with head for each line" }
  ),
  options: obj({ states }),
  room: () => "listed",
  named: () => ({ columns: ["group"] }),
  worded: byState
});

// plugin/components/changes/spec.ts
var spec_default6 = component()({
  data: arr(
    obj(
      {
        id: str(),
        kind: str({ description: "What sort of change, in a word of your own" }),
        title: str({ minLength: 1 }),
        field: opt(str({ description: "What about it is different" })),
        before: opt(unknown({ description: "null when there was nothing" })),
        after: opt(unknown({ description: "null when nothing is left" })),
        group: opt(str({ description: "The heading it stands under" })),
        note: opt(str()),
        unit: format.unit,
        digits: format.digits,
        signed: format.signed
      },
      { open: true }
    ),
    { description: "One object per change, in order" }
  ),
  options: obj({}),
  room: () => "listed"
});

// plugin/components/chart/spec.ts
var spec_default7 = component()({
  data: rows,
  options: obj({
    mark: one(["line", "bar", "scatter"]),
    x: axis,
    y: axis,
    series: opt(
      str({ description: "The column that splits rows into lines, or a bar into up to three side by side" })
    ),
    highlight: opt(
      arr(str(), {
        maxItems: 2,
        description: "The series in colour. For bars without series: the bars in colour. The rest are grey"
      })
    ),
    size: opt(axis),
    names: opt(str({ description: "The column that names a dot, written beside it. For a few dots" })),
    across: opt(bool({ description: "Bars lie across, named on the left. x is still the category" })),
    sort: opt(one(["up", "down"])),
    references: opt(
      arr(
        obj({
          axis: one(["x", "y"], { description: "The axis as named in these options, however the bars lie" }),
          at: unsafe({
            type: ["number", "string"],
            description: "A number, or a date such as 2026-10-14 on an axis of dates"
          }),
          label: str()
        })
      )
    ),
    also: opt(arr(axis, { description: "Columns the tooltip also says" })),
    window: opt(
      arr(obj({ label, steps: int({ minimum: 1, description: "Dates back from the last" }) }), {
        description: "For a long line over dates: the whole of it small beneath, to drag on. These are lengths to jump to"
      })
    )
  }),
  tabled: true,
  room: ({ across, window }) => across ? void 0 : window ? "tall" : "short",
  still: ({ mark }) => mark === "line" ? "line chart" : void 0,
  named({ x, y, size, series, names, also = [] }) {
    const axes = [x, y, ...size ? [size] : []];
    return {
      moments: [...axes, ...also],
      columns: [...[...axes, ...also].map((a) => a.id), ...series ? [series] : [], ...names ? [names] : []],
      numbers: axes.filter((a) => (a.scale ?? "number") === "number").map((a) => a.id)
    };
  },
  needs: ({ x, y }) => [x.id, y.id],
  once({ mark, x, series }) {
    if (mark === "scatter") return void 0;
    return {
      what: mark === "bar" ? "bar" : "point",
      of: (row) => [row[x.id], ...series ? [row[series]] : []].join(", "),
      ...mark === "line" && { hint: "Name the column that splits lines as series" }
    };
  },
  misset({ options: { mark, x, y, across, references = [], window } }) {
    if (window && (mark !== "line" || x.scale !== "date")) return "options.window: is for lines over dates";
    if (mark === "bar" && x.scale !== "category") return 'options.x: bars need scale "category" here, across or not';
    if (mark !== "scatter" && (y.scale ?? "number") !== "number") return "options.y: must be the measure, a number";
    if (across && mark !== "bar") return "options.across: is for bars";
    for (const { axis: on, at, label: label2 } of references) {
      const { scale = "number" } = on === "x" ? x : y;
      if (scale === "category") return `options.references: "${label2}" can\u2019t stand on an axis of names`;
      if (scale === "date" ? typeof at !== "string" || !isMoment("date", at) : typeof at !== "number")
        return `options.references: "${label2}" needs ${scale === "date" ? "a date, such as 2026-10-14" : "a number"}`;
    }
    return void 0;
  },
  untrue(rows2, { mark, series }) {
    if (mark !== "bar" || !series) return void 0;
    const many = new Set(rows2.map((row) => String(row[series]))).size;
    return many > 3 ? `${many} bars side by side for each name, and three can be told apart. Use a heatmap` : void 0;
  }
});

// plugin/components/chat/spec.ts
var spec_default8 = component()({
  data: arr(
    obj(
      {
        id: str(),
        kind: one(["once", "lasting"]),
        state: str(),
        text: str(),
        by: str(),
        at: str()
      },
      { open: true }
    ),
    { description: "Runs as `work workRuns` answers them. The first one is shown" }
  ),
  options: obj({}),
  room: () => "held",
  still: () => "chat",
  tells: true
});

// plugin/components/claims/spec.ts
var spec_default9 = component()({
  data: arr(obj({ id: str(), title: str({ minLength: 1 }), state: str(), note: opt(str()) }, { open: true }), {
    description: "One object per statement, in order"
  }),
  options: obj({ states }),
  room: () => "listed",
  worded: byState
});

// plugin/components/compare/spec.ts
var spec_default10 = component()({
  data: arr(obj({ id: str(), label: str({ minLength: 1 }), note: opt(str()) }, { open: true }), {
    description: "One object per option, with a column for each criterion"
  }),
  options: obj({
    criteria: arr(
      obj({
        id,
        label,
        better: opt(one(["low", "high"], { description: "Which end is best. Without it, it is only shown" })),
        ...format
      }),
      { minItems: 1 }
    )
  }),
  named: ({ criteria }) => ({
    columns: criteria.map((c) => c.id),
    moments: criteria,
    numbers: criteria.filter((c) => c.better || c.kind === "number").map((c) => c.id)
  })
});

// plugin/components/diff/spec.ts
var spec_default11 = component()({
  data: obj({ before: str(), after: str() }, { description: "Two whole texts. They are compared line by line" }),
  options: obj({ names: pair("What the two are called") }),
  room: () => "listed",
  whole: true,
  still: () => "diff"
});

// plugin/components/distribution/spec.ts
var spec_default12 = component()({
  data: rows,
  options: obj({
    value: measure,
    each: opt(str({ description: "What one row is, in one word, such as plant" })),
    cut: opt(
      num({ minimum: 0.01, maximum: 0.99, description: "The share under the line at first. 0.5 if left out" })
    ),
    cuts: opt(arr(num({ minimum: 0.01, maximum: 0.99 }), { description: "Shares to jump to" }))
  }),
  room: () => "short",
  still: () => "distribution",
  named: ({ value }) => ({ columns: [value.id], numbers: [value.id] })
});

// plugin/components/figures/spec.ts
var spec_default13 = component()({
  data: arr(
    obj(
      {
        id: str(),
        label: str({ minLength: 1 }),
        value: opt(unknown({ description: "A number or a few words. null when it is not known" })),
        note: opt(str({ description: "A few words beside it, such as what it was before" })),
        help,
        trail: opt(
          arr(unsafe({ type: ["number", "null"] }), {
            description: "What it was, the oldest first and this one last: a small line under it"
          })
        ),
        flag: opt(bool({ description: "Out of line: it is orange" })),
        ...reddened
      },
      { open: true }
    ),
    { description: "One object per number. Its unit and digits are here, as each has its own" }
  ),
  options: obj({
    boxes: opt(
      one(["plain", "steps"], {
        description: "Each in a box of its own, all as wide. steps has an arrow from one to the next. Give it bare and wide"
      })
    )
  })
});

// plugin/components/filters/spec.ts
var spec_default14 = component()({
  data: rows,
  options: obj({
    filters: arr(obj({ id, label }), {
      minItems: 1,
      description: "The columns to choose by. The choices are what is in them. Each has to be in `sets`"
    })
  }),
  turned: "narrows",
  named: ({ filters }) => ({ columns: filters.map((filter) => filter.id) }),
  misset({ options: { filters }, set }) {
    const idle = filters.find((filter) => !set.includes(filter.id));
    if (idle) return `sets: nothing is set by the filter ${idle.id}`;
    const other = set.find((column) => !filters.some((filter) => filter.id === column));
    return other && `sets: there is no filter ${other}`;
  }
});

// plugin/ui/layers.ts
function layers(ids, links2) {
  const depth = /* @__PURE__ */ new Map();
  const visit = (id2, on) => {
    const known = depth.get(id2);
    if (known !== void 0) return known;
    const before = links2.filter((l) => l.to === id2 && !on.has(l.from) && l.from !== id2);
    const at = Math.max(-1, ...before.map((l) => visit(l.from, /* @__PURE__ */ new Set([...on, id2])))) + 1;
    if (on.size === 0 || before.length === links2.filter((l) => l.to === id2).length) depth.set(id2, at);
    return at;
  };
  for (const id2 of ids) depth.set(id2, visit(id2, /* @__PURE__ */ new Set()));
  return depth;
}

// plugin/components/flow/spec.ts
var stops = (bands) => [
  ...new Set(bands.flatMap((band) => [band.from, band.to]))
];
var spec_default15 = component()({
  data: arr(
    obj(
      { from: str({ minLength: 1 }), to: str({ minLength: 1 }), value: num({ exclusiveMinimum: 0 }) },
      { open: true }
    ),
    { description: "One object per band. What is named in `to` can be a `from` further on" }
  ),
  options: obj({
    value: obj(format),
    stages: opt(arr(str(), { description: "A heading for each column, from left to right" }))
  }),
  room: () => "tall",
  // A press is on one end of a band.
  pressed: (bands) => stops(bands).map((name) => ({ id: name, name })),
  once: () => ({ what: "band", of: (row) => `${row.from} to ${row.to}` }),
  misset({ set }) {
    const other = set.find((column) => column !== "name");
    return other && `sets: a press is on one end of a band, so it can set "name", not ${other}`;
  },
  untrue(_, { stages }, { value }) {
    const bands = value;
    const names = stops(bands);
    const round = loop(bands, names);
    if (round) return `"${round}" flows back into itself, which can\u2019t be drawn`;
    const columns = Math.max(...layers(names, bands).values()) + 1;
    return stages && stages.length !== columns ? `options.stages: ${stages.length} headings for ${columns} columns` : void 0;
  }
});

// plugin/components/formula/spec.ts
var number2 = opt(
  unsafe({ type: ["number", "null"], description: "null where it is not known: a dash is drawn" })
);
var shown = { unit: opt(str()), digits: opt(int({ minimum: 0 })) };
var spec_default16 = component()({
  data: unsafe(
    obj({
      result: obj({ label: str({ minLength: 1 }), value: number2, ...shown }),
      of: opt(str({ description: "What it is worked out for, such as the name of one bed" })),
      terms: arr(
        obj({
          id: str(),
          symbol: str({ description: "How the part is written. Empty for a bracket that stands alone" }),
          op: str({ description: "What stands before it: =, +, \xD7, = (" }),
          value: number2,
          ...shown,
          means: opt(str({ description: "One line on what the part is" }))
        }),
        { minItems: 1, description: "In the order they are written. The first has the = in its op" }
      ),
      test: opt(str({ description: "How it did when it was tested, in one line. Say so where it never was" })),
      assumes: opt(arr(str(), { description: "One line for each thing it takes for granted" }))
    })
  ),
  options: obj({}),
  whole: true,
  still: () => "formula"
});

// plugin/components/grid/spec.ts
var spec_default17 = component()({
  data: rows,
  options: obj({
    columns: arr(
      obj({
        id,
        label,
        total: opt(bool({ description: "Added up per group and in all. Only for measures that share a unit" })),
        hidden: opt(bool()),
        help,
        opens: opt(obj(linked, { description: "Each name in this column is a link to the page of that thing" })),
        flag: opt(
          str({ description: "A column that is true where this value is out of line. It is orange there" })
        ),
        ...reddened
      }),
      { minItems: 1, description: "In order. The first names the row" }
    ),
    marks: opt(
      obj(
        {
          column: str({ minLength: 1, description: "The column that says which kind a row is" }),
          kinds: arr(obj({ id: str(), label }), { minItems: 1, maxItems: 4 })
        },
        {
          description: "A square before each name, with a key: green, blue, purple and grey, in the order of kinds. Such as real, worked out and invented"
        }
      )
    ),
    groups: opt(arr(str(), { description: "Columns a reader may group by, one inside another. Needs toolbar" })),
    view: opt(
      obj({
        groupBy: opt(arr(str(), { description: "The levels it starts with, outermost first" })),
        sort: opt(obj({ column: str(), desc: opt(bool()) })),
        hidden: opt(arr(str())),
        order: opt(arr(str())),
        widths: opt(map(num()))
      })
    ),
    toolbar: opt(bool({ description: "Search, grouping and the choice of columns" }))
  }),
  room: () => "listed",
  // A table shows a row that has nothing in it too.
  needs: () => [],
  named: ({ columns, marks, view, groups = [] }) => ({
    columns: [
      ...columns.flatMap((c) => [c.id, ...c.flag ? [c.flag] : [], ...Object.values(c.opens?.sets ?? {})]),
      ...marks ? [marks.column] : [],
      ...groups,
      ...view?.groupBy ?? [],
      ...view?.sort ? [view.sort.column] : []
    ],
    moments: columns,
    numbers: columns.filter((c) => c.kind === "number" || c.total).map((c) => c.id),
    hidden: [...columns.filter((c) => c.hidden).map((c) => c.id), ...view?.hidden ?? []],
    title: columns[0].id
  }),
  links: ({ columns }) => columns.flatMap(({ id: id2, opens }) => opens ? [{ column: id2, opens, where: `options.columns.${id2}.opens` }] : [])
});

// plugin/components/heatmap/spec.ts
var spec_default18 = component()({
  data: rows,
  options: obj({
    row: id,
    column: id,
    value: measure,
    order: opt(obj({ rows: opt(arr(str())), columns: opt(arr(str())) })),
    diverging: opt(bool({ description: "Two colours, either side of zero" }))
  }),
  room: () => "listed",
  named: ({ row, column, value }) => ({ columns: [row, column, value.id], numbers: [value.id] }),
  once: ({ row, column }) => ({ what: "cell", of: (one2) => `${one2[row]}, ${one2[column]}` })
});

// plugin/components/lanes/spec.ts
var spec_default19 = component()({
  data: arr(
    obj(
      {
        id: str(),
        lane: str({ minLength: 1, description: "The line it stands on" }),
        title: str(),
        start: str({ description: "2026-10-14T16:50. All in one time zone: they are drawn as written" }),
        end: str(),
        state: opt(str())
      },
      { open: true }
    ),
    { description: "One object per piece of time" }
  ),
  options: obj({ states: opt(states) }),
  named: () => ({ columns: [], moments: ["start", "end"].map((at) => ({ id: at, kind: "time" })) }),
  worded: byState,
  untrue(rows2) {
    const wrong = rows2.find((row) => String(row.end) < String(row.start));
    return wrong && `"${wrong.title}" ends before it starts`;
  }
});

// plugin/components/levers/spec.ts
var spec_default20 = component()({
  data: arr(
    obj(
      {
        id: str({ minLength: 1 }),
        label: str({ minLength: 1 }),
        min: num(),
        max: num(),
        step: opt(num({ exclusiveMinimum: 0, description: "1 if left out" })),
        start: num({ description: "Where it stands when nobody has touched it" }),
        ...format
      },
      { open: true }
    ),
    { description: "One object per lever" }
  ),
  options: obj({
    presets: opt(
      arr(obj({ label, values: map(num(), { description: "By the id of a lever" }) }), {
        description: "Settings to jump to"
      })
    )
  }),
  turned: "worked",
  pressed: starts,
  untrue(rows2, { presets }, { set }) {
    const wrong = rows2.find((row) => {
      const { min, max, start } = row;
      return min >= max || start < min || start > max;
    });
    return wrong ? `"${wrong.label}": min, start and max are not in that order` : unknownOf("lever", rows2, set, presets);
  }
});

// plugin/components/limits/spec.ts
var spec_default21 = component()({
  data: arr(
    obj(
      {
        id: str(),
        label: str({ minLength: 1 }),
        value: num(),
        limit: num({ exclusiveMinimum: 0 }),
        before: opt(
          unsafe({
            type: ["number", "null"],
            description: "What the value was. Marked on the bar when it differs. null when it is not known"
          })
        ),
        near: opt(num({ minimum: 0, maximum: 1, description: "Its own share, in place of the one for all" }))
      },
      { open: true }
    ),
    { description: "One object per limit" }
  ),
  options: obj({
    value: obj(format),
    near: opt(num({ minimum: 0, maximum: 1, description: "The share from which it is close. 0.9 if left out" }))
  }),
  room: () => "listed"
});

// plugin/components/members/spec.ts
var spec_default22 = component()({
  data: rows,
  options: obj({
    name: str({ minLength: 1, description: "The column that names a member" }),
    group: str({ minLength: 1, description: "The column that puts members on one line" }),
    size: measure,
    filled: opt(
      obj({ id, label, ...format }, { description: "A second measure: the part of each member that is filled" })
    ),
    rest: opt(str({ minLength: 1, description: "What the part that is not filled is called" })),
    limit: opt(
      str({
        minLength: 1,
        description: "The column with the group's limit: the same in each of its rows, or null"
      })
    ),
    mark: opt(
      obj({ id, label }, { description: "A column with a few words on what is odd about a member, or null" })
    ),
    opens: opt(obj(linked, { description: "Each group's name is a link to the page of that group" }))
  }),
  room: () => "listed",
  named({ name, group, size, filled: filled2, limit, mark }) {
    const measures = [size.id, ...filled2 ? [filled2.id] : []];
    const more = [...limit ? [limit] : [], ...mark ? [mark.id] : []];
    return { columns: [name, group, ...measures, ...more], numbers: measures };
  },
  links: ({ group, opens }) => opens ? [{ column: group, opens, where: "options.opens" }] : [],
  untrue(rows2, { group, size, filled: filled2, limit }) {
    const odd = below(rows2, size.id);
    if (odd) return `${size.id}: ${odd[size.id]} is below zero, and can\u2019t be a length. Use a bar chart`;
    const past = filled2 && rows2.find((row) => Number(row[filled2.id]) > Number(row[size.id]));
    if (past)
      return `${filled2.id}: ${past[filled2.id]} is more than the ${past[size.id]} of ${size.id} it is a part of`;
    const word = limit && rows2.find((row) => typeof (row[limit] ?? 0) !== "number");
    if (word) return `${limit}: "${word[limit]}" is no number`;
    const limits = /* @__PURE__ */ new Map();
    const two = limit && rows2.find(
      (row) => limits.has(row[group]) ? limits.get(row[group]) !== row[limit] : void limits.set(row[group], row[limit])
    );
    return two ? `${limit}: ${two[group]} has more than one. Say the same in each of its rows` : void 0;
  }
});

// plugin/components/multiples/spec.ts
var spec_default23 = component()({
  data: rows,
  options: obj({
    series: str({ minLength: 1, description: "The column that makes a small chart of its own" }),
    value: measure
  }),
  room: () => "listed",
  named: ({ series, value }) => ({ columns: [series, value.id], numbers: [value.id] }),
  misset({ options: { series }, set }) {
    const other = set.find((column) => column !== series);
    return other && `sets: a press is on a whole small chart, so it can set ${series}, not ${other}`;
  }
});

// plugin/components/network/spec.ts
var spec_default24 = component()({
  data: obj({
    nodes: arr(obj({ id: str(), label: str(), kind: str(), changed: opt(bool()) }, { open: true })),
    links: arr(obj({ from: str(), to: str(), weight: opt(num()) }, { open: true }), {
      description: "`to` rests on `from`. Both are ids of nodes"
    })
  }),
  options: obj({}),
  whole: true,
  pressed: ({ nodes }) => nodes,
  untrue(rows2, _, { value }) {
    const ids = new Set(rows2.map((row) => row.id));
    const loose = value.links.flatMap((link) => [link.from, link.to]).filter((end) => !ids.has(end));
    return loose.length > 0 ? `links name nodes that aren\u2019t there: ${[...new Set(loose)].slice(0, 5).join(", ")}` : void 0;
  }
});

// plugin/components/outcomes/spec.ts
var spec_default25 = component()({
  data: rows,
  options: obj({
    row: id,
    column: id,
    result: str({ minLength: 1, description: "The column that holds one of the states" }),
    states
  }),
  room: () => "listed",
  named: ({ row, column, result }) => ({ columns: [row, column, result] }),
  worded: ({ result, states: known }) => ({ column: result, states: known })
});

// plugin/components/part/spec.ts
var spec_default26 = component()({
  data: unsafe({
    type: "object",
    required: ["title"],
    properties: { title: { type: "string" }, tiles: { type: "array" }, tabs: { type: "array" } },
    anyOf: [{ required: ["tiles"] }, { required: ["tabs"] }],
    description: "A page. Its tiles share this page's selections unless inspect is on."
  }),
  options: obj({
    inspect: opt(
      bool({ description: "Try a page independently, including tabs, with temporary changes to tile options" })
    )
  }),
  whole: true,
  stays: true,
  still: () => "part"
});

// plugin/components/press/spec.ts
var spec_default27 = component()({
  data: unsafe({
    type: ["object", "null"],
    description: "Asked when pressed, not before. `said` in the answer is told to the reader; the rest is for `sets`"
  }),
  options: obj({
    label: str({ minLength: 1, description: "What the button says it does: Add to the page" }),
    after: opt(str({ minLength: 1, description: "With opensPage: the link shown once it is done" })),
    risky: opt(bool({ description: "Takes something away: the reader is asked first whether they mean it" })),
    warns: opt(str({ minLength: 1, description: "With risky: what will be gone, said before it is done" }))
  }),
  whole: true,
  waits: true,
  writes: true,
  misset: ({ asks }) => asks ? void 0 : "ask: say what is asked when it is pressed"
});

// plugin/components/query/spec.ts
var spec_default28 = component()({
  data: rows,
  options: obj({
    queries: opt(
      arr(obj({ label, source: str({ minLength: 1 }) }), { description: "Queries to start from, by name" })
    )
  }),
  room: () => "listed",
  still: () => "query",
  misset: ({ asks }) => asks ? void 0 : "ask: a query runs on an arc and a key of type sqlite"
});

// plugin/components/queue/spec.ts
var spec_default29 = component()({
  data: arr(
    obj(
      {
        id: str(),
        kind: str({ description: "A word or two for what sort of thing it is" }),
        title: str({ description: "What is wrong or wanted, in one line" }),
        note: opt(str()),
        from: opt(str()),
        urgent: opt(bool())
      },
      { open: true }
    )
  ),
  options: obj({
    answers: opt(
      arr(obj({ id: str(), label: str(), key: str({ minLength: 1, maxLength: 1, description: "Not j, k or u" }) }))
    ),
    keeps: opt(
      bool({
        description: "Saves each answer as a reply about the row\u2019s id, and leaves out what has one. Not kept if left out"
      })
    )
  }),
  room: () => "listed"
});

// plugin/components/ranges/spec.ts
var spec_default30 = component()({
  data: arr(
    obj(
      {
        id: str(),
        label: str({ minLength: 1 }),
        low: num(),
        high: num(),
        value: opt(num({ description: "A dot within it, such as the middle" }))
      },
      { open: true }
    ),
    { description: "One object per name" }
  ),
  options: obj({
    value: obj({ label, ...format }),
    bars: opt(bool({ description: "Bars out from zero either way, in place of a line with a dot" }))
  }),
  untrue(rows2) {
    const wrong = rows2.find((row) => {
      const { low, high, value } = row;
      return low > high || value !== void 0 && (value < low || value > high);
    });
    return wrong && `"${wrong.label}": low, value and high are not in that order`;
  }
});

// plugin/components/reader/spec.ts
var spec_default31 = component()({
  data: obj({
    documents: arr(
      obj({
        id: str(),
        title: str({ minLength: 1 }),
        note: opt(str()),
        lines: arr(str(), { description: "A line or a paragraph each" })
      })
    ),
    marks: opt(
      arr(
        obj({
          doc: str({ description: "The id of a document" }),
          from: int({ minimum: 1, description: "A line. The first is 1" }),
          to: int({ minimum: 1 })
        }),
        { description: "The passages to mark. It opens on the first" }
      )
    )
  }),
  options: obj({}),
  room: () => "listed",
  whole: true,
  pressed: ({ documents }) => documents,
  still: () => "reader",
  untrue(_, __, { value }) {
    const { documents, marks = [] } = value;
    const lost2 = marks.find(({ doc, from, to }) => {
      const lines = documents.find((d) => d.id === doc)?.lines.length ?? 0;
      return from > to || to > lines;
    });
    return lost2 && `marks: "${lost2.doc}" has no lines ${lost2.from} to ${lost2.to}`;
  }
});

// plugin/components/record/spec.ts
var spec_default32 = component()({
  data: arr(
    obj(
      {
        id: str(),
        section: str({ minLength: 1, description: "The heading it stands under" }),
        label: str({ minLength: 1 }),
        value: opt(unknown({ description: "null when it is not known" })),
        help,
        ...reddened
      },
      { open: true }
    ),
    { description: "One object per fact, in order. Its unit and digits are here, as each has its own" }
  ),
  options: obj({}),
  still: () => "record"
});

// plugin/components/reply/spec.ts
var spec_default33 = component()({
  data: arr(obj({ id: str(), about: str(), by: str(), who: str(), at: str() }, { open: true }), {
    description: "Replies as `work workReplies` answers them"
  }),
  options: obj({ hint: opt(str({ description: "Said in the empty box" })) }),
  writes: true,
  about: true,
  still: () => "reply",
  misset: ({ about }) => about === void 0 ? "about: a reply is about something. Say what" : void 0
});

// plugin/components/scripts/spec.ts
var script = obj({
  id: str(),
  name: str(),
  meaning: str(),
  revision: int(),
  args: map(unknown()),
  by: str(),
  at: str(),
  /** The version that runs. */
  on: nullable(int()),
  state: one(["waiting", "on", "off", "declined"]),
  decidedBy: nullable(str()),
  decidedAt: nullable(str())
});
var spec_default34 = component()({
  data: arr(script),
  options: obj({ back: opt(bool({ description: "A way back to the desks" })) }),
  whole: true,
  writes: true,
  /** What was pressed, and what came of it, would be gone. */
  stays: true,
  still: () => "scripts"
});

// plugin/components/scrubber/spec.ts
var spec_default35 = component()({
  data: arr(obj({ id: str(), label: str({ minLength: 1 }) }, { open: true }), {
    description: "One object per stop, in order. Before them all stands \u201CAll\u201D, which sets nothing"
  }),
  options: obj({}),
  turned: "narrows"
});

// plugin/components/send/spec.ts
var spec_default36 = component()({
  data: unsafe({
    type: ["object", "null"],
    properties: {
      title: { type: "string" },
      text: { type: "string" },
      kind: { enum: ["once", "lasting"] }
    },
    description: "What stands in the box to begin with, such as the request that was pressed. null for an empty one"
  }),
  options: obj({
    kinds: opt(
      arr(one(["once", "lasting"]), {
        minItems: 1,
        description: "once answers and ends, lasting is a conversation. Both if left out, and the sender picks"
      })
    ),
    arc: opt(str({ minLength: 1, description: "What a one-off run asks. The kit\u2019s own agent if left out" })),
    key: opt(str({ minLength: 1 })),
    hint: opt(str({ description: "Said in the empty box" }))
  }),
  whole: true,
  writes: true,
  about: true,
  misset({ options: { arc: arc2, key }, set, leads }) {
    const other = set.find((column) => !["id", "session"].includes(column));
    if (other) return `sets: what was sent has an id and a session, not ${other}`;
    if (leads) return `${leads}: a box to write in is not pressed. Let the list of runs open it`;
    return arc2 === void 0 === (key === void 0) ? void 0 : "options: arc and key go together";
  }
});

// plugin/components/settings/spec.ts
function wrongStart({ kind, start = null, min, max, options = [], from, to, common }) {
  if (common && kind !== "number") return "common is for a number";
  if (common?.some((one2) => one2 < (min ?? one2) || one2 > (max ?? one2))) return "common has a value outside min and max";
  switch (kind) {
    case "number":
      if (min === void 0 || max === void 0 || min >= max) return "a number needs a min below a max";
      return start !== null && !(typeof start === "number" && start >= min && start <= max) ? "start is no number between min and max" : void 0;
    case "choice":
      return options.some((option) => option.id === start) ? void 0 : "start is not the id of one of its options";
    case "text":
      return start === null || typeof start === "string" ? void 0 : "start is no text";
    case "switch":
      return typeof start === "boolean" ? void 0 : "start is not true or false";
    default:
      return [start, from, to].some((day) => day !== null && day !== void 0 && !isMoment("date", day)) ? "a date is written 2026-10-14" : void 0;
  }
}
var spec_default37 = component()({
  data: arr(
    obj({
      id: str({ minLength: 1 }),
      label: str({ minLength: 1 }),
      kind: one(["number", "choice", "date", "switch", "text"]),
      start: opt(
        unknown({
          description: "What holds when nobody has touched it. Left out or null, for a number or a date: the key decides, and `hint` says how"
        })
      ),
      hint: opt(str({ minLength: 1, description: "What an empty number or date means: own, newest" })),
      help,
      min: opt(num({ description: "A number needs min and max" })),
      max: opt(num()),
      step: opt(num({ exclusiveMinimum: 0, description: "1 if left out" })),
      scale: opt(
        num({ description: "What a reader sees is this many times the value: 100 for a share in percent" })
      ),
      unit: opt(str()),
      digits: opt(int({ minimum: 0, description: "Decimals of what a reader sees" })),
      from: opt(str({ description: "The first date that can be chosen" })),
      to: opt(str({ description: "The last one" })),
      options: opt(
        arr(obj({ id: str(), label: str({ minLength: 1 }) }), {
          minItems: 1,
          description: "What a choice offers"
        })
      ),
      category: opt(
        str({
          minLength: 1,
          description: "The settings it belongs with, by a name people know. An entry in the panel"
        })
      ),
      common: opt(arr(num(), { maxItems: 6, description: "Values people often take, for a number" }))
    }),
    { description: "One object per setting" }
  ),
  options: obj({
    presets: opt(
      arr(obj({ label, values: map(unknown(), { description: "By the id of a setting" }) }), {
        description: "Named sets of values. What one leaves out goes back to its start"
      })
    ),
    effect: opt(
      obj(
        {
          label,
          arc: str({ minLength: 1 }),
          key: str({ minLength: 1 }),
          args: opt(map(unknown(), { description: `As in a tile's ask: "$lead" is what the page holds` })),
          unit: opt(str()),
          digits: opt(int({ minimum: 0 }))
        },
        {
          description: 'A figure that each setting is tried on, drawn as a small line under it. The key is also given `try`, { "<setting>": [values] }, and answers { "<setting>": [the figure at each] }'
        }
      )
    )
  }),
  turned: "worked",
  beside: true,
  pressed: starts,
  untrue(rows2, { presets }, { set }) {
    for (const row of rows2) {
      const wrong = wrongStart(row);
      if (wrong) return `"${row.id}": ${wrong}`;
    }
    return unknownOf("setting", rows2, set, presets);
  }
});

// plugin/components/slope/spec.ts
var spec_default38 = component()({
  data: arr(obj({ id: str(), label: str({ minLength: 1 }), from: num(), to: num() }, { open: true }), {
    description: "One object per name, with its number at both ends"
  }),
  options: obj({ ends: pair("What the two ends are called"), value: obj(format) }),
  room: () => "short",
  still: () => "slope",
  untrue: (rows2) => rows2.length > 15 ? `${rows2.length} lines, and fifteen can be named. Use a grid` : void 0
});

// plugin/components/stack/spec.ts
var spec_default39 = component()({
  data: rows,
  options: obj({
    at: str({ minLength: 1, description: "The column that names a bar" }),
    part: str({ minLength: 1, description: "The column that names a part of it. Four parts at most" }),
    value: measure,
    across: opt(str({ description: "What the bars are, in a word, such as Year" })),
    references: opt(arr(obj({ at: num(), label: str() })))
  }),
  room: () => "short",
  named: ({ at, part, value }) => ({ columns: [at, part, value.id], numbers: [value.id] }),
  once: ({ at, part }) => ({ what: "part", of: (row) => `${row[at]}, ${row[part]}` }),
  misset({ options: { at }, set }) {
    const other = set.find((column) => column !== at);
    return other && `sets: a press is on a whole bar, so it can set ${at}, not ${other}`;
  },
  untrue(rows2, { part, value }) {
    const odd = below(rows2, value.id);
    if (odd) return `${value.id}: ${odd[value.id]} is below zero, and can\u2019t be a part of a whole. Use a bar chart`;
    const parts2 = new Set(rows2.map((row) => String(row[part]))).size;
    return parts2 > 4 ? `${parts2} parts, and four can be told apart. Put the small ones together` : void 0;
  }
});

// plugin/components/stages/spec.ts
var spec_default40 = component()({
  data: arr(
    obj(
      {
        id: str(),
        stage: str({ description: "One of the stages in the options" }),
        title: str({ minLength: 1 }),
        note: opt(str()),
        value: opt(num()),
        from: opt(str({ description: "Small print: whose it is, or since when" })),
        blocked: opt(str({ description: "Why it can\u2019t go on, in red" })),
        ...format
      },
      { open: true }
    ),
    { description: "One object per card" }
  ),
  options: obj({
    movable: opt(bool({ description: "Allow temporary card moves on screen. No changes are saved." })),
    stages: arr(str({ minLength: 1 }), { minItems: 1, description: "All of them, in order" })
  }),
  room: () => "listed",
  untrue(rows2, { stages }) {
    const lost2 = rows2.find((row) => !stages.includes(String(row.stage)));
    return lost2 && `"${lost2.title}" is in the stage "${lost2.stage}", which is not in options.stages`;
  }
});

// plugin/components/steps/spec.ts
var spec_default41 = component()({
  data: arr(
    obj(
      {
        id: str(),
        label: str({ minLength: 1 }),
        state: str(),
        note: opt(str()),
        from: opt(str({ description: "Small print: who, or when" }))
      },
      { open: true }
    ),
    { description: "One object per step, in order" }
  ),
  options: obj({ states }),
  still: () => "steps",
  worded: byState
});

// plugin/ui/table-rows.ts
function wrongRows(table, query, value) {
  const said3 = value;
  const what2 = `rows of ${table.id}`;
  if (typeof said3 !== "object" || said3 === null || typeof said3.total !== "number")
    return `${what2}: the answer to "rows" needs a total, and ${query.group ? "groups" : "rows"}`;
  if (query.group !== void 0)
    return Array.isArray(said3.groups) && typeof said3.of === "number" && said3.groups.every((g) => typeof g?.rows === "number") ? void 0 : `${what2}, grouped: needs groups, each with a value and its rows, and in "of" how many there are`;
  if (!Array.isArray(said3.rows)) return `${what2}: needs rows`;
  if (said3.rows.length > query.limit) return `${what2}: ${said3.rows.length} were sent, and ${query.limit} asked for`;
  const [row] = said3.rows;
  const lost2 = row && table.columns.find((c) => !c.restricted && !(c.id in row));
  return lost2 ? `${what2}: there is no column ${lost2.id}. They have ${Object.keys(row).join(", ")}` : void 0;
}
function relations(tables, table) {
  const own = (table.links ?? []).map((link) => ({ table: link.table, column: link.to, from: link.column }));
  const back = tables.flatMap(
    (other) => (other.links ?? []).filter((link) => link.table === table.id && other.id !== table.id).map((link) => ({ table: other.id, column: link.column, from: link.to }))
  );
  const seen = /* @__PURE__ */ new Set();
  return [...own, ...back].filter((one2) => {
    const key = `${one2.table} ${one2.column} ${one2.from}`;
    return tables.some((other) => other.id === one2.table) && seen.size !== seen.add(key).size;
  });
}
var firstOf = (tables) => tables.map((table) => ({ table, ways: relations(tables, table).length })).reduce((a, b) => a && a.ways >= b.ways ? a : b, void 0)?.table;

// plugin/components/tables/spec.ts
var TRIED = 30;
var spec_default42 = component()({
  data: arr(
    obj(
      {
        id: str({ minLength: 1, description: "What the table is called where it lives. It is in the SQL" }),
        label,
        rows: int({ minimum: 0, description: "How many rows it has" }),
        columns: arr(
          obj({
            id,
            label,
            help,
            restricted: opt(bool({ description: "Only some may read it. Leave its values out of the answer" })),
            ...format
          }),
          { minItems: 1, description: "In order: as many as fit are shown, so the ones that matter come first" }
        ),
        group: opt(str({ minLength: 1, description: "The heading it stands under" })),
        mark: opt(str({ minLength: 1, description: "The id of one of options.marks" })),
        help,
        sort: opt(obj({ column: str(), desc: opt(bool()) }, { description: "How it starts: the newest first" })),
        links: opt(
          arr(obj({ column: str(), table: str(), to: str() }), {
            description: "What is in `column` is found in the column `to` of `table`"
          })
        ),
        data: opt(
          arr(map(unsafe(unknown())), {
            description: "All its rows, where they are few. Nothing more is asked then"
          })
        )
      },
      { open: true }
    ),
    { description: "Every table. Rows are asked for a page at a time, by the arg `rows` of the same key" }
  ),
  options: obj({
    marks: opt(
      arr(obj({ id: str(), label }), {
        minItems: 1,
        maxItems: 4,
        description: "What a table's square means: green, blue, purple and grey, in this order"
      })
    )
  }),
  room: () => "listed",
  tabled: true,
  follows(tables) {
    const asked = tables.filter((table) => !table.data);
    const first2 = firstOf(tables);
    const one2 = (table) => ({ table: table.id, where: [], offset: 0, limit: 1 });
    const by = first2?.columns.find((column) => !column.restricted);
    return [
      ...asked.slice(0, TRIED).map((table) => ({ table, query: one2(table) })),
      ...first2 && by && asked.includes(first2) ? [
        { table: first2, query: { ...one2(first2), group: by.id } },
        { table: first2, query: { ...one2(first2), sort: { column: by.id, desc: true } } },
        // A name no table has: what is wrong with it is that nothing is found, not that it fails.
        { table: first2, query: { ...one2(first2), where: [{ column: by.id, is: "\0" }] } }
      ] : []
    ].map(({ table, query }) => ({ args: { rows: query }, wrong: (value) => wrongRows(table, query, value) }));
  },
  untrue(_, { marks = [] }, { value }) {
    const tables = value;
    for (const { id: id2, columns, sort, links: links2 = [], mark, data } of tables) {
      const names = columns.map((column) => column.id);
      const twice = names.find((name, i) => names.indexOf(name) < i);
      if (twice !== void 0) return `${id2}: two columns are called ${twice}`;
      if (sort && !names.includes(sort.column)) return `${id2}: it is sorted by ${sort.column}, which it hasn\u2019t`;
      if (mark !== void 0 && !marks.some((one2) => one2.id === mark))
        return `${id2}: its mark ${mark} is not in options.marks`;
      for (const { column, table, to } of links2) {
        const other = tables.find((one2) => one2.id === table);
        if (!names.includes(column) || !other?.columns.some((one2) => one2.id === to))
          return `${id2}: a link goes from ${column} to ${table}.${to}, and one of them isn\u2019t there`;
      }
      const hidden = columns.find((column) => column.restricted && data?.some((row) => row[column.id] != null));
      if (hidden) return `${id2}: ${hidden.id} is restricted, and its values are in the answer`;
    }
    return void 0;
  }
});

// plugin/components/text/spec.ts
var spec_default43 = component()({
  data: str({ description: "Markdown" }),
  options: obj({}),
  whole: true,
  none: "",
  still: () => "text"
});

// plugin/components/timeline/spec.ts
var spec_default44 = component()({
  data: arr(
    obj(
      {
        id: str(),
        date: str({ description: "2026-10-14" }),
        kind: str({ description: "A word or two. Each kind has a line of its own" }),
        title: str(),
        note: opt(str()),
        urgent: opt(bool())
      },
      { open: true }
    ),
    { description: "One object per event, in order of date" }
  ),
  options: obj({
    today: opt(
      str({
        minLength: 1,
        description: "A column with the day the data is from, the same in every row. Marks it, and says how far off each date is"
      })
    )
  }),
  room: () => "listed",
  named: dated
});

// plugin/components/trace/spec.ts
var spec_default45 = component()({
  data: arr(
    obj(
      {
        id: str(),
        parent: opt(str({ description: "The id of the step it is inside of" })),
        title: str(),
        kind: str({ description: "What sort of step, in a word" }),
        from: num({ minimum: 0, description: "Seconds from the start" }),
        to: num({ minimum: 0 }),
        state: opt(str()),
        note: opt(str({ description: "A few words beside how long it took" })),
        input: opt(str({ description: "What went into it" })),
        output: opt(str({ description: "What came out" }))
      },
      { open: true }
    ),
    { description: "One object per step, each under the one it is inside of" }
  ),
  options: obj({ states: opt(states) }),
  room: () => "listed",
  still: () => "trace",
  worded: byState,
  untrue(rows2) {
    const wrong = rows2.find((row) => Number(row.to) < Number(row.from));
    if (wrong) return `"${wrong.title}" ends before it starts`;
    const ids = new Set(rows2.map((row) => row.id));
    const lost2 = rows2.find((row) => has(row, "parent") && !ids.has(row.parent));
    if (lost2) return `"${lost2.title}" is inside of "${lost2.parent}", which isn\u2019t there`;
    const inside2 = rows2.filter((row) => has(row, "parent"));
    const round = loop(
      inside2.map((row) => ({ from: String(row.id), to: String(row.parent) })),
      inside2.map((row) => String(row.id))
    );
    return round && `"${round}" is inside of itself`;
  }
});

// plugin/components/treemap/spec.ts
var spec_default46 = component()({
  data: rows,
  options: obj({
    name: str({ minLength: 1, description: "The column that names a box" }),
    group: str({ minLength: 1, description: "The column that puts boxes together" }),
    size: measure,
    tone: opt(
      obj(
        { id, label, ...format },
        { description: "A second measure as the shade: blue above zero, red below. All blue if left out" }
      )
    )
  }),
  room: () => "tall",
  named({ name, group, size, tone }) {
    const measures = [size.id, ...tone ? [tone.id] : []];
    return { columns: [name, group, ...measures], numbers: measures };
  },
  untrue(rows2, { size }) {
    const odd = below(rows2, size.id);
    return odd && `${size.id}: ${odd[size.id]} is below zero, and can\u2019t be an area. Use a bar chart`;
  }
});

// plugin/components/tubes/spec.ts
var nullable2 = (type, description) => opt(unsafe({ type: [type, "null"], description }));
var spec_default47 = component()({
  data: obj({
    sources: arr(obj({ id: str(), label: str({ minLength: 1 }) }, { open: true }), {
      description: "Where data comes from. The first four have a colour each, the rest are grey"
    }),
    stops: arr(
      obj(
        {
          id: str(),
          label: str({ minLength: 1 }),
          rows: nullable2("number", "How many rows of it there are"),
          trouble: nullable2(
            "string",
            "What is wrong, in a word or two: Late 2 days. null when nothing is"
          )
        },
        { open: true }
      ),
      { description: "The types of data" }
    ),
    links: arr(obj({ from: str(), to: str() }, { open: true }), {
      description: "`to` is made from `from`. `from` is a source or a stop, `to` a stop"
    }),
    arrivals: opt(
      arr(
        obj(
          {
            date: str(),
            stop: str(),
            rows: num({ minimum: 0 }),
            source: nullable2("string", "Where it came from. null for what is worked out here")
          },
          { open: true }
        ),
        { description: "How many rows came in on which day, for the strip under the map" }
      )
    )
  }),
  options: obj({}),
  whole: true,
  pressed: ({ stops: stops2 }) => stops2,
  untrue(_, __, { value }) {
    const { sources, stops: stops2, links: links2, arrivals = [] } = value;
    const [from, to] = [new Set(sources.map((s) => s.id)), new Set(stops2.map((s) => s.id))];
    const twice = [...from].find((id2) => to.has(id2));
    if (twice !== void 0) return `"${twice}" is both a source and a stop. Give each an id of its own`;
    if (from.size < sources.length) return "sources: two have the same id";
    const lost2 = links2.find((l) => !to.has(l.to) || !(from.has(l.from) || to.has(l.from)));
    if (lost2) return `links: ${lost2.from} to ${lost2.to} names something that isn\u2019t there, or goes to a source`;
    const bare = stops2.find((stop) => !links2.some((l) => l.to === stop.id));
    if (bare) return `stops: nothing leads to "${bare.id}". Say in links what it is made from`;
    const round = loop(links2, [...to]);
    if (round !== void 0) return `links: "${round}" is made from itself`;
    const odd = arrivals.find((a) => !isMoment("date", a.date) || a.date.length !== 10);
    if (odd) return `arrivals: "${odd.date}" is no day, which is written 2026-10-14`;
    const stray = arrivals.find((a) => !to.has(a.stop) || a.source != null && !from.has(a.source));
    return stray ? `arrivals: ${stray.source ?? ""} ${stray.stop} is no source and stop of the map` : void 0;
  }
});

// plugin/components/words/spec.ts
var spec_default48 = component()({
  data: rows,
  options: obj({ hint: opt(str({ description: "Said in the empty box" })) }),
  turned: "narrows",
  misset: ({ set }) => set.length === 1 ? void 0 : "sets: words are one value, so they set one name"
});

// plugin/components/index.ts
var COMPONENTS = {
  builder: spec_default3,
  scripts: spec_default34,
  cells: spec_default5,
  words: spec_default48,
  send: spec_default36,
  chat: spec_default8,
  press: spec_default27,
  part: spec_default26,
  reply: spec_default33,
  query: spec_default28,
  grid: spec_default17,
  chart: spec_default7,
  heatmap: spec_default18,
  queue: spec_default29,
  figures: spec_default13,
  record: spec_default32,
  compare: spec_default10,
  stack: spec_default39,
  limits: spec_default21,
  bridge: spec_default2,
  treemap: spec_default46,
  members: spec_default22,
  flow: spec_default15,
  formula: spec_default16,
  slope: spec_default38,
  ranges: spec_default30,
  multiples: spec_default23,
  calendar: spec_default4,
  activity: spec_default,
  lanes: spec_default19,
  trace: spec_default45,
  stages: spec_default40,
  steps: spec_default41,
  changes: spec_default6,
  diff: spec_default11,
  claims: spec_default9,
  reader: spec_default31,
  outcomes: spec_default25,
  filters: spec_default14,
  scrubber: spec_default35,
  levers: spec_default20,
  settings: spec_default37,
  text: spec_default43,
  distribution: spec_default12,
  timeline: spec_default44,
  network: spec_default24,
  tubes: spec_default47,
  tables: spec_default42
};
var NAMES = Object.keys(COMPONENTS);

// plugin/kit/specs.ts
var TileSchema = obj({
  title: str({ minLength: 1 }),
  note: opt(str({ description: "One short line: the unit, the date, or what pressing does" })),
  help,
  component: one(NAMES),
  about: opt(
    str({
      minLength: 1,
      description: 'For send and reply: the id of what it is about, or "$request" for what another tile set'
    })
  ),
  live: opt(
    bool({ description: "Asks again when a run or a reply changes. A tile that asks the arc `work` always does" })
  ),
  ask: opt(
    obj({
      arc: str({ minLength: 1 }),
      key: str({ minLength: 1 }),
      args: opt(map(unknown(), { description: 'A value "$ward" is whatever a tile set as ward; null before that' }))
    })
  ),
  data: opt(unknown({ description: "The answer itself, in place of ask. For examples only" })),
  options: opt(map(unknown(), { description: "The component's own: ask kit.<component> for shape" })),
  sets: opt(
    map(str(), {
      description: 'Pressing something sets these for the page: { "ward": "<column of the pressed row>" }. For levers and settings, the id of one'
    })
  ),
  opens: opt(
    str({
      minLength: 1,
      description: "The id of a tab. Pressing something here opens it, with what this tile sets already set"
    })
  ),
  opensPage: opt(
    str({
      minLength: 1,
      description: "The id of another page, or <arc>/<key> for a key that answers with one. Pressing something here opens it, with what this tile sets already set there"
    })
  ),
  empty: opt(
    str({
      minLength: 1,
      description: "Said in place of an answer with nothing in it: what to do, or what that means"
    })
  ),
  size: opt(
    one(["short", "tall", "high"], {
      description: "Its height, for what is drawn as one picture: 280, 380 or 540 pixels. A list is as tall as its rows"
    })
  ),
  wide: opt(bool({ description: "The whole width, not half" })),
  area: opt(str({ minLength: 1, description: "Its place in the page's layout: a name in areas" })),
  bare: opt(bool({ description: "No frame, title or note around it. The title is still read out" }))
});
var layout = opt(
  obj({
    columns: str({ minLength: 1, description: "A width for each column, as in CSS: 280px 1fr" }),
    rows: opt(str({ minLength: 1, description: "A height for each row, as in CSS. As tall as needed if left out" })),
    areas: arr(str({ minLength: 1 }), {
      minItems: 1,
      description: "One text per row, a name per column. A name repeated is one area. A dot is empty"
    }),
    gap: opt(
      num({ minimum: 0, description: "Pixels between tiles, and around them in a full page. 0 lets them touch" })
    )
  })
);
var head = {
  origin: opt(
    obj(
      { item: str({ minLength: 1 }), version: int({ minimum: 1 }), page: int({ minimum: 0 }) },
      { description: "The world library release this page came from" }
    )
  ),
  title: str({ minLength: 1, description: 'For the page of one thing, "$ward" is the name of what is open' }),
  note: opt(str({ description: "Where the data is from and how old it is. Say so if it is made up" })),
  full: opt(bool({ description: "The page is the whole window: no trail or pins around it" })),
  arrange: opt(
    bool({
      description: "Readers can hide, move and widen its tiles, in a panel at the right. A full page with settings always has it"
    })
  ),
  takes: opt(
    arr(str({ minLength: 1 }), {
      description: 'What another page may set here, by a tile that `opensPage` this one: ["ward"] for "$ward"'
    })
  ),
  layout
};
var tabNote = union(
  [str({ minLength: 1 }), obj({ arc: str({ minLength: 1 }), key: str({ minLength: 1 }), args: opt(map(unknown())) })],
  {
    description: "How much is in it, in a few words: 26 types of data. Or an ask that answers with those words. With a note on any, the tabs are wide, equal and numbered"
  }
);
var tab = {
  id: str({ minLength: 1, description: "What a tile's `opens` calls it" }),
  title: str({ minLength: 1, description: "What a reader sees: a word or two" }),
  note: opt(tabNote),
  layout
};
var PageHead = obj(head);
var TabHead = obj(tab);
var PageSchema = obj({
  ...head,
  tiles: opt(arr(TileSchema, { description: "All of the page. With tabs, what stays above them whichever is open" })),
  tabs: opt(arr(obj({ ...tab, tiles: arr(TileSchema, { minItems: 1 }) }), { minItems: 1 }))
});

// plugin/kit/fit.ts
var specOf = (tile) => COMPONENTS[tile.component];
var optionsOf = (tile) => tile.options ?? {};
var wrongWith = (schema, value, what2) => {
  const wrong = checkValue(schema, value);
  if (wrong === void 0) return [];
  const [, path = "", message] = /^(\S*): (.*)$/s.exec(wrong) ?? [];
  return [`${[what2, ...path.split("/")].filter(Boolean).join(".") || "tile"}: ${message}`];
};
var isPage = (value) => typeof value === "object" && value !== null && typeof value.title === "string" && (Array.isArray(value.tiles) || Array.isArray(value.tabs));
function partsOf(page) {
  const own = { layout: page.layout, tiles: page.tiles ?? [], from: 0 };
  let from = own.tiles.length;
  const tabs = (page.tabs ?? []).map((tab2) => {
    const tiles = Array.isArray(tab2?.tiles) ? tab2.tiles : [];
    from += tiles.length;
    return { tab: tab2, layout: tab2?.layout, tiles, from: from - tiles.length };
  });
  return [own, ...tabs];
}
var PARAM = /^\$(\w+)$/;
var params = (tile) => [...Object.values(tile.ask?.args ?? {}), tile.about].flatMap(
  (v) => typeof v === "string" ? PARAM.exec(v)?.[1] ?? [] : []
);
var filled = (tile, held) => Object.fromEntries(
  Object.entries(tile.ask?.args ?? {}).map(([name, v]) => {
    const param = typeof v === "string" ? PARAM.exec(v)?.[1] : void 0;
    return [name, param === void 0 ? v : held[param] ?? null];
  })
);
var settable = (page) => /* @__PURE__ */ new Set([
  ...Array.isArray(page.takes) ? page.takes : [],
  ...partsOf(page).flatMap(({ tiles }) => tiles.flatMap((tile) => Object.keys(tile?.sets ?? {})))
]);
function pageAt(page) {
  const [arc2 = page, key = "page"] = page.split("/");
  return { arc: arc2, key };
}
function linkProblem(tile, there) {
  if (tile.opensPage === void 0) return void 0;
  return lost("opensPage", tile.opensPage, tile.sets ?? {}, there);
}
function lost(where, page, sets, there) {
  if (!isPage(there)) return `${where}: there is no page "${page}"`;
  const can = settable(there);
  const names = Object.keys(sets).filter((name) => !can.has(name));
  return names.length > 0 ? `${where}: "${page}" can\u2019t be given ${names.join(", ")}. Put it in that page\u2019s takes` : void 0;
}
var linksOf = (tile) => specOf(tile).links?.(optionsOf(tile)) ?? [];
var columnProblem = ({ where, opens }, there) => lost(where, opens.page, opens.sets, there);
function pageProblems(value) {
  const { tiles: _, tabs, ...head2 } = value ?? {};
  const wrong = wrongWith(PageHead, head2, "page").map((problem) => ({
    problem
  }));
  if (!isPage(value)) return [...wrong, { problem: "page: needs a title and a list of tiles, or of tabs" }];
  const parts2 = partsOf(value);
  const tiles = parts2.flatMap((part) => part.tiles);
  if (!tabs && tiles.length === 0) wrong.push({ problem: "page.tiles: there are none" });
  const ids = (tabs ?? []).map((tab2) => tab2?.id);
  if (tabs?.length === 0) wrong.push({ problem: "page.tabs: there are none" });
  for (const { tab: tab2, tiles: tiles2 } of parts2.slice(1)) {
    const { tiles: _2, ...said3 } = tab2 ?? {};
    const where = `tabs.${said3.id ?? "?"}`;
    wrong.push(...wrongWith(TabHead, said3, where).map((problem) => ({ problem })));
    if (tiles2.length === 0) wrong.push({ problem: `${where}.tiles: there are none` });
  }
  const twice = ids.find((id2, i) => ids.indexOf(id2) < i);
  if (twice !== void 0) wrong.push({ problem: `page.tabs: more than one is called "${twice}"` });
  if (wrong.length === 0) wrong.push(...parts2.flatMap(misplaced));
  const set = settable(value);
  for (const [, name] of String(value.title).matchAll(/\$(\w+)/g))
    if (!set.has(name)) wrong.push({ problem: `page.title: nothing sets "${name}", and takes doesn\u2019t name it` });
  tiles.forEach((tile, i) => {
    const problems = tileProblems(tile);
    if (problems.length === 0 && tile.opens !== void 0 && !ids.includes(tile.opens))
      problems.push(
        `opens: there is no tab "${tile.opens}". ${ids.length ? `There are ${ids.join(", ")}` : "The page has none"}`
      );
    wrong.push(...problems.map((problem) => ({ tile: i, problem })));
    if (problems.length > 0) return;
    for (const name of params(tile))
      if (!set.has(name))
        wrong.push({ tile: i, problem: `ask.args: no tile sets "${name}", and the page\u2019s takes doesn\u2019t name it` });
  });
  return wrong;
}
var TRACK = /^(\d*\.?\d+(px|fr|rem|em|ch|%|vw|vh)|auto|min-content|max-content|minmax\([^()]+\))$/;
var tracks = (said3) => said3.trim().split(/\s+(?![^(]*\))/);
function misplaced({ tab: tab2, layout: layout2, tiles, from }) {
  const whose = tab2 ? "tab" : "page";
  if (!layout2) {
    const lost2 = tiles.findIndex((tile) => tile?.area !== void 0);
    return lost2 < 0 ? [] : [{ tile: from + lost2, problem: `area: the ${whose} has no layout` }];
  }
  const areas = layout2.areas.map((row) => row.trim().split(/\s+/));
  const columns = tracks(layout2.columns);
  const rows2 = layout2.rows === void 0 ? void 0 : tracks(layout2.rows);
  const say = (problem) => [{ problem: `${tab2 ? `tabs.${tab2.id}` : "page"}.layout.${problem}` }];
  const odd = [...columns, ...rows2 ?? []].find((track) => !TRACK.test(track));
  if (odd)
    return say(`${columns.includes(odd) ? "columns" : "rows"}: "${odd}" is no size, such as 280px, 1fr or auto`);
  const uneven = areas.find((row) => row.length !== columns.length);
  if (uneven) return say(`areas: "${uneven.join(" ")}" has ${uneven.length} names for ${columns.length} columns`);
  if (rows2 && rows2.length !== areas.length)
    return say(`rows: ${rows2.length} heights for ${areas.length} rows of areas`);
  const names = [...new Set(areas.flat())].filter((name) => !/^\.+$/.test(name));
  for (const name of names) {
    if (!/^[A-Za-z][\w-]*$/.test(name)) return say(`areas: "${name}" is no name`);
    const at = areas.flatMap((row, y) => row.flatMap((n, x) => n === name ? [{ x, y }] : []));
    const [xs, ys] = [at.map((c) => c.x), at.map((c) => c.y)];
    const size = (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1);
    if (size !== at.length) return say(`areas: "${name}" is not one rectangle`);
  }
  return tiles.flatMap((tile, i) => {
    if (tile?.area === void 0 && tile && Object.hasOwn(COMPONENTS, tile.component) && specOf(tile).beside)
      return [];
    if (tile?.area === void 0)
      return [{ tile: from + i, problem: `area: the ${whose} has a layout, with ${names.join(", ")}` }];
    if (!names.includes(tile.area))
      return [
        {
          tile: from + i,
          problem: `area: there is no "${tile.area}" in the layout. There are ${names.join(", ")}`
        }
      ];
    const first2 = tiles.findIndex((other) => other?.area === tile.area);
    return first2 < i ? [{ tile: from + i, problem: `area: "${tile.area}" is taken by "${tiles[first2].title}"` }] : [];
  });
}
var titleLeads = (tile) => tile.sets || tile.bare || specOf(tile).waits ? void 0 : tile.opensPage;
function tileProblems(tile) {
  if (!tile || !Object.hasOwn(COMPONENTS, tile.component))
    return [`component: there is no "${tile?.component}". There are ${NAMES.join(", ")}`];
  const spec = specOf(tile);
  const wrong = wrongWith(TileSchema, tile, "");
  if (wrong.length > 0) return wrong;
  if (tile.ask?.key === "publishDesk") return ["ask: publishDesk cannot be a data source"];
  if (tile.ask?.arc === "kit" && ["present", "saveSetup"].includes(tile.ask.key))
    return [`ask: ${tile.ask.key} cannot be a data source`];
  if (tile.ask?.key === "saveDesk") return ["ask: saveDesk cannot be a data source"];
  if (tile.ask === void 0 === (tile.data === void 0)) return ["tile: needs either ask or data"];
  const options = wrongWith(spec.options, tile.options ?? {}, "options");
  if (options.length > 0) return options;
  const still = spec.still?.(optionsOf(tile));
  const leads = tile.opens ? "opens" : tile.opensPage ? "opensPage" : void 0;
  if ((tile.sets || leads) && !titleLeads(tile) && still)
    return [`${tile.sets ? "sets" : leads}: nothing in a ${still} can be pressed`];
  if (tile.opens && tile.opensPage) return ["opensPage: a press leads to one place, and this tile has opens too"];
  const set = Object.values(tile.sets ?? {});
  if (tile.about !== void 0 && !spec.about) {
    const those = NAMES.filter((name) => COMPONENTS[name].about);
    return [`about: is for ${those.join(" and ")}. A ${tile.component} is steered by ask.args`];
  }
  if (spec.turned) {
    if (set.length === 0) return [`sets: ${tile.component} is there to set something, and this sets nothing`];
    if (leads)
      return [
        `${leads}: ${tile.component} is turned, not pressed, so it can\u2019t open a ${tile.opens ? "tab" : "page"}`
      ];
  }
  const own = spec.misset?.({
    options: optionsOf(tile),
    set,
    leads,
    asks: tile.ask !== void 0,
    about: tile.about
  });
  return own ? [own] : [];
}
var named = (tile) => specOf(tile).named?.(optionsOf(tile)) ?? { columns: [] };
function pressable(tile, value) {
  const { pressed, whole } = specOf(tile);
  if (pressed) return pressed(whole ? value : value ?? []);
  return whole ? [] : value ?? [];
}
function repeated(tile, rows2) {
  const again = (names) => {
    const seen = /* @__PURE__ */ new Set();
    return names.find((name) => seen.size === seen.add(name).size);
  };
  const once = specOf(tile).once?.(optionsOf(tile));
  const place3 = once && again(rows2.map((row) => once.of(row)));
  if (once && place3 !== void 0)
    return `more than one row for the ${once.what} "${place3}"${once.hint ? `. ${once.hint}` : ""}`;
  const id2 = again(rows2.filter((row) => row.id !== void 0).map((row) => String(row.id)));
  return id2 === void 0 ? void 0 : `more than one row with the id "${id2}"`;
}
function unworded(tile, rows2) {
  const words2 = specOf(tile).worded?.(optionsOf(tile));
  const odd = words2 && rows2.find((row) => has(row, words2.column) && !words2.states.some((s) => s.id === row[words2.column]));
  return odd && words2 ? `${words2.column}: "${odd[words2.column]}" is not in options.states${words2.states.length ? `, which has ${words2.states.map((s) => s.id).join(", ")}` : ""}` : void 0;
}
function fits(tile, value) {
  const spec = specOf(tile);
  const list = spec.none !== void 0 ? value ?? spec.none : spec.whole ? value === "" ? null : value : value ?? [];
  const wrong = wrongWith(spec.data, list, "answer");
  if (wrong.length > 0) return [`${tile.component} can\u2019t draw this answer. ${wrong[0]}`];
  const pressed = pressable(tile, list);
  if (pressed.length === 0) return [];
  const rows2 = spec.whole ? pressed : list;
  const there = [...new Set(rows2.flatMap((row) => Object.keys(row)))];
  const { columns, numbers = [], moments = [] } = named(tile);
  const set = Object.values(tile.sets ?? {});
  const missing = [.../* @__PURE__ */ new Set([...columns, ...rows2 === pressed ? set : []])].filter((c) => !there.includes(c));
  if (missing.length > 0) return [`the answer has no column ${missing.join(", ")}. It has ${there.join(", ")}`];
  const text = numbers.filter((c) => rows2.some((row) => has(row, c) && typeof row[c] !== "number"));
  if (text.length > 0) return [`${[...new Set(text)].join(", ")} must hold numbers`];
  for (const { id: id2, kind, scale } of moments) {
    const as = kind === "time" ? "time" : kind === "date" || scale === "date" ? "date" : void 0;
    const odd = as && rows2.find((row) => has(row, id2) && !isMoment(as, row[id2]));
    if (odd)
      return [
        `${id2}: "${odd[id2]}" is no ${as}, which is written ${as === "date" ? "2026-10-14" : "2026-10-14T16:50"}`
      ];
  }
  const needs = numbers.length === 0 ? [] : spec.needs?.(optionsOf(tile)) ?? numbers;
  if (!rows2.some((row) => needs.every((name) => has(row, name))))
    return [`no row has a value for ${needs.join(" and ")}`];
  const lie = repeated(tile, rows2) ?? unworded(tile, rows2) ?? spec.untrue?.(rows2, optionsOf(tile), { value: list, set });
  return lie ? [lie] : [];
}

// plugin/kit/look.ts
import { execFileSync, spawn as spawn2 } from "node:child_process";
import { existsSync as existsSync5, mkdirSync as mkdirSync6, mkdtempSync as mkdtempSync2, readFileSync as readFileSync4, rmSync as rmSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { tmpdir as tmpdir3 } from "node:os";
import { join as join6, resolve as resolve5 } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
var world = process.env.ARC_WORLD ? resolve5(process.env.ARC_WORLD) : join6(ROOT, "..");
var roamDir = join6(world, ".roam");
var KEPT2 = join6(roamDir, "look-sign-in");
var STORAGE = "pi.sign-in";
var PATIENCE = 8e3;
var roam = (command) => execFileSync(join6(ROOT, "../node_modules/.bin/pi-roam"), [command, "--dir", roamDir], {
  encoding: "utf-8",
  env: { ...process.env, PATH: `${join6(ROOT, "../node_modules/.bin")}:${process.env.PATH}` },
  stdio: ["ignore", "pipe", "ignore"]
});
function address() {
  let said3 = "";
  try {
    said3 = roam("status");
  } catch {
  }
  const port = /^running/m.test(said3) && /^\s*port\s+(\d+)/m.exec(said3)?.[1];
  if (!port) throw new Error("This world's Roam isn't running. Start it first: ./roam start");
  return `http://127.0.0.1:${port}`;
}
function chrome() {
  const found = [
    process.env.ARC_CHROME,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium"
  ].find((path) => path && existsSync5(path));
  if (!found) throw new Error("No Chrome here. Name one in ARC_CHROME");
  return found;
}
async function browser() {
  const profile = mkdtempSync2(join6(tmpdir3(), "arc-look-"));
  const forget = () => rmSync2(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  const flags = ["--headless=new", "--remote-debugging-pipe", "--no-first-run"];
  const child = spawn2(chrome(), [...flags, `--user-data-dir=${profile}`, "about:blank"], {
    stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"]
  });
  const gone = new Promise((done) => child.once("close", () => done()));
  const waiting = /* @__PURE__ */ new Map();
  const stopped = () => {
    for (const { fail } of waiting.values()) fail(new Error("Chrome stopped"));
    waiting.clear();
  };
  child.once("error", stopped);
  child.once("close", stopped);
  const into = child.stdio[3];
  into.on("error", stopped);
  let left = "";
  child.stdio[4].setEncoding("utf-8").on("data", (chunk) => {
    const parts2 = (left + chunk).split("\0");
    left = parts2.pop();
    for (const part of parts2) {
      const { id: id2, result, error } = JSON.parse(part);
      const one2 = waiting.get(id2);
      waiting.delete(id2);
      if (error) one2?.fail(new Error(error.message));
      else one2?.done(result);
    }
  });
  let last = 0;
  const say = (method, params2, sessionId) => new Promise((done, fail) => {
    waiting.set(++last, { done, fail });
    into.write(`${JSON.stringify({ id: last, method, params: params2, sessionId })}\0`);
  });
  const close = async () => {
    child.kill();
    await gone;
    forget();
  };
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => close().then(() => process.exit(1)));
  try {
    const { targetId } = await say("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await say("Target.attachToTarget", { targetId, flatten: true });
    return { send: (method, params2 = {}) => say(method, params2, sessionId), close };
  } catch (problem) {
    await close();
    throw problem;
  }
}
var SEE = (page) => `(() => {
	const here = document.querySelector("[data-arc-here]");
	return {
		signedIn: localStorage.getItem(${JSON.stringify(STORAGE)}) !== null,
		link: location.pathname.includes("/sign-in/"),
		open: here?.dataset.arcHere === ${JSON.stringify(page.split("/")[0])} && here.querySelector("[data-arc-page], [data-arc-answer]") !== null,
		drawn: here?.querySelector("[data-arc-page]") != null,
		tiles: [...(here?.querySelectorAll("[data-arc-tile]") ?? [])].filter((tile) => !tile.closest("[hidden]")).map((tile) => {
			const state = tile.querySelector("[data-kit-state]");
			// A chat is the one thing that scrolls in its own window.
			const inside = tile.dataset.arcRoom === "held" ? [] : [...tile.querySelectorAll("*")];
			const scrolls = inside.some((e) => {
				const { overflowX, overflowY } = getComputedStyle(e);
				const can = (way) => way === "auto" || way === "scroll";
				return (can(overflowY) && e.scrollHeight > e.clientHeight + 1) || (can(overflowX) && e.scrollWidth > e.clientWidth + 1);
			});
			const scale = Math.min(1, ...inside.map((e) => Number(e.dataset?.kitScale ?? 1)));
			const tight = [
				...(scrolls ? ["it scrolls inside its card"] : []),
				...(scale < 0.7 ? ["too wide for its place, so drawn at " + Math.round(scale * 100) + "%: give it more width, or fewer columns"] : []),
			];
			return { title: tile.dataset.arcTile, state: state?.dataset.kitState ?? null, said: state?.innerText ?? "", tight };
		}),
	};
})()`;
var FIND2 = (tile, what2) => `(() => {
	const [tile, what] = ${JSON.stringify([tile, what2])};
	const shown = [...document.querySelectorAll("[data-arc-here] [data-arc-tile]")].filter((t) => !t.closest("[hidden]"));
	const box = shown.find((t) => t.dataset.arcTile === tile);
	if (!box) return { tiles: shown.map((t) => t.dataset.arcTile) };
	const all = [...box.querySelectorAll("button, [role=button], .ag-row")].filter((e) => !e.disabled && e.getClientRects().length > 0);
	const name = (e) => (e.getAttribute("aria-label") ?? e.innerText ?? e.textContent).replace(/\\s+/g, " ").trim();
	const low = what.toLowerCase();
	const ways = [(n) => n === low, (n) => n.startsWith(low), (n) => n.includes(low)];
	const found = ways.map((way) => all.find((e) => way(name(e).toLowerCase()))).find(Boolean);
	if (!found) return { names: all.map(name).filter(Boolean) };
	found.scrollIntoView({ block: "center", inline: "center" });
	const at = found.getBoundingClientRect();
	return { name: name(found), x: at.x + at.width / 2, y: at.y + at.height / 2 };
})()`;
var FIND_TAB = (title) => `(() => {
	const all = [...document.querySelectorAll("[data-arc-here] [role=tab]")];
	// A tab may have its number before its title and a note under it.
	const named = (e) => e.innerText.trim().split("\\n")[0].replace(/^\\d+\\s+/, "").trim();
	const said = ${JSON.stringify(title.toLowerCase())};
	const found = all.find((e) => [named(e), e.innerText.trim()].some((name) => name.toLowerCase() === said));
	if (!found) return { names: all.map(named) };
	found.scrollIntoView({ block: "nearest", inline: "center" });
	const at = found.getBoundingClientRect();
	return { x: at.x + at.width / 2, y: at.y + at.height / 2 };
})()`;
function save(name, picture) {
  mkdirSync6(join6(world, "looks"), { recursive: true });
  for (let n = 1; ; n++) {
    const file = join6(world, "looks", `${name}${n > 1 ? `-${n}` : ""}.png`);
    try {
      writeFileSync2(file, picture, { flag: "wx" });
      return file;
    } catch (problem) {
      if (problem.code !== "EEXIST") throw problem;
    }
  }
}
async function look(page, { narrow, dark, tall, tab: tab2, press }) {
  if (!/^[\w.-]+(\/\w+)?$/.test(page)) throw new Error(`"${page}" is no page`);
  const presses = press ?? [];
  const origin = address();
  const { send, close } = await browser();
  const run2 = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (exceptionDetails) throw new Error(`the page: ${JSON.stringify(exceptionDetails)}`);
    return result.value;
  };
  const see = () => run2(SEE(page));
  const until = async (enough) => {
    for (const end = Date.now() + PATIENCE; Date.now() < end; await sleep(100)) {
      const seen = await see().catch(() => void 0);
      if (seen && enough(seen)) return seen;
    }
    return void 0;
  };
  const width = narrow ? 390 : 1440;
  const size = (height) => send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: narrow ? 2 : 1,
    mobile: !!narrow
  });
  const first2 = narrow ? 844 : 900;
  const url = `${origin}/-/${page}?app=arc.roam.world`;
  try {
    await send("Page.enable");
    await size(first2);
    await send("Emulation.setEmulatedMedia", {
      features: [
        ...typeof dark === "boolean" ? [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] : [],
        { name: "prefers-reduced-motion", value: "reduce" }
      ]
    });
    const settled = (seen2) => !seen2.signedIn || seen2.open;
    let seen;
    if (existsSync5(KEPT2)) {
      const token = JSON.stringify(readFileSync4(KEPT2, "utf-8"));
      await send("Page.addScriptToEvaluateOnNewDocument", {
        source: `if (location.origin === ${JSON.stringify(origin)} && !sessionStorage.getItem("look")) {
					sessionStorage.setItem("look", "1"); localStorage.setItem(${JSON.stringify(STORAGE)}, ${token}); }`
      });
      await send("Page.navigate", { url });
      seen = await until(settled);
    }
    if (!seen?.signedIn) {
      const link = /http:\/\/\S+\/owner\/#\S+/.exec(roam("start"))?.[0];
      if (!link) throw new Error("Roam gave no owner link");
      await run2("localStorage.clear()").catch(() => {
      });
      await send("Page.navigate", { url: link });
      if (!await until((s) => s.signedIn && !s.link)) throw new Error("Roam did not sign in");
      const token = await run2(`localStorage.getItem(${JSON.stringify(STORAGE)})`);
      rmSync2(KEPT2, { force: true });
      writeFileSync2(KEPT2, token, { mode: 384 });
      await send("Page.navigate", { url });
      seen = await until(settled);
    }
    if (!seen?.open) throw new Error(`${page} did not open`);
    if (!seen.drawn) throw new Error(`${page} is no page`);
    const quiet = async () => {
      for (let i = 0; i < 2; i++) {
        await sleep(200);
        await until((s) => s.tiles.every(({ state }) => state !== "loading"));
      }
    };
    await quiet();
    const click = async (x, y) => {
      for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
        await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
      await quiet();
    };
    if (tab2) {
      const found = await run2(FIND_TAB(tab2));
      const { names } = found;
      if (names) throw new Error(`No tab "${tab2}". There are: ${names.join(", ") || "none"}`);
      await click(found.x, found.y);
    }
    const pressed = [];
    for (const [tile, what2] of presses) {
      const found = await run2(FIND2(tile, what2));
      if (found.tiles) throw new Error(`No tile "${tile}". There are: ${found.tiles.join(", ")}`);
      if (found.names)
        throw new Error(
          `Nothing in "${tile}" to press says "${what2}". There is: ${found.names.slice(0, 20).join(" | ") || "nothing"}`
        );
      const { name: name2, x, y } = found;
      await click(x, y);
      pressed.push(`${tile}: ${name2}`);
    }
    const beyond = () => run2(`(() => {
				let more = 0;
				// What scrolls may be inside the page, under its heading, so this starts from a tile that shows and goes up.
				const tile = [...document.querySelectorAll("[data-arc-page] [data-arc-tile]")].find((t) => !t.closest("[hidden]"));
				for (let e = tile?.parentElement ?? document.querySelector("[data-arc-page]"); e; e = e.parentElement)
					more = Math.max(more, e.scrollHeight - e.clientHeight);
				return more;
			})()`);
    const below2 = await beyond();
    let clip;
    if (tall) {
      for (let i = 0; i < 2; i++) {
        await size(Math.min(await run2("innerHeight") + await beyond(), 8e3));
        await sleep(200);
      }
      clip = await run2(`(() => {
				const { x, y, width, height } = document.querySelector("[data-arc-here]").getBoundingClientRect();
				const edge = Math.min(12, x);
				return { x: x - edge, y: Math.max(0, y - 12), width: width + 2 * edge, height: height + 24, scale: 1 };
			})()`);
    }
    const { data } = await send("Page.captureScreenshot", { format: "png", ...clip && { clip } });
    const isDark = await run2(
      `!document.querySelector("[data-light]") && matchMedia("(prefers-color-scheme: dark)").matches`
    );
    const name = [
      page.replace("/", "-"),
      tab2?.toLowerCase().replace(/[^\w]+/g, "-"),
      narrow && "narrow",
      isDark && "dark",
      presses.length > 0 && "pressed",
      tall && "tall"
    ].filter(Boolean).join("-");
    const file = save(name, Buffer.from(data, "base64"));
    const { tiles } = await see();
    return {
      picture: file,
      colours: isDark ? "dark" : "light",
      pressed,
      ...!tall && below2 > 0 && { below: `${below2} pixels of the page are below the window's edge` },
      problems: tiles.flatMap(({ title, state, said: said3, tight }) => [
        ...state === null ? [] : [{ tile: title, problem: state === "loading" ? "still loading" : said3.replace(/\s*\n\s*/g, ". ") }],
        ...tight.map((problem) => ({ tile: title, problem }))
      ])
    };
  } finally {
    await close();
  }
}

// plugin/kit/world.ts
import { readFileSync as readFileSync5 } from "node:fs";
import { join as join7 } from "node:path";

// plugin/kit/home.json
var home_default = {
  backings: {
    pages: { location: "pages" },
    "kit.place": { location: "." }
  },
  keys: {
    kitGuide: { type: "markdown", backing: "kit.arcs" },
    choose: { type: "code", backing: "kit.arcs" },
    compose: { type: "code" },
    catalogue: { type: "code" },
    receipts: { type: "code", backing: "kit.work" },
    setups: { type: "code", backing: "kit.work" },
    saveSetup: { type: "code", backing: "kit.work" },
    focus: { type: "code", backing: "kit.work" },
    present: { type: "code", backing: "kit.work" },
    desks: { type: "code", backing: "kit.work" },
    publishDesk: { type: "code", backing: "kit.library" },
    library: { type: "code", backing: "kit.library" },
    shared: { type: "code", backing: "kit.library" },
    saveDesk: { type: "code", backing: "kit.work" },
    scripts: { type: "code", backing: "kit.library" },
    proposeScript: { type: "code", backing: "kit.library" },
    illustrate: { type: "code" },
    shape: { type: "code" },
    example: { type: "code", backing: "kit.examples" },
    page: { type: "code", backing: "pages" },
    check: { type: "code" },
    look: { type: "code" },
    world: { type: "code" },
    sidebar: { type: "code", backing: "kit.place" },
    workRuns: { type: "code", backing: "kit.work" },
    workAsks: { type: "code", backing: "kit.work" },
    workReplies: { type: "code", backing: "kit.work" },
    workTable: { type: "sqlite", backing: "kit.workRows" },
    workAnswer: { type: "agent", backing: "kit.work" }
  },
  populations: {
    "kit.guides": { backing: "kit.arcs", ids: "*.md", keys: ["kitGuide"] },
    "kit.components": { backing: "kit.examples", ids: "*.json", keys: ["example", "shape"] },
    pages: { backing: "pages", ids: "*.json", keys: ["page", "check"] }
  }
};

// plugin/kit/world.ts
var RECORDS = ["receipt", "conversation", "kit", "backing", "bare arc", "home"];
var OURS = /* @__PURE__ */ new Set(["kit", ...Object.keys(home_default.keys)]);
var isKit = (id2) => OURS.has(id2) || id2.startsWith("kit.");
var sortOf = (world2, id2) => isKit(id2) ? "kit" : kindOf(world2, id2);
var MOST = 2e3;
var SAID = 300;
var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/;
var ask2 = (show, args = {}) => ({
  arc: "kit",
  key: "world",
  args: { show, ...args }
});
var PAGE = {
  title: "Arcs",
  full: true,
  layout: {
    columns: "minmax(300px, 1fr) 1fr",
    rows: "auto 2fr 2fr 2fr",
    areas: ["kinds kinds", "arcs keys", "arcs answer", "arcs cites"]
  },
  tiles: [
    {
      title: "Kind",
      component: "filters",
      area: "kinds",
      bare: true,
      ask: ask2("kinds"),
      options: { filters: [{ id: "kind", label: "Kind" }] },
      sets: { kind: "kind" }
    },
    {
      title: "Arcs",
      component: "grid",
      area: "arcs",
      help: "One thing with an id that can be asked something. Receipts, conversations and what the kit brings are found by their kind",
      ask: ask2("arcs", { kind: "$kind" }),
      options: {
        columns: [
          { id: "id", label: "Arc" },
          { id: "what", label: "What it is" },
          { id: "kind", label: "Kind", hidden: true },
          { id: "keys", label: "Questions", kind: "number", help: "How many questions it answers" },
          { id: "cites", label: "Rests on", kind: "number", help: "How many others it names as its grounds" },
          { id: "family", label: "Family", hidden: true },
          { id: "group", label: "Group", hidden: true }
        ],
        toolbar: true,
        groups: ["kind", "family", "group"],
        view: { groupBy: ["kind", "family", "group"] }
      },
      sets: { of: "id" }
    },
    {
      title: "What it can be asked",
      component: "grid",
      area: "keys",
      ask: ask2("keys", { of: "$of" }),
      options: {
        columns: [
          { id: "id", label: "Question" },
          { id: "line", label: "What it answers" },
          { id: "type", label: "Type" }
        ]
      },
      sets: { key: "id" }
    },
    {
      title: "Answer",
      component: "text",
      area: "answer",
      ask: ask2("answer", { of: "$of", key: "$key" })
    },
    {
      title: "What it rests on, and why",
      component: "text",
      area: "cites",
      ask: ask2("cites", { of: "$of", key: "$key" })
    }
  ]
};
function kinds(world2) {
  const count = /* @__PURE__ */ new Map();
  for (const id2 of world2.home.list({ limit: world2.home.count() })) {
    const kind = sortOf(world2, id2);
    count.set(kind, (count.get(kind) ?? 0) + 1);
  }
  return [...count].sort().map(([kind, arcs2]) => ({ id: kind, kind, arcs: arcs2 }));
}
function levels(id2) {
  if (UUID.test(id2)) return { family: null, group: null };
  const at = id2.search(/[:./]/);
  const group = at > 0 ? id2.slice(0, at) : null;
  return { family: /^(?:[a-z]+|[A-Z]+[a-z]*)/.exec(group ?? id2)?.[0] ?? group, group };
}
function arcs(world2, kind) {
  const out = [];
  for (const id2 of world2.home.list({ limit: world2.home.count() })) {
    const is = sortOf(world2, id2);
    if (kind ? is !== kind : RECORDS.includes(is)) continue;
    out.push({
      id: id2,
      kind: is,
      what: whatOf(world2, id2),
      keys: world2.home.get(id2)?.keys.length ?? 0,
      cites: world2.links.out(id2, "cites").length,
      ...levels(id2)
    });
  }
  const groups = new Set(out.map((one2) => one2.group));
  for (const one2 of out) if (groups.has(one2.id)) one2.group = one2.id;
  const size = Map.groupBy(out, (one2) => `${one2.kind} ${one2.family}`);
  for (const some of size.values()) if (some.length === 1) some[0].family = some[0].group = null;
  const rank = (one2) => one2.cites > 0 ? 0 : UUID.test(one2.id) ? 2 : 1;
  return out.sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1)).slice(0, MOST);
}
function said(world2, id2, key) {
  const declared = world2.home.key(key);
  const source = world2.sources.read(key);
  const backing = declared?.backing && world2.home.backing(declared.backing);
  if (declared?.type !== "markdown" || !backing || source === void 0) return void 0;
  const { python, harnesses, agentTimeoutMs } = world2;
  try {
    return String(
      RUNNERS.markdown(
        source,
        id2,
        {},
        { backing: resolveBacking(world2, backing), python, harnesses, agentTimeoutMs }
      )
    );
  } catch {
    return void 0;
  }
}
function titleOfPage(world2, id2) {
  try {
    const { location } = resolveBacking(world2, world2.home.backing("pages"));
    return String(JSON.parse(readFileSync5(join7(location, `${id2}.json`), "utf-8")).title).replaceAll("$", "one ");
  } catch {
    return id2;
  }
}
function first(world2) {
  const some = arcs(world2, "arc");
  return (some.find((one2) => one2.what && one2.id !== "work" && !one2.what.startsWith("Page: ")) ?? some[0])?.id ?? null;
}
function whatOf(world2, id2) {
  if (id2 === "work") return "What was sent to Arc from here, and what came of it";
  const listed = world2.home.get(id2)?.keys ?? [];
  if (listed.includes("page")) return `Page: ${titleOfPage(world2, id2)}`;
  const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const key of listed)
    for (const line of said(world2, id2, key)?.split("\n") ?? []) {
      const words2 = line.replace(/^[#>*\s-]+/, "").replace(/[*`]/g, "").trim();
      if (words2 && plain(words2) !== plain(id2)) return words2.length > 160 ? `${words2.slice(0, 159)}\u2026` : words2;
    }
  return null;
}
function keys(world2, arc2) {
  const listed = arc2 ? world2.home.get(arc2)?.keys ?? [] : world2.home.keys();
  return listed.map((id2) => {
    const { type, line, unavailable } = keyInfo(world2, id2);
    return { id: id2, type, line: unavailable ? `${line} (${unavailable})` : line };
  });
}
function reasons(world2) {
  const out = /* @__PURE__ */ new Map();
  const declared = world2.home.key("change");
  const source = world2.sources.read("change");
  const backing = declared?.backing && world2.home.backing(declared.backing);
  if (declared?.type !== "markdown" || !backing || source === void 0) return out;
  const { python, harnesses, agentTimeoutMs } = world2;
  const context = { backing: resolveBacking(world2, backing), python, harnesses, agentTimeoutMs };
  for (const id2 of world2.home.list({ key: "change", limit: world2.home.count() }).sort()) {
    let change;
    try {
      change = JSON.parse(String(RUNNERS.markdown(source, id2, {}, context)));
    } catch {
      continue;
    }
    for (const [from, kind, to] of change.links ?? [])
      if (kind === "cites" && change.note) out.set(`${from} ${to}`, change.note);
  }
  return out;
}
function cites(world2, arc2, key) {
  const why = reasons(world2);
  const from = [...new Set([key, arc2].filter((id2) => id2 !== null))];
  const rows2 = from.length > 0 ? from.flatMap((id2) => world2.links.out(id2, "cites").map((to) => ({ from: id2, to }))) : world2.links.db.prepare(`select "from", "to" from links where kind = 'cites' order by 1, 2 limit ${MOST}`).all();
  if (rows2.length === 0) return from.length > 0 ? "It cites nothing." : "Nothing here cites anything.";
  const by = Map.groupBy(rows2.slice(0, SAID), (row) => row.from);
  const said3 = [...by].map(
    ([id2, some]) => [
      `**${id2}** cites`,
      "",
      ...some.map(
        ({ to }) => `- \`${to}\`: ${why.get(`${id2} ${to}`)?.replace(/\s*\n\s*/g, " ") ?? "no reason is recorded"}`
      )
    ].join("\n")
  );
  return [...said3, ...rows2.length > SAID ? [`The first ${SAID} of ${rows2.length}.`] : []].join("\n\n");
}
var cell = (value) => (value !== null && typeof value === "object" ? JSON.stringify(value) : String(value ?? "\u2013")).replace(/\s*\n\s*/g, " ").replaceAll("|", "\\|").slice(0, 200);
function readable(value) {
  if (typeof value === "string") return value.slice(0, 2e4);
  const rows2 = Array.isArray(value) ? value : [];
  const isRows = rows2.length > 0 && rows2.every((row) => row !== null && typeof row === "object" && !Array.isArray(row));
  if (!isRows) return `\`\`\`json
${JSON.stringify(value, null, 2).slice(0, 2e4)}
\`\`\``;
  const some = rows2.slice(0, 50);
  const columns = [...new Set(some.flatMap((row) => Object.keys(row)))];
  const line = (cells) => `| ${cells.join(" | ")} |`;
  return [
    ...rows2.length > some.length ? [`The first ${some.length} of ${rows2.length}.`, ""] : [],
    line(columns.map(cell)),
    line(columns.map(() => "---")),
    ...some.map((row) => line(columns.map((column) => cell(row[column]))))
  ].join("\n");
}
function lists(world2) {
  return world2.home.list({ limit: world2.home.count() }).filter((id2) => kindOf(world2, id2) === "arc").map((id2) => ({ id: id2, keys: world2.home.get(id2)?.keys ?? [] }));
}
function texts(world2, some) {
  return (some ?? "").split(",").flatMap((name) => {
    const key = name.trim();
    return world2.home.list({ key, limit: world2.home.count() }).flatMap((id2) => {
      const text = said(world2, id2, key);
      return text === void 0 ? [] : [{ id: id2, key, text }];
    });
  });
}
function links(world2) {
  const all = world2.links.db.prepare(`select "from", kind, "to" from links order by 1, 2, 3`).all();
  return all.filter((one2) => !one2.from.startsWith("receipt.") && !one2.to.startsWith("receipt."));
}
async function answer(world2, arc2, key) {
  const id2 = arc2 ?? (key ? world2.home.list({ key, limit: 1 })[0] : first(world2));
  if (!id2) return "";
  const listed = world2.home.get(id2)?.keys ?? [];
  const asked = key && listed.includes(key) ? key : listed.find((one2) => said(world2, id2, one2) !== void 0);
  if (!asked) return `**${id2}**`;
  const head2 = `**${id2} \xB7 ${asked}**

`;
  if (world2.home.key(asked)?.type === "agent") return `${head2}An agent answers this, so it has to be sent.`;
  const { value, status, receipt } = await askAsync(world2, id2, asked);
  if (status !== "ok") return head2 + (receipt.error ?? `It answered nothing: ${status}`);
  return head2 + readable(value);
}
async function parts(world2, { show, kind = null, of: arc2 = null, key = null }) {
  switch (show ?? "page") {
    case "page":
      return PAGE;
    case "kinds":
      return kinds(world2);
    case "arcs":
      return arcs(world2, kind);
    case "keys":
      return keys(world2, arc2 ?? first(world2));
    case "answer":
      return answer(world2, arc2, key);
    case "cites":
      return cites(world2, arc2, key);
    case "lists":
      return lists(world2);
    case "texts":
      return texts(world2, key);
    case "links":
      return links(world2);
    default:
      throw new Error(`show: there is no ${show}. There are kinds, arcs, keys, answer, cites, lists, links, texts`);
  }
}

// plugin/kit/tool.ts
var [what, arc = "", how = "{}"] = process.argv.slice(2);
function shape() {
  if (arc === "kit.page" || arc === "kit.tabs" || arc.startsWith("kit.pattern.") || arc.startsWith("kit.template."))
    return PageSchema;
  const spec = Object.entries(COMPONENTS).find(([name]) => `kit.${name}` === arc)?.[1];
  return spec ? { data: spec.data, options: spec.options } : null;
}
async function pageOf(world2, page) {
  const { arc: arc2, key } = pageAt(page);
  if (["publishDesk", "present", "saveDesk", "saveSetup"].includes(key) || world2.home.key(key)?.type === "agent")
    return void 0;
  return world2.home.has(arc2) ? (await askAsync(world2, arc2, key)).value : void 0;
}
async function check() {
  const world2 = open();
  try {
    const at = pageAt(arc);
    const { value: page, status, receipt } = await askAsync(world2, at.arc, at.key);
    if (!isPage(page)) return [{ tile: null, ok: false, problem: receipt.error ?? `no page to read: ${status}` }];
    return await checkPage(world2, page);
  } finally {
    closeWorld(world2);
  }
}
async function checkPage(world2, page) {
  const found = pageProblems(page);
  const tiles = partsOf(page).flatMap((part) => part.tiles.map((tile) => ({ tile, tab: part.tab?.id })));
  const wrong = (at) => found.filter((p) => p.tile === at).map((p) => p.problem);
  const first2 = {};
  const say = (tile, problems, more = {}) => ({
    tile,
    ok: problems.length === 0,
    problem: problems.join("; ") || null,
    ...more
  });
  const out = wrong(void 0).map((problem) => say(null, [problem]));
  const tried = async (i, held) => {
    const { tile } = tiles[i];
    if (tile.ask) {
      const { arc: arc2, key } = tile.ask;
      if (world2.home.key(key)?.type === "agent" || key === "desks" && tile.ask.args?.draft !== void 0)
        return { problems: [`${arc2} ${key} cannot be a data source`] };
      if (!world2.home.get(arc2)?.keys.includes(key)) return { problems: [`${arc2} ${key}: unlisted`] };
    }
    if (specOf(tile).waits) return { problems: [] };
    const answer2 = tile.ask ? await askAsync(world2, tile.ask.arc, tile.ask.key, filled(tile, held)) : { value: tile.data, status: "ok", receipt: void 0 };
    const refused = !["ok", "empty"].includes(answer2.status);
    const problems = refused ? [`${tile.ask?.arc} ${tile.ask?.key}: ${answer2.receipt?.error ?? answer2.status}`] : fits(tile, answer2.value);
    if (tile.ask && problems.length === 0)
      for (const { args, wrong: wrong2 } of specOf(tile).follows?.(answer2.value) ?? []) {
        const more = { ...filled(tile, held), ...args };
        const { value, status, receipt } = await askAsync(world2, tile.ask.arc, tile.ask.key, more);
        const lost2 = ["ok", "empty"].includes(status) ? wrong2(value) : receipt.error ?? status;
        if (lost2) problems.push(lost2);
      }
    const rows2 = refused || problems.length > 0 ? [] : pressable(tile, answer2.value);
    const sets = Object.entries(tile.sets ?? {});
    const row = rows2.find((r) => sets.every(([, column]) => r[column] !== null && r[column] !== void 0));
    for (const [name, column] of sets) first2[name] ??= row?.[column];
    return {
      problems,
      ...tile.component !== "text" && { rows: rows2.length },
      ms: Math.round(answer2.receipt?.ms ?? 0)
    };
  };
  for (const { tab: tab2 } of partsOf(page)) {
    if (typeof tab2?.note !== "object" || wrong(void 0).length > 0) continue;
    const { arc: arc2, key, args = {} } = tab2.note;
    if (world2.home.key(key)?.type === "agent") {
      out.push(say(null, [`tabs.${tab2.id}.note: ${arc2} ${key} is an agent\u2019s, and a tab can\u2019t wait for it`]));
      continue;
    }
    const { value, receipt } = await askAsync(world2, arc2, key, args);
    if (typeof value !== "string" || value === "")
      out.push(say(null, [`tabs.${tab2.id}.note: ${receipt.error ?? `${arc2} ${key} answers with no words`}`]));
  }
  for (const [i, { tile, tab: tab2 }] of tiles.entries()) {
    const problems = wrong(i);
    if (problems.length === 0 && tile.opensPage !== void 0) {
      const lost2 = linkProblem(tile, await pageOf(world2, tile.opensPage));
      if (lost2) problems.push(lost2);
    }
    for (const link of problems.length > 0 ? [] : linksOf(tile)) {
      const { page: page2 } = link.opens;
      const lost2 = columnProblem(link, await pageOf(world2, page2));
      if (lost2) problems.push(lost2);
    }
    const { problems: more, ...rest } = problems.length > 0 ? { problems: [] } : await tried(i, {});
    out.push(say(tile?.title ?? `tile ${i}`, [...problems, ...more], { ...tab2 && { tab: tab2 }, ...rest }));
  }
  for (const [i, { tile, tab: tab2 }] of tiles.entries()) {
    const pressed = JSON.stringify(filled(tile, first2));
    if (wrong(i).length > 0 || pressed === JSON.stringify(filled(tile, {}))) continue;
    const { problems, ...rest } = await tried(i, first2);
    out.push(say(tile.title, problems, { ...tab2 && { tab: tab2 }, ...rest, pressed: filled(tile, first2) }));
  }
  return out;
}
async function validate() {
  const world2 = open();
  try {
    const pages = JSON.parse(readFileSync6(0, "utf8"));
    const problems = [];
    for (const [index, page] of pages.entries()) {
      const wrong = checkValue(PageSchema, page);
      if (wrong) {
        problems.push(`Page ${index + 1} \xB7 ${wrong}`);
        continue;
      }
      for (const row of await checkPage(world2, page)) {
        if (!row.ok) problems.push([page.title, row.tile, row.problem].filter(Boolean).join(" \xB7 "));
      }
    }
    return problems;
  } finally {
    closeWorld(world2);
  }
}
async function around(how2) {
  const world2 = open();
  try {
    return await parts(world2, how2);
  } finally {
    closeWorld(world2);
  }
}
var DO = {
  look: () => look(arc, JSON.parse(how)),
  world: () => around(JSON.parse(how)),
  check,
  shape,
  validate
};
var said2 = await DO[what]();
process.stdout.write(JSON.stringify(said2));
