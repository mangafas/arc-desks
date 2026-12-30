import { createRequire as arcRequire } from "node:module"; import { dirname as arcDirname } from "node:path"; import { fileURLToPath as arcPath } from "node:url"; const require = arcRequire(import.meta.url); const arcFolder = (url) => arcDirname(arcPath(url));

// plugin/arc/serve.ts
import { existsSync as existsSync10, mkdirSync as mkdirSync9, writeFileSync as writeFileSync4 } from "node:fs";
import { join as join10 } from "node:path";
import { createInterface as createInterface2 } from "node:readline";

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
function isId(id) {
  return ID.test(id) && !id.includes("..");
}
function assertId(id) {
  if (!isId(id)) throw new Error(`not a valid arc id: ${JSON.stringify(id)}`);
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
  has(id) {
    return this.s.has.get(id) !== void 0;
  }
  /** Create an arc. Throws if the id exists. */
  create(id) {
    if (!this.ensure(id)) throw new Error(`arc exists: ${id}`);
    return { id, keys: [] };
  }
  /** Create an arc unless it exists. Returns whether it was created. */
  ensure(id) {
    assertId(id);
    return Number(this.s.insertIfMissing.run(id).changes) > 0;
  }
  get(id) {
    if (!this.has(id)) return void 0;
    return { id, keys: this.s.listed.all(id).map((r) => r.key) };
  }
  /** Replace an arc's list. Every listed key is either built in or a declared key arc. */
  setKeys(id, keys) {
    if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
    const seen = /* @__PURE__ */ new Set();
    for (const key of keys) {
      if (seen.has(key)) throw new Error(`key listed twice on ${id}: ${key}`);
      seen.add(key);
      if (BUILTIN_KEYS.includes(key)) continue;
      if (!this.key(key)) throw new Error(`not a key: ${key}`);
    }
    if (keys.includes(SOURCE) && !this.key(id)) throw new Error(`only a key lists \`source\`: ${id}`);
    this.transaction(() => {
      this.s.clear.run(id);
      keys.forEach((key, pos) => this.s.list.run(id, pos, key));
    });
    return { id, keys: [...keys] };
  }
  /** Add keys to an arc's list, ahead of what it lists already. Keys it lists stay where they are. */
  addKeys(id, keys) {
    const have = this.get(id)?.keys;
    if (!have) throw new Error(`unknown arc: ${id}`);
    const add = keys.filter((k) => !have.includes(k));
    return add.length ? this.setKeys(id, [...add, ...have]) : { id, keys: have };
  }
  /** Declare an arc to be a key. */
  declareKey(id, decl) {
    if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
    if (!TYPES.includes(decl.type)) throw new Error(`unknown type: ${decl.type}`);
    if (decl.backing !== void 0 && !this.backing(decl.backing)) throw new Error(`not a backing: ${decl.backing}`);
    this.s.setKey.run(id, decl.type, decl.backing ?? null);
  }
  key(id) {
    const row = this.s.key.get(id);
    if (!row) return void 0;
    return { type: row.type, ...row.backing ? { backing: row.backing } : {} };
  }
  /** Every key arc, sorted. */
  keys() {
    return this.s.allKeys.all().map((r) => r.arc);
  }
  /** Declare an arc to be a backing. */
  declareBacking(id, decl) {
    if (!this.has(id)) throw new Error(`unknown arc: ${id}`);
    this.s.setBacking.run(id, decl.location, decl.scope ? JSON.stringify(decl.scope) : null);
  }
  backing(id) {
    const row = this.s.backing.get(id);
    if (!row) return void 0;
    return { location: row.location, ...row.scope ? { scope: JSON.parse(row.scope) } : {} };
  }
  /** Arc ids: UUIDv7s first, newest first, then every other id in text order. */
  list(options = {}) {
    const where = [];
    const params = [];
    const byKey = options.key !== void 0;
    const col = byKey ? "l.arc" : "a.id";
    if (byKey) {
      where.push("l.key = ?");
      params.push(options.key);
    }
    if (options.query) {
      where.push(`instr(${col}, ?) > 0`);
      params.push(options.query);
    }
    params.push(options.limit ?? -1, options.offset ?? 0);
    const sql = `select ${col} as id from ${byKey ? "listings l" : "arcs a"}${where.length ? ` where ${where.join(" and ")}` : ""} order by ${newestFirst(col)} limit ? offset ?`;
    return this.db.prepare(sql).all(...params).map((r) => r.id);
  }
  count() {
    return this.s.count.get().n;
  }
  close() {
    this.db.close();
  }
};

// arc-object/src/core/find.ts
import { existsSync as existsSync4 } from "node:fs";

