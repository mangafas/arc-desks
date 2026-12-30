/**
 * The Python a released copy runs its code keys with, as the computer may have none: a pinned one, fetched by a pinned uv
 * that is checked before it runs, all in one folder of the world's data. Nothing of the computer's own Python is used or
 * changed. A world that needs packages lists them, pinned, in `requirements.txt` beside its `home.json`.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const PYTHON = "3.14.6";
const UV = "0.11.21";
/** By `process.platform-process.arch`: the build, and the sha256 its makers give for it. */
const BUILDS: Record<string, readonly [name: string, sha256: string]> = {
	"darwin-arm64": ["aarch64-apple-darwin", "1f921d491ba5ffeea774eb04d6681ecee379101341cbb1500394993b541bf3f4"],
	"darwin-x64": ["x86_64-apple-darwin", "f3c8e5708a84b920c18b691214d54d2b0da6b984789caae95d47c95120cb7765"],
	"linux-arm64": ["aarch64-unknown-linux-gnu", "88e800834007cc5efd4675f166eb2a51e7e3ad19876d85fa8805a6fb5c922397"],
	"linux-x64": ["x86_64-unknown-linux-gnu", "8c88519b0ef0af9801fcdee419bbb12116bd9e6b18e162ae093c932d8b264050"],
};

async function uv(home: string): Promise<string> {
	const build = BUILDS[`${process.platform}-${process.arch}`];
	if (!build) throw new Error(`Arc runs on macOS and Linux, and this is ${process.platform} ${process.arch}`);
	const [name, sha256] = build;
	const tool = join(home, `uv-${UV}`);
	if (existsSync(tool)) return tool;
	const from = `https://github.com/astral-sh/uv/releases/download/${UV}/uv-${name}.tar.gz`;
	const answer = await fetch(from, { signal: AbortSignal.timeout(300_000) });
	if (!answer.ok) throw new Error(`${from} answered ${answer.status}`);
	const bytes = Buffer.from(await answer.arrayBuffer());
	const got = createHash("sha256").update(bytes).digest("hex");
	if (got !== sha256) throw new Error(`${from} is not the file expected: its sha256 is ${got}`);
	const archive = join(home, "uv.tar.gz");
	writeFileSync(archive, bytes);
	await run("tar", ["-xzf", archive, "-C", home]);
	renameSync(join(home, `uv-${name}`, "uv"), tool);
	rmSync(join(home, `uv-${name}`), { recursive: true });
	rmSync(archive);
	return tool;
}

/** The path of the world's Python, made if it isn't there yet or its packages changed. */
export async function ownPython(world: string): Promise<string> {
	const wants = join(world, "requirements.txt");
	const packages = existsSync(wants) ? readFileSync(wants, "utf8") : "";
	const id = createHash("sha256").update(`${PYTHON}\n${packages}`).digest("hex").slice(0, 12);
	const home = join(world, "data", "python");
	const env = join(home, `env-${id}`);
	const python = join(env, "bin", "python3");
	const done = join(env, "ready");
	if (existsSync(done)) return python;
	mkdirSync(home, { recursive: true });
	try {
		const tool = await uv(home);
		const options = {
			env: { ...process.env, UV_PYTHON_INSTALL_DIR: join(home, "pythons"), UV_CACHE_DIR: join(home, "cache") },
			timeout: 900_000,
			maxBuffer: 1 << 24,
		};
		rmSync(env, { recursive: true, force: true }); // one that stopped halfway
		await run(tool, ["venv", "--no-config", "--managed-python", "--python", PYTHON, env], options);
		if (packages)
			await run(tool, ["pip", "sync", "--no-config", "--only-binary", ":all:", "--python", python, wants], options);
		rmSync(join(home, "cache"), { recursive: true, force: true });
		writeFileSync(done, "");
		return python;
	} catch (error) {
		const { stderr, message } = error as Error & { stderr?: string };
		throw new Error(`Arc could not set up its Python. ${stderr?.trim() || message}`);
	}
}
