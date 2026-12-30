// tests/e2e/pack.test.mjs
// Prueba de empaquetado e instalación de kiro-radar como paquete.

import assert from "node:assert/strict";
import { exec, execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { once } from "node:events";
import { mkdtemp, rm, writeFile, readdir, mkdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);

const rootDir = resolve(import.meta.dirname, "..", "..");
const excellentFixture = resolve(rootDir, "fixtures", "excellent");

test("pack: npm pack + install + bin + mcp + contenido", async (t) => {
  const tmpRoot = await mkdtemp(join(tmpdir(), "kiro-radar-pack-test-"));
  t.after(async () => {
    await rm(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  });

  // npm pack
  const { stdout } = await execAsync(`npm pack --pack-destination "${tmpRoot}"`, { cwd: rootDir, timeout: 180000 });
  const tgzFiles = await readdir(tmpRoot);
  const tgzFile = tgzFiles.find((f) => f.endsWith(".tgz"));
  assert.ok(tgzFile, "No se generó .tgz");
  assert.ok(stdout.includes(tgzFile), "La salida de npm pack no contiene el nombre del .tgz");

  const tgzPath = join(tmpRoot, tgzFile);

  // npm install del .tgz una vez en tmpRoot/app
  const appDir = join(tmpRoot, "app");
  await mkdir(appDir, { recursive: true });
  await writeFile(join(appDir, "package.json"), '{"name":"test-app","version":"1.0.0","type":"module"}');
  await execAsync(`npm install "${tgzPath}"`, { cwd: appDir, timeout: 180000 });

  // bin instalado escanea excellent fixture
  await t.test("bin escanea excellent fixture", async () => {
    const binPath = join(appDir, "node_modules", "kiro-radar", "packages", "cli", "bin.mjs");
    const { stdout } = await execFileAsync(process.execPath, [binPath, "scan", excellentFixture, "--json"], { timeout: 30000 });
    const result = JSON.parse(stdout);
    assert.equal(typeof result.totalScore, "number", "totalScore no es número");
    assert.ok(result.totalScore > 0, "totalScore no es > 0");
  });

  // npx --no-install kiro-radar scan
  await t.test("npx --no-install funciona", async () => {
    const { stdout } = await execAsync(`npx --no-install kiro-radar scan "${excellentFixture}" --json`, { cwd: appDir, timeout: 30000 });
    const result = JSON.parse(stdout);
    assert.equal(typeof result.totalScore, "number", "totalScore no es número");
    assert.ok(result.totalScore > 0, "totalScore no es > 0");
  });

  // MCP: initialize + tools/list
  await t.test("MCP responde initialize y tools/list", async () => {
    const serverPath = join(appDir, "node_modules", "kiro-radar", "packages", "mcp", "server.mjs");
    const proc = spawn(process.execPath, [serverPath], { timeout: 15000 });

    const closed = once(proc, "close");
    proc.stdout.setEncoding("utf8");

    const messages = new Map();
    let buffer = "";

    proc.stdout.on("data", (data) => {
      buffer += data;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const msg = JSON.parse(trimmed);
          if (msg.jsonrpc === "2.0" && msg.id !== undefined) {
            messages.set(msg.id, msg);
          }
        } catch {
          // Ignorar líneas no JSON
        }
      }
    });

    proc.stderr.setEncoding("utf8");
    proc.stderr.on("data", () => {
      // Ignorar stderr
    });

    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "0" } } }) + "\n");
    proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) + "\n");
    proc.stdin.end();

    await closed;

    const initResult = messages.get(1);
    assert.ok(initResult, "No se recibió respuesta al initialize");
    assert.equal(initResult.result?.protocolVersion, "2025-06-18", "protocolVersion incorrecto");

    const toolsResult = messages.get(2);
    assert.ok(toolsResult, "No se recibió respuesta a tools/list");
    assert.ok(Array.isArray(toolsResult.result?.tools), "tools.result.tools no es array");
    const toolNames = toolsResult.result.tools.map((t) => t.name);
    assert.ok(toolNames.includes("scan_repository"), "tools/list no incluye scan_repository");
    assert.ok(toolNames.includes("next_moves"), "tools/list no incluye next_moves");
  });

  // Contenido del paquete instalado
  await t.test("contenido del paquete instalado", async () => {
    const nodeModulesDir = join(appDir, "node_modules", "kiro-radar");
    const files = await readdir(nodeModulesDir, { recursive: true });
    const normalizedFiles = files.map((f) => f.replace(/\\/g, "/"));

    for (const file of normalizedFiles) {
      assert.ok(!file.endsWith(".ts"), `Se encontró archivo .ts en node_modules/kiro-radar: ${file}`);
      assert.ok(
        !file.startsWith("docs/") && !file.startsWith("fixtures/") && !file.startsWith(".kiro/") && !file.startsWith("scripts/") && !file.startsWith("tests/"),
        `Se encontró carpeta prohibida en node_modules/kiro-radar: ${file}`
      );
    }
  });
});