// arc-object/src/core/sync.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, readFileSync as readFileSync3 } from "node:fs";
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
  out(arc, kind) {
    return this.db.prepare(`select "to" as id from links where "from" = ? and kind = ? order by 1`).all(arc, kind).map((r) => r.id);
  }
  /** Arcs that link to this arc with `kind`. */
  in(arc, kind) {
    return this.db.prepare(`select "from" as id from links where "to" = ? and kind = ? order by 1`).all(arc, kind).map((r) => r.id);
  }
  /** Every link touching this arc, either end. */
  around(arc) {
    return {
      out: this.db.prepare(`select kind, "to" from links where "from" = ? order by kind, "to"`).all(arc).map((r) => ({ kind: r.kind, to: r.to })),
      in: this.db.prepare(`select kind, "from" from links where "to" = ? order by kind, "from"`).all(arc).map((r) => ({ kind: r.kind, from: r.from }))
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
function isReceiptId(id) {
  return new RegExp(`^${RECEIPT_ID.source}$`).test(id);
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
    const hash2 = value === null ? null : answerHash(value);
    const both = () => {
      const added = insert("receipt_rows", "answer", hash2);
      if (added && hash2) this.db.prepare("insert or ignore into answers (hash, value) values (?, ?)").run(hash2, value);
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
  get(id) {
    const row = this.db.prepare(`select ${LIGHT} from receipts where id = ?`).get(id);
    return row && toReceipt(row);
  }
  /** Ids of the receipts about an arc, newest first. */
  about(arc, limit = -1, offset = 0) {
    return this.db.prepare(`select id from receipts where ${ABOUT} order by seq desc limit :limit offset :offset`).all({ ":arc": arc, ":limit": limit, ":offset": offset }).map((r) => r.id);
  }
  countAbout(arc) {
    return this.db.prepare(`select count(*) as n from receipts where ${ABOUT}`).get({ ":arc": arc }).n;
  }
  /** The representation kept on a receipt, as JSON text. Null when there is none or it wasn't kept. */
  keptValue(id) {
    return this.db.prepare("select value from receipts where id = ?").get(id)?.value ?? null;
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
var markdown = (source, arc, _args, ctx) => {
  assertId(arc);
  const root2 = needBacking("markdown", ctx).location;
  const file2 = join(root2, source.trim().replaceAll("{arc}", arc));
  const rel = relative(root2, file2);
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error("a markdown key reads under its backing only");
  return existsSync(file2) ? readFileSync(file2, "utf-8") : "";
};
var sqlite = (source, arcs, args, ctx) => {
  const backing = needBacking("sqlite", ctx);
  if (!backing.scope || !Object.keys(backing.scope).length) throw new Error("a sqlite backing needs a scope: which column holds the arc's id in each table");
  if (!existsSync(backing.location)) return [];
  const db = new DatabaseSync4(":memory:");
  try {
    db.prepare("attach database ? as src").run(`file:${encodeURI(backing.location).replaceAll("?", "%3f").replaceAll("#", "%23")}?mode=ro`);
    for (const [table, column] of Object.entries(backing.scope)) {
      const owner = `"${ident(column)}"`, asked2 = "(select value from json_each(?1))";
      db.prepare(`create table "${ident(table)}" as select * from src."${ident(table)}" where ${owner} in ${asked2} and cast(${owner} as text) collate binary in ${asked2}`).run(JSON.stringify([arcs].flat()));
    }
    db.exec("detach database src");
    const stmt = db.prepare(source);
    stmt.setReadBigInts(false);
    return stmt.all(bind(source, arcs, args)).map(readRow);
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
function bind(source, arcs, args) {
  const sql = source.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|`(?:[^`]|``)*`|\[[^\]]*\]|--[^\n]*|\/\*[^]*?(?:\*\/|$)/g, " ");
  const params = {};
  for (const [, name] of sql.matchAll(/(?<!:):([A-Za-z_]\w*)/g)) {
    if (name === "arc" && typeof arcs !== "string") throw new Error("`:arc` is one id and this ask is of several arcs: use the scope column");
    const value = name === "arc" ? arcs : args[name];
    if (value === void 0) throw new Error(`sqlite key needs arg \`${name}\``);
    params[`:${name}`] = typeof value === "object" && value !== null ? JSON.stringify(value) : typeof value === "boolean" ? Number(value) : value;
  }
  return params;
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
    const lines2 = stderr.trim().split("\n");
    throw new Error(`${failed}: ${lines2[lines2.length - 1] || (status === null ? `stopped before it finished (limit ${timeoutMs / 1e3}s)` : `exit ${status}`)}`);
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
    const next2 = waiting.shift();
    if (next2) next2();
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
var code = async (source, arc, args, ctx) => {
  const over = new AbortController();
  const signal = ctx.signal ? AbortSignal.any([ctx.signal, over.signal]) : over.signal;
  const inner = /* @__PURE__ */ new Set();
  const answer2 = async (line) => {
    try {
      if (!ctx.ask) throw new Error("this key can't ask others here");
      const asked2 = JSON.parse(line);
      return JSON.stringify({ value: await ctx.ask(asked2.arc, asked2.key, asked2.args, signal) });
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
        input: JSON.stringify({ source, arc, args }),
        timeoutMs: ctx.codeTimeoutMs ?? 3e4,
        signal: ctx.signal,
        serve(line) {
          const one = pythons.lend(() => answer2(line));
          inner.add(one);
          return one.finally(() => inner.delete(one));
        }
      });
    } finally {
      over.abort(new Error("the key that asked is over"));
      await Promise.all(inner);
    }
  });
  return JSON.parse(stdout);
};
var graph = (source, arc, _args, ctx) => {
  const { direction, kind } = parseGraphSource(source);
  const backing = needBacking("graph", ctx);
  if (!existsSync(backing.location)) return [];
  const db = new DatabaseSync4(backing.location, { readOnly: true });
  try {
    const sql = direction === "out" ? `select "to" as id from links where "from" = ? and kind = ? order by 1` : `select "from" as id from links where "to" = ? and kind = ? order by 1`;
    return db.prepare(sql).all(arc, kind).map((r) => r.id);
  } finally {
    db.close();
  }
};
function parseGraphSource(source) {
  const lines2 = source.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const m = lines2.length === 1 ? /^(out|in)\s+([A-Za-z][A-Za-z0-9_]*)$/.exec(lines2[0]) : null;
  if (!m) throw new Error("a graph key's source is one line: `out <kind>` or `in <kind>`");
  return { direction: m[1], kind: m[2] };
}
function arcHarness(cli = join(arcFolder(new URL("../core/src/core/runners.ts", import.meta.url)), "../cli.ts")) {
  return ({ model, prompt }, arc, { root: root2, dataDir, keysDir, python, agentTimeoutMs, receipt }) => {
    if (model) throw new Error("the arc harness runs the model in src/model.ts: drop the key's `model:` line");
    if (!root2 || !dataDir || !keysDir) throw new Error("the arc harness needs the world's root, dataDir and keysDir");
    const world = { root: resolve(root2), dataDir: resolve(dataDir), keysDir: resolve(keysDir), python, agentTimeoutMs };
    return {
      command: process.execPath,
      argv: ["--disable-warning=ExperimentalWarning", cli, "once", arc, "--prompt", "-", "--world", JSON.stringify(world), ...receipt ? ["--during", receipt] : []],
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
function fill(prompt, arc, args) {
  return prompt.replace(/\{(arc|args)(?:\.([A-Za-z_]\w*))?\}/g, (_, root2, name) => {
    if (root2 === "arc") return arc;
    if (!name) return JSON.stringify(Object.fromEntries(Object.entries(args).sort(([a], [b]) => a < b ? -1 : 1)));
    const value = args[name];
    if (value === void 0) throw new Error(`agent key needs arg \`${name}\``);
    return typeof value === "string" ? value : JSON.stringify(value);
  });
}
var agent = async (source, arc, args, ctx) => {
  assertId(arc);
  const spec = parseAgentSource(source);
  const harness = ctx.harnesses[spec.harness];
  if (!harness) throw new Error(`agent key names an unknown harness: ${spec.harness}`);
  const cwd = needBacking("agent", ctx).location;
  const run3 = harness({ ...spec, prompt: fill(spec.prompt, arc, args) }, arc, ctx);
  const scratch = mkdtempSync(join(tmpdir(), "arc-agent-"));
  try {
    const stdout = await runCommand(`agent key failed (${spec.harness})`, {
      ...run3,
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
  const linked = (path) => lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() ? readlinkSync(path) : void 0;
  for (const name of readdirSync(target)) {
    const path = join2(target, name);
    const at = linked(path);
    if (at !== void 0 && at !== want.get(name)) unlinkSync(path);
  }
  for (const [name, path] of want) {
    const link = join2(target, name);
    if (linked(link) === path) continue;
    try {
      symlinkSync(path, link);
    } catch (error) {
      if (linked(link) !== path) throw error;
    }
  }
  return target;
}
var KeySources = class {
  keys;
  variants;
  constructor(keys, variants) {
    this.keys = keys;
    this.variants = variants;
  }
  read(key) {
    assertId(key);
    for (const root2 of [this.keys, this.variants]) {
      const folder = join2(root2, key);
      if (!existsSync2(folder)) continue;
      const name = readdirSync(folder).find((file2) => file2.startsWith("source."));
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
function resolveLocation(world, location) {
  if (location === "~" || location.startsWith("~/")) return join3(homedir(), location.slice(1));
  return isAbsolute2(location) ? location : join3(world.root, location);
}
function resolveBacking(world, backing) {
  return { ...backing, location: resolveLocation(world, backing.location) };
}
function declare(world, decls) {
  const { home } = world;
  home.transaction(() => {
    for (const [id, decl] of Object.entries(decls.backings ?? {})) {
      home.ensure(id);
      home.declareBacking(id, decl);
    }
    const keys = Object.entries(decls.keys ?? {});
    for (const [id] of keys) home.ensure(id);
    for (const [id, decl] of keys) home.declareKey(id, decl);
    for (const [id] of keys) {
      const have = home.get(id).keys;
      const add = [SOURCE, MARKDOWN].filter((k) => !have.includes(k));
      if (add.length) home.setKeys(id, [...add, ...have]);
    }
  });
}
function openWorld(options = {}) {
  const root2 = options.root ?? REPO_ROOT;
  const dataDir = resolve3(options.dataDir ?? process.env.ARC_DATA_DIR ?? join3(root2, "data"));
  const folders2 = [options.keysDir ?? process.env.ARC_KEYS_DIR ?? join3(REPO_ROOT, "keys")].flat();
  const keysDir = folders2.length === 1 ? resolve3(folders2[0]) : linkKeys(join3(dataDir, "keys"), folders2);
  const home = new Home(join3(dataDir, "home.sqlite3"));
  const world = {
    home,
    dataDir,
    keysDir,
    links: new Links(join3(dataDir, "links.sqlite3"), home),
    receipts: new Receipts(join3(dataDir, "receipts.sqlite3")),
    sources: new KeySources(keysDir, join3(dataDir, "variants")),
    root: root2,
    python: options.python ?? process.env.ARC_PYTHON ?? "python3",
    harnesses: options.harnesses ?? HARNESSES,
    agentTimeoutMs: options.agentTimeoutMs ?? 6e5,
    codeTimeoutMs: options.codeTimeoutMs
  };
  declare(world, {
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
  return world;
}
function closeWorld(world) {
  world.home.close();
  world.links.close();
  world.receipts.close();
}

// arc-object/src/core/sync.ts
function readHomeFile(path) {
  return JSON.parse(readFileSync3(path, "utf-8"));
}
function enumerate(world, population) {
  const backing = world.home.backing(population.backing);
  if (!backing) throw new Error(`not a backing: ${population.backing}`);
  const location = resolveLocation(world, backing.location);
  if (!existsSync3(location)) return [];
  if (backing.scope) {
    const db = new DatabaseSync5(location, { readOnly: true });
    try {
      return db.prepare(population.ids).all().map((r) => {
        if (r.id === void 0) throw new Error(`a population's query needs an \`id\` column: ${population.ids}`);
        return String(r.id ?? "");
      });
    } finally {
      db.close();
    }
  }
  const m = /^\*(\.[A-Za-z0-9]+)$/.exec(population.ids);
  if (!m) throw new Error(`a folder population's ids look like \`*.md\`: ${population.ids}`);
  return readdirSync2(location).filter((f) => f.endsWith(m[1])).map((f) => f.slice(0, -m[1].length)).sort();
}
function apply(world, file2) {
  const before = Object.keys(file2.keys ?? {}).map((id) => [id, world.home.key(id)]);
  declare(world, file2);
  const report = { populations: {}, arcs: 0 };
  for (const [id, was] of before) {
    const now2 = world.home.key(id);
    if (was && (was.type !== now2.type || was.backing !== now2.backing)) (report.redeclared ??= {})[id] = { was, now: now2 };
  }
  for (const [name, population] of Object.entries(file2.populations ?? {})) {
    const ids = enumerate(world, population);
    let created = 0;
    let skipped = 0;
    for (const id of ids) {
      if (!isId(id)) {
        skipped++;
        continue;
      }
      if (world.home.ensure(id)) created++;
      const have = world.home.get(id).keys;
      const add = population.keys.filter((k) => !have.includes(k));
      if (add.length) world.home.setKeys(id, [...have, ...add]);
    }
    report.populations[name] = { found: ids.length, created, skipped };
  }
  report.arcs = world.home.count();
  return report;
}
function lastSync(world) {
  const row = world.receipts.db.prepare("select report from last_sync where id = 1").get();
  return row ? JSON.parse(row.report) : null;
}
function sync(world, input) {
  let file2;
  const path = typeof input === "string" ? input : null;
  const record = (result) => {
    const report2 = JSON.stringify({ path, at: (/* @__PURE__ */ new Date()).toISOString(), selection: file2?.populations, ...result });
    world.receipts.db.prepare("insert or replace into last_sync values (1, ?)").run(report2);
  };
  let report;
  try {
    const declarations = typeof input === "string" ? readHomeFile(input) : input;
    file2 = declarations;
    report = world.home.transaction(() => apply(world, declarations));
  } catch (error) {
    record({ status: "error", error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
  record({ status: "ok", ...report });
  return report;
}

// arc-object/src/core/find.ts
function meaning(world, key) {
  if (!world.home.get(key)?.keys.includes(MARKDOWN)) return "";
  const decl = world.home.key(MARKDOWN);
  const source = world.sources.read(MARKDOWN);
  if (!decl?.backing || source === void 0) return "";
  const backing = world.home.backing(decl.backing);
  if (!backing) return "";
  const ctx = { backing: resolveBacking(world, backing), python: world.python, harnesses: world.harnesses, agentTimeoutMs: world.agentTimeoutMs };
  return String(RUNNERS.markdown(source, key, {}, ctx) ?? "");
}
function legendLine(world, key) {
  if (Object.hasOwn(BUILTIN_LINES, key)) return BUILTIN_LINES[key];
  return meaning(world, key).split("\n").map((l) => l.trim()).find(Boolean) ?? "";
}
var STOP = /* @__PURE__ */ new Set(["the", "and", "for", "with", "that", "this", "what", "which", "how", "are", "was", "its", "from", "has", "have", "one", "per", "any", "all", "into", "about", "does", "did", "arc", "arcs", "key", "keys"]);
function words(text) {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
}
function stem(w) {
  return w.replace(/(ing|ed|es|s)$/, "");
}
function find(world, args) {
  const limit = args.limit === void 0 ? 20 : args.limit;
  const offset = args.offset === void 0 ? 0 : args.offset;
  if (typeof limit !== "number" || typeof offset !== "number" || !Number.isSafeInteger(limit + offset) || !Number.isInteger(limit) || limit < 0 || offset < 0) throw new Error("limit and offset must be nonnegative integers");
  const key = typeof args.key === "string" ? args.key : void 0;
  const query = typeof args.query === "string" ? args.query : void 0;
  const about = typeof args.about === "string" ? args.about : void 0;
  if (args.view !== void 0) {
    switch (args.view) {
      case "overview":
        return overview(world);
      case "sync":
        return lastSync(world);
      case "ids":
        return world.home.list({ key, query, limit, offset });
      case "arc": {
        if (typeof args.id !== "string") throw new Error("arc view needs an id");
        const arc = arcView(world, args.id);
        if (!arc) throw new Error(`unknown arc: ${args.id}`);
        return arc;
      }
      default:
        throw new Error("unknown find view");
    }
  }
  if (about !== void 0) {
    return world.receipts.about(about, limit, offset);
  }
  if (key !== void 0) return world.home.list({ key, query, limit, offset });
  if (query === void 0) throw new Error("find takes `key`, `query` or `about`");
  const out = [];
  if (query.length) {
    for (const id of world.home.list({ query, limit: offset + limit + 1 })) if (id !== HOME_ARC) out.push({ id, match: "id" });
  }
  const wanted = [...new Set(words(query).map(stem))];
  if (wanted.length) {
    const scored = world.home.keys().map((k) => {
      const text = meaning(world, k);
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
function kindOf(world, id) {
  if (id === HOME_ARC) return "home";
  const arc = world.home.get(id);
  if (!arc) return "unknown";
  if (world.home.key(id)) return world.links.out(id, "variantOf").length ? "variant" : "key";
  if (world.home.backing(id)) return "backing";
  if (arc.keys.includes("receipt")) return "receipt";
  if (arc.keys.includes("asked")) return "conversation";
  if (arc.keys.includes("note")) return "note";
  return arc.keys.length ? "arc" : "bare arc";
}
function keyInfo(world, key) {
  const decl = world.home.key(key);
  const backing = decl?.backing && world.home.backing(decl.backing);
  const builtin = Object.hasOwn(BUILTIN_LINES, key);
  return {
    key,
    type: builtin ? "builtin" : decl?.type ?? "unknown",
    backing: decl?.backing ?? null,
    line: legendLine(world, key),
    unavailable: !builtin && world.sources.read(key) === void 0 ? "missing source" : backing && !existsSync4(resolveLocation(world, backing.location)) ? "missing backing" : null
  };
}
function overview(world) {
  const keys = [];
  const variants = [];
  for (const id of world.home.keys()) {
    const [of] = world.links.out(id, "variantOf");
    if (of) variants.push({ id, of });
    else keys.push(keyInfo(world, id));
  }
  const backings = world.home.db.prepare("select arc from backings order by arc").all().map((row) => row.arc).map((id) => {
    const b = world.home.backing(id);
    return { id, location: b.location, resolved: resolveLocation(world, b.location), scope: b.scope ?? null, keys: keys.filter((k) => k.backing === id).map((k) => k.key) };
  });
  const receipts = world.receipts.db.prepare("select id, arc, key, type, status, variant, ms, at from receipts order by seq desc limit 40").all().map((r) => ({ ...r, arc: readArc(r.arc) }));
  const conversations = world.home.list({ key: "asked" }).filter((id) => !isReceiptId(id));
  const count = (key) => world.home.db.prepare("select count(*) as n from listings where key = ?").get(key).n;
  return {
    counts: {
      arcs: world.home.count(),
      notes: count("note"),
      conversations: conversations.length,
      receipts: count("receipt"),
      keys: keys.length,
      variants: variants.length,
      backings: backings.length
    },
    keys: keys.map((k) => ({ ...k, listedBy: count(k.key) })),
    variants,
    backings,
    conversations: conversations.map((id) => ({ id, asks: world.links.in(id, "during").length })),
    receipts
  };
}
function restsOn(world, id) {
  const within = world.links.in(id, "during");
  if (!within.length || !isReceiptId(id)) return null;
  const sessions = within.filter((w) => !isReceiptId(w));
  const receipts = [...within.filter(isReceiptId), ...sessions.flatMap((s) => world.links.in(s, "during"))].flatMap((r) => world.receipts.get(r) ?? []).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1).map(({ id: id2, arc, key, status }) => ({ id: id2, arc, key, status }));
  const kept = world.receipts.keptValue(id);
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
function arcView(world, id) {
  const arc = world.home.get(id);
  if (!arc) return void 0;
  const decl = world.home.key(id);
  const backing = world.home.backing(id);
  return {
    id,
    kind: kindOf(world, id),
    keys: arc.keys.map((k) => keyInfo(world, k)),
    asKey: decl ? { ...decl, listedBy: world.home.list({ key: id, limit: 12 }), listedCount: world.home.db.prepare("select count(*) as n from listings where key = ?").get(id).n } : null,
    asBacking: backing ? { ...backing, resolved: resolveLocation(world, backing.location) } : null,
    links: world.links.around(id),
    receipt: arc.keys.includes("receipt") ? world.receipts.get(id) ?? null : null,
    restsOn: restsOn(world, id),
    asksAbout: world.receipts.countAbout(id)
  };
}

// arc-object/src/core/ask.ts
var DEEPEST = 8;
function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value).filter(([, v]) => v !== void 0);
  entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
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
function run(world, receipt, args, options, around) {
  const { arc, key } = receipt;
  const several = typeof arc !== "string";
  const arcs = [arc].flat();
  if (!arcs.length) throw new Error("an ask needs at least one arc");
  const refuse = (status, refused) => {
    receipt.status = status;
    if (several) receipt.error = `${status}: ${refused.join(", ")}`;
    return null;
  };
  const unknown = arcs.filter((id) => !world.home.has(id));
  if (unknown.length) return refuse("unknown-arc", unknown);
  const unlisted = arcs.filter((id) => !world.home.get(id).keys.includes(key));
  if (unlisted.length) return refuse("unlisted", unlisted);
  if (!args || typeof args !== "object" || Array.isArray(args)) throw new Error("args must be a JSON object");
  if (several && world.home.key(key)?.type !== "sqlite") throw new Error(`only a sqlite key takes several arcs at once: ask each one for ${key}`);
  if (key === SOURCE || key === FIND) {
    receipt.type = "builtin";
    receipt.source = BUILTIN;
    if (options.source !== void 0) throw new Error(`\`${key}\` is built in and has no variants`);
    if (key === SOURCE) return world.sources.read(arc) ?? "";
    return arc === HOME_ARC ? find(world, args) : [];
  }
  const decl = world.home.key(key);
  if (!decl) throw new Error(`listed key is not declared: ${key}`);
  const { type } = decl;
  const asks = canonical([arc, key, args]);
  if (around.some((a) => a.asks === asks)) throw new Error(`keys ask each other in a circle: ${arc} ${key}`);
  if (around.length >= DEEPEST) throw new Error(`keys ask each other more than ${DEEPEST} deep: ${arc} ${key}`);
  if (around.length && type === "agent") throw new Error(`a code key can't ask an agent key: ${key}`);
  receipt.type = type;
  const own = world.sources.read(key);
  let source = own;
  if (options.source !== void 0 && options.source !== own) {
    if (world.variants === false) throw new Error("variants disabled in this home");
    source = options.source;
    receipt.variant = mintVariant(world, key, type, decl.backing, source);
  }
  if (source === void 0) return null;
  receipt.source = fingerprint(source);
  const backing = decl.backing === void 0 ? void 0 : world.home.backing(decl.backing);
  const { root: root2, dataDir, keysDir, python, harnesses, agentTimeoutMs, codeTimeoutMs } = world;
  const ctx = {
    root: root2,
    dataDir,
    keysDir,
    python,
    harnesses,
    agentTimeoutMs,
    codeTimeoutMs,
    signal: options.signal,
    receipt: receipt.id,
    backing: backing && resolveBacking(world, backing),
    ask: inside(world, receipt, options.askId, [...around, { id: receipt.id, asks }])
  };
  return type === "sqlite" ? RUNNERS.sqlite(source, arc, args, ctx) : RUNNERS[type](source, arc, args, ctx);
}
function inside(world, outer, askId, around) {
  let n = 0;
  return async (arc, key, args, signal) => {
    if (typeof arc !== "string" || typeof key !== "string") throw new Error("ask takes an arc id and a key");
    world.home.ensure(outer.id);
    const { status, value, receipt } = await askIn(world, arc, key, args, { signal, during: outer.id, askId: askId && `${askId}/${n++}` }, around);
    if (status !== "ok" && status !== "empty") throw new Error(`${arc} ${key}: ${receipt.error ?? status}`);
    return value;
  };
}
function mintVariant(world, key, type, backing, source) {
  const id = variantId(key, source);
  world.home.transaction(() => {
    if (world.home.ensure(id)) {
      world.sources.write(id, type, source);
      world.home.declareKey(id, { type, ...backing ? { backing } : {} });
      world.home.setKeys(id, [SOURCE, "variantOf"]);
    }
  });
  world.links.link(id, "variantOf", key);
  return id;
}
function finish(world, pending, value, error, during) {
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
  if (world.receipts.append(receipt, kept)) {
    place(world, receipt, during);
    return { status: receipt.status, value, receipt };
  }
  const first = world.receipts.get(receipt.id);
  const answer2 = answered(world, first) ?? (first.output === receipt.output ? { status: first.status, value, receipt: first } : void 0);
  if (answer2) {
    place(world, first, during);
    return answer2;
  }
  const { askId: _, ...own } = receipt;
  return finish(world, { ...pending, receipt: { ...own, id: receiptId(), output: null, bytes: 0 }, kept: { ...kept, value: null } }, null, new Error(`${receipt.id} holds another answer to this ask, and its value wasn't kept`), during);
}
function answered(world, receipt) {
  const value = world.receipts.keptValue(receipt.id);
  if (value === null && receipt.output !== null) return void 0;
  return { status: receipt.status, value: value === null ? null : JSON.parse(value), receipt };
}
function isOf(first, ask2, source) {
  if (first.key !== ask2.key || first.input !== ask2.input) return false;
  if (source === void 0) return first.variant === void 0;
  return first.source === null || first.source === BUILTIN || first.source === fingerprint(source);
}
function place(world, receipt, during) {
  const linkDuring = during !== void 0 && world.home.has(during);
  world.home.transaction(() => {
    world.home.ensure(receipt.id);
    world.home.addKeys(receipt.id, linkDuring ? ["receipt", "about", "during"] : ["receipt", "about"]);
  });
  if (world.links.in(receipt.id, "during").some(isReceiptId)) world.home.addKeys(receipt.id, ["asked"]);
  for (const arc of [receipt.arc].flat()) if (world.home.has(arc)) world.links.link(receipt.id, "about", arc);
  if (linkDuring) world.links.link(receipt.id, "during", during);
}
function emptyReceipt(arc, key, args, options) {
  return {
    id: receiptId(options.askId),
    arc,
    key,
    type: null,
    source: null,
    input: fingerprint(canonical({ arc, args })),
    output: null,
    ms: 0,
    bytes: 0,
    status: "ok",
    at: "",
    ...options.askId ? { askId: options.askId } : {}
  };
}
function subjects(arc) {
  if (typeof arc === "string") return arc;
  const ids = [...new Set(arc)];
  return ids.length === 1 ? ids[0] : ids;
}
async function ask(world, arc, key, args = {}, options = {}) {
  return askIn(world, arc, key, args, options, []);
}
async function askIn(world, arc, key, args, options, around) {
  const started = performance.now();
  let receipt = emptyReceipt(subjects(arc), key, args, options);
  const first = options.askId ? world.receipts.get(receipt.id) : void 0;
  if (first && isOf(first, receipt, options.source)) {
    const answer2 = answered(world, first);
    if (answer2) {
      place(world, first, options.during);
      return answer2;
    }
  } else if (first) {
    options = { ...options, askId: void 0 };
    receipt = emptyReceipt(subjects(arc), key, args, options);
  }
  const pending = { started, receipt, kept: { args: canonical(args), value: null } };
  let value;
  try {
    value = await run(world, pending.receipt, args, options, around);
  } catch (error) {
    return finish(world, pending, null, error, options.during);
  }
  return finish(world, pending, value, void 0, options.during);
}
var askAsync = ask;

// plugin/arc/python.ts
import { execFile } from "node:child_process";
import { createHash as createHash3 } from "node:crypto";
import { existsSync as existsSync5, mkdirSync as mkdirSync5, readFileSync as readFileSync4, renameSync, rmSync as rmSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { join as join4 } from "node:path";
import { promisify } from "node:util";
var run2 = promisify(execFile);
var PYTHON = "3.14.6";
var UV = "0.11.21";
var BUILDS = {
  "darwin-arm64": ["aarch64-apple-darwin", "1f921d491ba5ffeea774eb04d6681ecee379101341cbb1500394993b541bf3f4"],
  "darwin-x64": ["x86_64-apple-darwin", "f3c8e5708a84b920c18b691214d54d2b0da6b984789caae95d47c95120cb7765"],
  "linux-arm64": ["aarch64-unknown-linux-gnu", "88e800834007cc5efd4675f166eb2a51e7e3ad19876d85fa8805a6fb5c922397"],
  "linux-x64": ["x86_64-unknown-linux-gnu", "8c88519b0ef0af9801fcdee419bbb12116bd9e6b18e162ae093c932d8b264050"]
};
async function uv(home) {
  const build = BUILDS[`${process.platform}-${process.arch}`];
  if (!build) throw new Error(`Arc runs on macOS and Linux, and this is ${process.platform} ${process.arch}`);
  const [name, sha256] = build;
  const tool = join4(home, `uv-${UV}`);
  if (existsSync5(tool)) return tool;
  const from = `https://github.com/astral-sh/uv/releases/download/${UV}/uv-${name}.tar.gz`;
  const answer2 = await fetch(from, { signal: AbortSignal.timeout(3e5) });
  if (!answer2.ok) throw new Error(`${from} answered ${answer2.status}`);
  const bytes = Buffer.from(await answer2.arrayBuffer());
  const got = createHash3("sha256").update(bytes).digest("hex");
  if (got !== sha256) throw new Error(`${from} is not the file expected: its sha256 is ${got}`);
  const archive = join4(home, "uv.tar.gz");
  writeFileSync2(archive, bytes);
  await run2("tar", ["-xzf", archive, "-C", home]);
  renameSync(join4(home, `uv-${name}`, "uv"), tool);
  rmSync2(join4(home, `uv-${name}`), { recursive: true });
  rmSync2(archive);
  return tool;
}
async function ownPython(world) {
  const wants = join4(world, "requirements.txt");
  const packages = existsSync5(wants) ? readFileSync4(wants, "utf8") : "";
  const id = createHash3("sha256").update(`${PYTHON}
${packages}`).digest("hex").slice(0, 12);
  const home = join4(world, "data", "python");
  const env = join4(home, `env-${id}`);
  const python = join4(env, "bin", "python3");
  const done = join4(env, "ready");
  if (existsSync5(done)) return python;
  mkdirSync5(home, { recursive: true });
  try {
    const tool = await uv(home);
    const options = {
      env: { ...process.env, UV_PYTHON_INSTALL_DIR: join4(home, "pythons"), UV_CACHE_DIR: join4(home, "cache") },
      timeout: 9e5,
      maxBuffer: 1 << 24
    };
    rmSync2(env, { recursive: true, force: true });
    await run2(tool, ["venv", "--no-config", "--managed-python", "--python", PYTHON, env], options);
    if (packages)
      await run2(tool, ["pip", "sync", "--no-config", "--only-binary", ":all:", "--python", python, wants], options);
    rmSync2(join4(home, "cache"), { recursive: true, force: true });
    writeFileSync2(done, "");
    return python;
  } catch (error) {
    const { stderr, message } = error;
    throw new Error(`Arc could not set up its Python. ${stderr?.trim() || message}`);
  }
}

// plugin/arc/rooms.ts
import { existsSync as existsSync6, readdirSync as readdirSync3 } from "node:fs";
import { join as join5 } from "node:path";
import { DatabaseSync as DatabaseSync6 } from "node:sqlite";
var root = (world) => join5(world.dataDir, "rooms");
var directory = (world, room) => join5(root(world), Buffer.from(room).toString("base64url"));
function entry(world, room) {
  const path = join5(directory(world, room), "desks.sqlite3");
  if (!existsSync6(path)) return;
  const db = new DatabaseSync6(path, { readOnly: true });
  try {
    if (!db.prepare("select 1 from sqlite_master where type='table' and name='revisions'").get()) return;
    const row = db.prepare("select id,name,revision,at from revisions order by revision desc limit 1").get();
    if (row) return { room, id: row.id, name: row.name, revision: row.revision, at: row.at };
  } finally {
    db.close();
  }
}
function rooms(world) {
  if (!existsSync6(root(world))) return [];
  return readdirSync3(root(world)).flatMap((name) => {
    const row = entry(world, Buffer.from(name, "base64url").toString());
    return row ? [row] : [];
  });
}

// plugin/arc/scripts.ts
import { existsSync as existsSync7, mkdirSync as mkdirSync6, readdirSync as readdirSync4, readFileSync as readFileSync5, renameSync as renameSync2, rmSync as rmSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { basename, dirname as dirname5, join as join6 } from "node:path";
import { DatabaseSync as DatabaseSync7 } from "node:sqlite";
var ARC = "scripts";
var library = (dataDir) => basename(dirname5(dataDir)) === "rooms" ? dirname5(dirname5(dataDir)) : dataDir;
var scriptFolder = (dataDir) => join6(library(dataDir), "scripts");
var file = (dataDir) => join6(library(dataDir), "scripts.sqlite3");
function approved(dataDir) {
  if (!existsSync7(file(dataDir))) return [];
  const db = new DatabaseSync7(file(dataDir), { readOnly: true });
  try {
    if (!db.prepare("select 1 from sqlite_master where name = 'decisions'").get()) return [];
    return db.prepare(
      `select d.* from decisions s join drafts d using (name, revision) where s.say = 'approve' and s.n =
				 (select max(n) from decisions where name = s.name and say in ('approve', 'off')) order by name`
    ).all();
  } finally {
    db.close();
  }
}
function writeScripts(dataDir) {
  const folder = scriptFolder(dataDir);
  const want = approved(dataDir);
  for (const name of existsSync7(folder) ? readdirSync4(folder) : [])
    if (!want.some((draft) => draft.name === name)) rmSync3(join6(folder, name), { recursive: true, force: true });
  for (const { name, source, meaning: meaning2 } of want) {
    mkdirSync6(join6(folder, name), { recursive: true });
    for (const [part, text] of [
      ["source.py", source],
      ["meaning.md", `${meaning2}
`]
    ]) {
      const path = join6(folder, name, part);
      if (existsSync7(path) && readFileSync5(path, "utf8") === text) continue;
      const next2 = join6(folder, name, `.${part}.${process.pid}`);
      writeFileSync3(next2, text);
      renameSync2(next2, path);
    }
  }
}
function listScripts(world, taken) {
  const names = approved(world.dataDir).map(({ name }) => name).filter((name) => !taken(name));
  if (names.length === 0 && !world.home.has(ARC)) return;
  declare(world, { keys: Object.fromEntries(names.map((name) => [name, { type: "code", backing: "kit.place" }])) });
  world.home.ensure(ARC);
  world.home.setKeys(ARC, names);
}
function decide(world, { name, revision, say, source, who, by }) {
  if (!["approve", "decline", "off"].includes(say)) throw new Error("Approve it, decline it or turn it off");
  const none = new Error(`There is no version ${revision} of the script ${name}`);
  if (!existsSync7(file(world.dataDir))) throw none;
  const db = new DatabaseSync7(file(world.dataDir), { timeout: 5e3 });
  try {
    db.exec("begin immediate");
    const draft = db.prepare("select * from drafts where name = ? and revision = ?").get(name, revision);
    if (!draft) throw none;
    if (say !== "off") {
      const { last } = db.prepare("select max(revision) last from drafts where name = ?").get(name);
      if (last !== revision) throw new Error("There is a newer version. Read that one first");
    }
    if (say === "approve" && source !== draft.source) throw new Error("This is not the code that was put forward");
    db.exec(`create table if not exists decisions(n integer primary key, name text, revision integer, say text,
			who text, by_name text, at text)`);
    db.prepare("insert into decisions(name, revision, say, who, by_name, at) values (?, ?, ?, ?, ?, ?)").run(
      name,
      revision,
      say,
      who,
      by,
      (/* @__PURE__ */ new Date()).toISOString()
    );
    db.exec("commit");
    return draft;
  } finally {
    db.close();
  }
}

// plugin/arc/shipped.ts
import { createHash as createHash4 } from "node:crypto";
import { createReadStream, createWriteStream, existsSync as existsSync8, mkdirSync as mkdirSync7, readFileSync as readFileSync6, renameSync as renameSync3 } from "node:fs";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { dirname as dirname6, join as join7 } from "node:path";
import { pipeline } from "node:stream/promises";
import { isDeepStrictEqual } from "node:util";
import { createGunzip } from "node:zlib";
var NOTHING = { files: {}, home: {}, packages: [] };
var read = (path, or) => existsSync8(path) ? JSON.parse(readFileSync6(path, "utf8")) : or;
var hash = (path) => createHash4("sha256").update(readFileSync6(path)).digest("hex");
var lines = (path) => existsSync8(path) ? readFileSync6(path, "utf8").split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#")) : [];
var named = (line) => line.split(/[^A-Za-z0-9._-]/, 1)[0].toLowerCase().replaceAll("_", "-");
function merge(own, was, now2) {
  const out = structuredClone(own);
  for (const section of /* @__PURE__ */ new Set([...Object.keys(was), ...Object.keys(now2)])) {
    const have = out[section] ?? {};
    out[section] = have;
    for (const [name, value] of Object.entries(was[section] ?? {}))
      if (isDeepStrictEqual(have[name], value)) delete have[name];
    for (const [name, value] of Object.entries(now2[section] ?? {})) have[name] ??= value;
  }
  return out;
}
async function install(from, place3) {
  const manifest = join7(from, "files.json");
  if (!existsSync8(manifest)) return;
  const kept = join7(place3, "data", "shipped.json");
  const was = read(kept, NOTHING);
  const now2 = {
    files: read(manifest, {}),
    home: read(join7(from, "home.json"), {}),
    packages: lines(join7(from, "requirements.txt"))
  };
  if (isDeepStrictEqual(was, now2)) return;
  mkdirSync7(join7(place3, "data"), { recursive: true });
  for (const [name, sha] of Object.entries(now2.files)) {
    const packed = name.endsWith(".gz");
    const target = join7(place3, packed ? name.slice(0, -3) : name);
    const before = was.files[name];
    if (packed) {
      if (before === sha && existsSync8(target)) continue;
      mkdirSync7(dirname6(target), { recursive: true });
      await pipeline(createReadStream(join7(from, name)), createGunzip(), createWriteStream(`${target}.part`));
      for (const beside of ["-wal", "-shm"]) await rm(`${target}${beside}`, { force: true });
      renameSync3(`${target}.part`, target);
      continue;
    }
    if (existsSync8(target) ? hash(target) !== before : before !== void 0) continue;
    if (before === sha) continue;
    mkdirSync7(dirname6(target), { recursive: true });
    await copyFile(join7(from, name), target);
  }
  for (const [name, sha] of Object.entries(was.files)) {
    if (now2.files[name]) continue;
    const target = join7(place3, name.replace(/\.gz$/, ""));
    if (name.endsWith(".gz") || existsSync8(target) && hash(target) === sha) await rm(target, { force: true });
  }
  const home = join7(place3, "home.json");
  await writeFile(home, `${JSON.stringify(merge(read(home, {}), was.home, now2.home), null, "	")}
`);
  const wants = join7(place3, "requirements.txt");
  const own = lines(wants).filter((line) => !was.packages.includes(line));
  const taken = new Set(own.map(named));
  await writeFile(wants, `${[...own, ...now2.packages.filter((line) => !taken.has(named(line)))].join("\n")}
`);
  await writeFile(kept, `${JSON.stringify(now2)}
`);
}

// plugin/arc/work.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { join as join8 } from "node:path";
import { DatabaseSync as DatabaseSync8 } from "node:sqlite";
var AT_ONCE = 4;
var DEFAULT = { arc: "work", key: "workAnswer" };
var OVER = ["done", "failed", "stopped"];
var now = () => (/* @__PURE__ */ new Date()).toISOString();
var Work = class {
  #db;
  #asks;
  /** Told of every change, with the run that changed. */
  #tell;
  #going = /* @__PURE__ */ new Map();
  #queue = [];
  constructor(world, asks, tell) {
    this.#asks = asks;
    this.#tell = tell;
    this.#db = new DatabaseSync8(join8(world.dataDir, "work.sqlite3"), { timeout: 5e3 });
    this.#db.exec(`
			pragma journal_mode = wal;
			create table if not exists runs (
				id text primary key, kind text not null, state text not null, title text not null, text text not null,
				about text, "by" text not null, who text not null, sentFrom text, arc text, key text, receipt text,
				session text, answer text, error text, at text not null, ended text
			);
			create index if not exists runs_about on runs (about);
			create table if not exists replies (
				id text primary key, about text not null, answer text, text text, "by" text not null, who text not null,
				at text not null
			);
			create index if not exists replies_about on replies (about);
		`);
    this.#db.prepare(
      `update runs set state = 'stopped', ended = ?, error = 'Arc was closed while it ran'
				where kind = 'once' and state in ('waiting', 'running')`
    ).run(now());
  }
  run(id) {
    return this.#db.prepare("select * from runs where id = ?").get(id);
  }
  /** The conversations still open. */
  lasting() {
    return this.#db.prepare("select * from runs where kind = 'lasting' order by at").all();
  }
  send(sent) {
    const text = sent.text.trim();
    if (!text) throw new Error("there is nothing to send");
    if (sent.kind === "lasting" && !sent.session) throw new Error("a lasting run needs its conversation");
    const id = `run-${randomUUID2()}`;
    const once = sent.kind === "once";
    const first = text.split("\n")[0];
    const title = sent.title?.trim() || (first.length > 80 ? `${first.slice(0, 79)}\u2026` : first);
    const run3 = {
      id,
      kind: sent.kind,
      state: once ? "waiting" : "idle",
      title,
      text,
      about: sent.about ?? null,
      by: sent.by,
      who: sent.who,
      sentFrom: sent.sentFrom ?? null,
      arc: once ? sent.arc ?? DEFAULT.arc : null,
      key: once ? sent.key ?? DEFAULT.key : null,
      // Known before it is made, so what the run asks can be watched while it works.
      receipt: once ? receiptId(id) : null,
      session: sent.session ?? null,
      answer: null,
      error: null,
      at: now(),
      ended: null
    };
    const names = Object.keys(run3);
    this.#db.prepare(
      `insert into runs (${names.map((n) => `"${n}"`).join(", ")}) values (${names.map(() => "?").join(", ")})`
    ).run(...Object.values(run3));
    if (once) {
      this.#queue.push({ id, args: { text, about: run3.about, ...sent.args } });
      this.#next();
    }
    this.#tell(run3);
    return this.run(id);
  }
  /** Where a lasting run stands, as its conversation says. */
  state(id, state) {
    if (this.run(id)?.state !== state) this.#set(id, { state });
  }
  stop(id) {
    const run3 = this.run(id);
    if (!run3) throw new Error(`there is no run ${id}`);
    const at = this.#queue.findIndex((one) => one.id === id);
    if (at >= 0) this.#queue.splice(at, 1);
    this.#going.get(id)?.abort();
    if (run3.kind === "once" && !OVER.includes(run3.state)) this.#set(id, { state: "stopped", ended: now() });
    return this.run(id);
  }
  reply(reply) {
    if (!reply.answer && !reply.text?.trim()) throw new Error("there is nothing to save");
    const made = { ...reply, id: `reply-${randomUUID2()}`, at: now() };
    this.#db.prepare(`insert into replies (id, about, answer, text, "by", who, at) values (?, ?, ?, ?, ?, ?, ?)`).run(made.id, made.about, made.answer, made.text, made.by, made.who, made.at);
    this.#tell();
    return made;
  }
  /** Takes a reply back. Only who saved it can. */
  unreply(id, who) {
    const gone = Number(this.#db.prepare("delete from replies where id = ? and who = ?").run(id, who).changes) > 0;
    if (gone) this.#tell();
    return gone;
  }
  close() {
    this.#queue.length = 0;
    for (const going of this.#going.values()) going.abort();
    this.#db.close();
  }
  #set(id, some) {
    const names = Object.keys(some);
    this.#db.prepare(`update runs set ${names.map((n) => `"${n}" = ?`).join(", ")} where id = ?`).run(...Object.values(some), id);
    this.#tell(this.run(id));
  }
  #next() {
    while (this.#going.size < AT_ONCE && this.#queue.length > 0) {
      const { id, args } = this.#queue.shift();
      const stop = new AbortController();
      this.#going.set(id, stop);
      void this.#work(id, args, stop.signal).finally(() => {
        this.#going.delete(id);
        if (this.#db.isOpen) this.#next();
      });
    }
  }
  async #work(id, args, signal) {
    this.#set(id, { state: "running" });
    let end;
    try {
      const { status, value, error } = await this.#asks(this.run(id), args, signal);
      const fine = status === "ok" || status === "empty";
      const answer2 = value === null ? null : typeof value === "string" ? value : JSON.stringify(value);
      end = fine ? { state: "done", answer: answer2 } : { state: "failed", error: error ?? status };
    } catch (problem) {
      end = { state: "failed", error: problem instanceof Error ? problem.message : String(problem) };
    }
    if (signal.aborted || !this.#db.isOpen) return;
    this.#set(id, { ...end, ended: now() });
  }
};

// plugin/arc/world.ts
import {
  existsSync as existsSync9,
  lstatSync as lstatSync2,
  mkdirSync as mkdirSync8,
  readdirSync as readdirSync5,
  readFileSync as readFileSync7,
  readlinkSync as readlinkSync2,
  symlinkSync as symlinkSync2,
  unlinkSync as unlinkSync2
} from "node:fs";
import { tmpdir as tmpdir2 } from "node:os";
import { dirname as dirname7, extname, join as join9, resolve as resolve4 } from "node:path";
import { fileURLToPath as fileURLToPath2 } from "node:url";
var ROOT = resolve4(dirname7(fileURLToPath2(new URL("world.ts", import.meta.url).href)), "..");
var place2 = () => process.env.ARC_WORLD ? resolve4(process.env.ARC_WORLD) : ROOT;
function gather(target, want) {
  mkdirSync8(target, { recursive: true });
  for (const name of readdirSync5(target)) {
    const path = join9(target, name);
    if (lstatSync2(path).isSymbolicLink() && readlinkSync2(path) !== want.get(name)) unlinkSync2(path);
  }
  for (const [name, path] of want) if (!existsSync9(join9(target, name))) symlinkSync2(path, join9(target, name));
  return target;
}
var folders = () => /* @__PURE__ */ new Set([join9(place2(), "keys"), join9(ROOT, "keys"), join9(REPO_ROOT, "keys")]);
var shipped = (name) => [...folders()].some((folder) => existsSync9(join9(folder, name)));
function linkKeys2(dataDir) {
  const want = /* @__PURE__ */ new Map();
  for (const from of [...folders(), scriptFolder(dataDir)])
    for (const name of existsSync9(from) ? readdirSync5(from) : [])
      if (!want.has(name)) want.set(name, join9(from, name));
  return gather(join9(dataDir, "keys"), want);
}
function syncScripts(world) {
  writeScripts(world.dataDir);
  linkKeys2(world.dataDir);
  listScripts(world, shipped);
}
function linkKit(target, own, each) {
  const want = new Map(readdirSync5(join9(ROOT, "kit", own)).map((name) => [name, join9(ROOT, "kit", own, name)]));
  for (const folder of ["components", "kit/designs"])
    for (const name of readdirSync5(join9(ROOT, folder))) {
      const file2 = join9(ROOT, folder, name, each);
      if (existsSync9(file2)) want.set(`kit.${name}${extname(each)}`, file2);
    }
  return gather(target, want);
}
function open(dataDir = process.env.ARC_DATA_DIR ?? join9(place2(), place2() === ROOT ? "../data" : "data")) {
  process.env.ARC_NODE = process.execPath;
  const built = join9(ROOT, "kit/tool.mjs");
  process.env.ARC_KIT_TOOL = existsSync9(built) ? built : join9(ROOT, "kit/tool.ts");
  process.env.NODE_COMPILE_CACHE ??= join9(tmpdir2(), "arc-roam-compiled");
  return openWorld({ root: place2(), dataDir, keysDir: linkKeys2(dataDir), codeTimeoutMs: 12e4 });
}
function refuseClash(kit, own) {
  const folder = (name) => place2() !== ROOT && existsSync9(join9(place2(), "keys", name));
  const taken = [
    ...Object.keys(kit.keys ?? {}).filter((name) => own.keys?.[name] || folder(name)),
    ...Object.keys(kit.backings ?? {}).filter((name) => own.backings?.[name])
  ];
  if (taken.length > 0)
    throw new Error(`the kit already uses the name ${taken.join(", ")}: call this world's own something else`);
}
function named2(world) {
  const file2 = join9(place2(), "arcs.json");
  if (!existsSync9(file2)) return;
  const { arcs = {}, links = [] } = JSON.parse(readFileSync7(file2, "utf8"));
  world.home.transaction(() => {
    for (const id of Object.keys(arcs)) world.home.ensure(id);
    for (const [id, keys] of Object.entries(arcs)) world.home.addKeys(id, keys);
  });
  for (const [from, kind, to] of links) world.links.link(from, kind, to);
}
function syncRoam(world, file2, library2 = world.dataDir) {
  const kit = readHomeFile(join9(ROOT, "kit/home.json"));
  kit.backings = {
    ...kit.backings,
    "kit.arcs": { location: linkKit(join9(world.dataDir, "kit/arcs"), "arcs", "guide.md") },
    "kit.examples": { location: linkKit(join9(world.dataDir, "kit/examples"), "examples", "example.json") },
    "kit.work": { location: world.dataDir },
    "kit.library": { location: library2 },
    "kit.workRows": { location: join9(world.dataDir, "work.sqlite3"), scope: { runs: "arc" } }
  };
  const own = file2 ?? process.env.ARC_HOME_FILE ?? join9(place2(), "home.json");
  refuseClash(kit, readHomeFile(own));
  const first = sync(world, kit);
  world.home.setKeys("kit", [
    "kitGuide",
    "choose",
    "compose",
    "catalogue",
    "desks",
    "saveDesk",
    "library",
    "publishDesk",
    "shared",
    "receipts",
    "setups",
    "saveSetup",
    "focus",
    "present",
    "check",
    "look",
    "world",
    "sidebar",
    "scripts",
    "proposeScript"
  ]);
  for (const name of readdirSync5(join9(ROOT, "kit/designs"))) {
    if (name.startsWith("template.") && existsSync9(join9(ROOT, "kit/designs", name, "data.ts")))
      world.home.addKeys(`kit.${name}`, ["illustrate"]);
  }
  world.home.ensure("work");
  world.home.addKeys("work", ["workRuns", "workAsks", "workReplies", "workTable", "workAnswer"]);
  const second = sync(world, own);
  named2(world);
  syncScripts(world);
  const redeclared = { ...first.redeclared, ...second.redeclared };
  return {
    arcs: second.arcs,
    populations: { ...first.populations, ...second.populations },
    ...Object.keys(redeclared).length > 0 && { redeclared }
  };
}

// plugin/arc/serve.ts
var MAX_NEXT = 200;
function next(world, value) {
  const out = {};
  let n = 0;
  const visit = (v) => {
    if (n >= MAX_NEXT) return;
    if (typeof v === "string") {
      if (Object.hasOwn(out, v) || !isId(v)) return;
      const arc = world.home.get(v);
      if (arc) {
        out[v] = arc.keys;
        n++;
      }
    } else if (v && typeof v === "object") Object.values(v).forEach(visit);
  };
  visit(value);
  return out;
}
function show(world, id) {
  const row = world.receipts.db.prepare("select * from receipts where id = ?").get(id);
  if (!row) throw new Error(`unknown receipt: ${id}`);
  const value = row.value === null ? null : JSON.parse(row.value);
  const subject = world.home.get(row.arc);
  return {
    receipt: id,
    arc: row.arc,
    key: row.key,
    line: legendLine(world, row.key),
    args: row.args === null ? null : JSON.parse(row.args),
    status: row.status,
    value,
    error: row.error,
    at: row.at,
    ms: row.ms,
    variant: row.variant,
    askedBy: world.links.out(id, "askedBy")[0] ?? null,
    next: { ...subject ? { [subject.id]: subject.keys } : {}, ...next(world, value) }
  };
}
function refuseUnconfined(world, key, source) {
  if (source !== void 0 && world.home.key(key)?.type !== "sqlite")
    throw new Error(`only a sqlite key takes your own source here: ${key}`);
}
async function asked(world, arc, key, args, source, caller) {
  refuseUnconfined(world, key, source);
  const { who, session, askId, signal } = caller;
  world.home.transaction(() => {
    world.home.ensure(who);
    if (session && world.home.ensure(session)) world.home.setKeys(session, ["asked"]);
  });
  const { receipt } = await askAsync(world, arc, key, args, { source, askId, signal, during: session });
  world.home.transaction(() => {
    const have = world.home.get(receipt.id).keys;
    if (!have.includes("askedBy")) world.home.setKeys(receipt.id, [...have, "askedBy"]);
  });
  world.links.link(receipt.id, "askedBy", who);
  return show(world, receipt.id);
}
var openWork = (world, tell) => new Work(
  world,
  async ({ id, arc, key, who }, args, signal) => asked(world, arc, key, args, void 0, { who, askId: id, signal }),
  tell
);
async function answer(world, r, work) {
  if (r.do === "rooms") return rooms(world);
  if (r.do === "room") return entry(world, r.room) ?? null;
  if (r.do === "decide") {
    const { name, say } = r.decision;
    if (say === "approve" && shipped(name)) throw new Error(`There is a key called ${name} already`);
    const draft = decide(world, r.decision);
    syncScripts(world);
    return draft;
  }
  if (!r.room) return answered2(world, r, work);
  const desk = entry(world, r.room);
  if (!r.creating && !desk) throw new Error("Unknown desk session");
  if (r.key === "saveDesk" && desk && r.args?.id !== desk.id) throw new Error("Use the desk in this session");
  const scoped = openServed(directory(world, r.room), world.dataDir);
  try {
    const result = await answered2(scoped, r, void 0);
    return { ...result, room: r.room };
  } finally {
    closeWorld(scoped);
  }
}
var CHANGES = ["present", "saveDesk", "publishDesk", "saveSetup", "proposeScript"];
var deskChange = (key) => CHANGES.includes(key ?? "");
var signed = (key) => deskChange(key) && key !== "saveDesk";
async function answered2(world, r, work) {
  const at = () => {
    if (!work) throw new Error("nothing can be sent from here");
    return work;
  };
  switch (r.do) {
    case "send":
      if (r.sent.kind === "once" && deskChange(r.sent.key)) throw new Error("Cannot send a desk change as a run");
      if (r.sent.kind === "once" && process.env.ARC_RELEASED)
        throw new Error(
          "One-off runs are not in this version of Arc. Start a conversation instead: it uses your model."
        );
      return at().send(r.sent);
    case "stop":
      return at().stop(r.run);
    case "run":
      return at().run(r.run) ?? null;
    case "lasting":
      return at().lasting();
    case "state":
      return at().state(r.run, r.state) ?? null;
    case "reply":
      return at().reply(r.reply);
    case "unreply":
      return at().unreply(r.run, r.who);
    case "ask":
      return asked(
        world,
        r.arc,
        // The kit's `receipts` was called `evidence`, a name a world may want for its own. The composer still asks for it.
        r.arc === "kit" && r.key === "evidence" ? "receipts" : r.key,
        signed(r.key) ? { ...r.args, who: r.who, by: r.by ?? r.who } : r.args ?? {},
        r.source,
        r
      );
    case "show":
      return show(world, r.receipt);
    case "again": {
      const was = show(world, r.receipt);
      if (deskChange(was.key)) throw new Error("Cannot replay a desk change");
      const source = was.variant ? world.sources.read(was.variant) : void 0;
      return asked(world, was.arc, was.key, was.args ?? {}, source, r);
    }
    default:
      throw new Error(`unknown request: ${r.do}`);
  }
}
function openServed(dataDir, library2) {
  const world = open(dataDir);
  declare(world, {
    keys: { asked: { type: "graph", backing: "links" }, askedBy: { type: "graph", backing: "links" } }
  });
  syncRoam(world, void 0, library2);
  return world;
}
async function prepare(place3) {
  for (const folder of ["keys", "pages"]) mkdirSync9(join10(place3, folder), { recursive: true });
  const home = join10(place3, "home.json");
  if (!existsSync10(home)) writeFileSync4(home, '{ "backings": {}, "keys": {}, "populations": {} }\n');
  await install(join10(ROOT, "credit"), place3);
  process.env.ARC_PYTHON ??= await ownPython(place3);
}
async function sample(world, place3) {
  const made = join10(place3, "data", "sampled");
  if (existsSync10(made)) return;
  const garden = { id: "sample", name: "Sample: garden", base: 0, template: "kit.template.garden" };
  const { status } = await asked(world, "kit", "saveDesk", garden, void 0, { who: "server" });
  if (status === "ok") writeFileSync4(made, "");
}
if (import.meta.main) {
  process.env.ARC_SERVED = "1";
  const place3 = process.env.ARC_RELEASED ? process.env.ARC_WORLD : void 0;
  if (place3) await prepare(place3);
  const world = openServed();
  if (place3) await sample(world, place3);
  const write = (line) => process.stdout.write(`${JSON.stringify(line)}
`);
  const work = openWork(world, (run3) => write({ changed: run3 ?? null }));
  const lines2 = createInterface2({ input: process.stdin });
  lines2.on("line", async (line) => {
    const r = JSON.parse(line);
    let out;
    try {
      const ok = await answer(world, r, work);
      if (r.do === "decide" || r.do === "ask" && deskChange(r.key) && ok.status === "ok")
        write({ changed: null });
      out = { n: r.n, ok };
    } catch (error) {
      out = { n: r.n, error: error instanceof Error ? error.message : String(error) };
    }
    write(out);
  });
  lines2.on("close", () => {
    work.close();
    closeWorld(world);
    process.exit(0);
  });
}
export {
  answer,
  asked,
  openServed,
  openWork,
  show
};
