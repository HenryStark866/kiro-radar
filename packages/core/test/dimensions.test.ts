// packages/core/test/dimensions.test.ts
// Tests por fixture + safe-fs con node:test y node:assert

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as path from "node:path";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import { fileURLToPath } from "node:url";

import { scanRepository } from "../src/index.ts";
import { readAllFiles, validateRoot } from "../src/safe-fs.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(__dirname, "../../../fixtures");

// ── Fixtures ──────────────────────────────────────────────────────────────────

describe("fixture: excellent", () => {
  test("totalScore >= 80", async () => {
    const r = await scanRepository(path.join(FIXTURES, "excellent"));
    assert.ok(r.totalScore >= 80, `expected >= 80, got ${r.totalScore}. Dims: ${r.dimensions.map(d => `${d.name}:${d.score}`).join(", ")}`);
  });

  test("exactly 10 dimensions", async () => {
    const r = await scanRepository(path.join(FIXTURES, "excellent"));
    assert.strictEqual(r.dimensions.length, 10);
  });

  test("topMoves has 3 entries", async () => {
    const r = await scanRepository(path.join(FIXTURES, "excellent"));
    assert.strictEqual(r.topMoves.length, 3);
  });

  test("totalScore equals sum of dimensions", async () => {
    const r = await scanRepository(path.join(FIXTURES, "excellent"));
    const sum = r.dimensions.reduce((s, d) => s + d.score, 0);
    assert.strictEqual(r.totalScore, sum);
  });
});

describe("fixture: minimal", () => {
  test("totalScore >= 20 and < 80", async () => {
    const r = await scanRepository(path.join(FIXTURES, "minimal"));
    assert.ok(r.totalScore >= 20, `expected >= 20, got ${r.totalScore}. Dims: ${r.dimensions.map(d => `${d.name}:${d.score}`).join(", ")}`);
    assert.ok(r.totalScore < 80, `expected < 80, got ${r.totalScore}`);
  });
});

describe("fixture: trap", () => {
  test("totalScore <= 20", async () => {
    const r = await scanRepository(path.join(FIXTURES, "trap"));
    assert.ok(r.totalScore <= 20, `expected <= 20, got ${r.totalScore}. Dims: ${r.dimensions.map(d => `${d.name}:${d.score}`).join(", ")}`);
  });

  test("no dimension >= 4 in trap", async () => {
    const r = await scanRepository(path.join(FIXTURES, "trap"));
    for (const dim of r.dimensions) {
      assert.ok(dim.score < 4, `dimension ${dim.name} scored ${dim.score}, expected < 4`);
    }
  });
});

// ── safe-fs ───────────────────────────────────────────────────────────────────

describe("safe-fs", () => {
  test("rejects non-existent root", async () => {
    await assert.rejects(() => validateRoot("/non/existent/path/xyz"), /válido/);
  });

  test("strips BOM from UTF-8 files", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-bom-"));
    try {
      // Write file with BOM (EF BB BF)
      const bom = Buffer.from([0xef, 0xbb, 0xbf]);
      const content = Buffer.from("hello world");
      await fs.writeFile(path.join(tmp, "bom.txt"), Buffer.concat([bom, content]));
      const warnings: string[] = [];
      const files = await readAllFiles(tmp, warnings);
      const f = files.find(f => f.path.endsWith("bom.txt"));
      assert.ok(f, "file not found");
      assert.strictEqual(f!.content, "hello world");
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("marks binary files as isBinary and content null", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-bin-"));
    try {
      // Buffer with null byte → binary
      const buf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x0d, 0x0a]);
      await fs.writeFile(path.join(tmp, "image.png"), buf);
      const warnings: string[] = [];
      const files = await readAllFiles(tmp, warnings);
      const f = files.find(f => f.path.endsWith("image.png"));
      assert.ok(f, "binary file not found");
      assert.strictEqual(f!.isBinary, true);
      assert.strictEqual(f!.content, null);
      assert.ok(warnings.some(w => w.includes("binario")), "expected binary warning");
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("warns on file > 1 MiB", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-large-"));
    try {
      // Create a 1.1 MiB text file
      const bigContent = "a".repeat(1024 * 1024 + 1024);
      await fs.writeFile(path.join(tmp, "large.txt"), bigContent, "utf8");
      const warnings: string[] = [];
      await readAllFiles(tmp, warnings);
      assert.ok(warnings.some(w => w.includes("MiB") || w.includes("truncad")), "expected size warning");
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("path traversal: symlink outside root is ignored with warning", async () => {
    // Only test on platforms where symlinks work without admin
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "kiro-sym-"));
    try {
      // Create a symlink pointing outside the tmp dir
      const linkPath = path.join(tmp, "escape.txt");
      try {
        await fs.symlink(os.tmpdir(), linkPath);
      } catch {
        // symlinks may require admin on Windows — skip
        return;
      }
      const warnings: string[] = [];
      const files = await readAllFiles(tmp, warnings);
      const found = files.find(f => f.path.includes("escape"));
      // Either ignored entirely or recorded as symlink with no content
      if (found) {
        assert.strictEqual(found.isSymlink, true);
        assert.strictEqual(found.content, null);
      }
      assert.ok(warnings.some(w => w.includes("simbólico") || w.includes("symlink") || w.includes("fuera")), "expected symlink warning");
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("determinism: same root same output", async () => {
    const r1 = await scanRepository(path.join(FIXTURES, "excellent"));
    const r2 = await scanRepository(path.join(FIXTURES, "excellent"));
    assert.strictEqual(JSON.stringify(r1), JSON.stringify(r2));
  });

  test("dimensions sorted alphabetically", async () => {
    const r = await scanRepository(path.join(FIXTURES, "excellent"));
    const names = r.dimensions.map(d => d.name);
    const sorted = [...names].sort();
    assert.deepStrictEqual(names, sorted);
  });

  test("error report when root does not exist", async () => {
    const r = await scanRepository("/totally/missing/path");
    assert.ok(r.error, "expected error field");
    assert.strictEqual(r.totalScore, 0);
  });
});

// ── Autoescaneo del repo raíz ─────────────────────────────────────────────────
// C4: garantiza que el repo real siga puntuando bien en hooks y protection
// (evita que cambios en el esquema de hooks vuelvan a romper el puntaje)

describe("self-scan: repo raíz", () => {
  const REPO_ROOT = path.join(__dirname, "../../../");

  test("hooks >= 6 (trigger real de Kiro detectado)", async () => {
    const r = await scanRepository(REPO_ROOT);
    const hooks = r.dimensions.find(d => d.name === "hooks");
    assert.ok(hooks, "dimensión hooks no encontrada");
    assert.ok(hooks.score >= 6,
      `hooks=${hooks.score}, expected >=6. Evidence: ${hooks.evidence.join("; ")}`);
  });

  test("protection >= 6 (.kiroignore + hook bloqueante)", async () => {
    const r = await scanRepository(REPO_ROOT);
    const prot = r.dimensions.find(d => d.name === "protection");
    assert.ok(prot, "dimensión protection no encontrada");
    assert.ok(prot.score >= 6,
      `protection=${prot.score}, expected >=6. Evidence: ${prot.evidence.join("; ")}`);
  });
});

// ── Powers dimension ──────────────────────────────────────────────────────────
// C5: garantiza que el nuevo formato plugin.json + componentes funcione correctamente

describe("powers", () => {
  const tmpBase = path.join(os.tmpdir(), "kiro-powers-");

  // Helper to create a temp folder with files and scan it
  async function scanPowerFolder(files: { path: string; content: string }[]): Promise<number> {
    const tmp = await fs.mkdtemp(tmpBase);
    try {
      // Create all files
      for (const f of files) {
        const fullPath = path.join(tmp, f.path);
        const dir = path.dirname(fullPath);
        await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(fullPath, f.content, "utf8");
      }
      const r = await scanRepository(tmp);
      return r.dimensions.find(d => d.name === "powers")!.score;
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  }

  test("sin power/ = 0", async () => {
    const score = await scanPowerFolder([]);
    assert.strictEqual(score, 0, "expected 0 when no power folder exists");
  });

  test("solo package.json + README = 0", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/package.json", content: '{"name": "my-power", "version": "1.0.0"}' },
      { path: "power/my-power/README.md", content: "# My Power\n\nDescription here." },
    ]);
    assert.strictEqual(score, 0, "expected 0 when only package.json and README exist");
  });

  test("plugin.json {} = 0", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: "{}" },
    ]);
    assert.strictEqual(score, 0, "expected 0 when plugin.json is empty object");
  });

  test("plugin.json null = 0 sin excepción", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: "null" },
    ]);
    assert.strictEqual(score, 0, "expected 0 when plugin.json is null");
  });

  test("plugin.json keywords como string = 0 sin excepción", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: '{"name": "test", "version": "1.0.0", "description": "test", "author": "author", "keywords": "not-array"}' },
    ]);
    assert.strictEqual(score, 0, "expected 0 when keywords is not an array");
  });

  test("plugin.json JSON inválido = 0 con warning, sin excepción", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: '{"name": "test", invalid json' },
    ]);
    assert.strictEqual(score, 0, "expected 0 when plugin.json is invalid JSON");
  });

  test("manifiesto básico con author string = 6", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: "Author Name",
        keywords: ["test", "power"]
      }) },
    ]);
    assert.strictEqual(score, 6, "expected 6 for basic valid plugin.json with author as string");
  });

  test("POWER.md real = 6", async () => {
    const content = `# My Power

Este es un Power instalable para Kiro.

## Qué hace

Mide qué tan bien un repositorio usa Kiro.

## Instalación

kiro power install my-power
`.trim();
    const score = await scanPowerFolder([
      { path: "power/my-power/POWER.md", content },
    ]);
    assert.strictEqual(score, 6, "expected 6 for POWER.md with real content");
  });

  test("basic + mcp.json = 8", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: "Author Name",
        keywords: ["test", "power"]
      }) },
      { path: "power/my-power/mcp.json", content: JSON.stringify({
        mcpServers: {
          "my-power": {
            command: "node",
            args: ["server.mjs"]
          }
        }
      }) },
    ]);
    assert.strictEqual(score, 8, "expected 8 for basic plugin.json + valid mcp.json");
  });

  test("basic + skills/<skill>/SKILL.md = 8", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: "Author Name",
        keywords: ["test", "power"]
      }) },
      { path: "power/my-power/skills/my-power/SKILL.md", content: `---
name: my-power
description: This is a test power that measures Kiro usage in 10 dimensions and provides actionable feedback for improvement.
---

# My Power Skill

Guía para usar el Power instalable.
`.trim() },
    ]);
    assert.strictEqual(score, 8, "expected 8 for basic plugin.json + skills/<skill>/SKILL.md");
  });

  test("oficial + skill valida = 10", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: { name: "Author Name" },
        keywords: ["test", "power", "kiro"]
      }) },
      { path: "power/my-power/skills/my-power/SKILL.md", content: `---
name: my-power
description: This is a test power that measures Kiro usage in 10 dimensions and provides actionable feedback for improvement.
---

# My Power Skill

Guía para usar el Power instalable.
`.trim() },
    ]);
    assert.strictEqual(score, 10, "expected 10 for official plugin.json + valid SKILL.md");
  });

  test("oficial + mcp.json = 10", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: { name: "Author Name" },
        keywords: ["test", "power", "kiro"]
      }) },
      { path: "power/my-power/mcp.json", content: JSON.stringify({
        mcpServers: {
          "my-power": {
            command: "node",
            args: ["server.mjs"]
          }
        }
      }) },
    ]);
    assert.strictEqual(score, 10, "expected 10 for official plugin.json + valid mcp.json");
  });

  test("oficial sin componente = 6", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: { name: "Author Name" },
        keywords: ["test", "power", "kiro"]
      }) },
    ]);
    assert.strictEqual(score, 6, "expected 6 for official plugin.json without component");
  });

  test("SKILL.md con name distinto a la carpeta no cuenta", async () => {
    const score = await scanPowerFolder([
      { path: "power/my-power/plugin.json", content: JSON.stringify({
        "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        name: "my-power",
        version: "1.0.0",
        description: "Test power",
        author: { name: "Author Name" },
        keywords: ["test", "power", "kiro"]
      }) },
      { path: "power/my-power/skills/my-power/SKILL.md", content: `---
name: wrong-name
description: This is a test power that measures Kiro usage in 10 dimensions and provides actionable feedback for improvement.
---

# Wrong Name Skill
`.trim() },
    ]);
    assert.strictEqual(score, 6, "expected 6 when SKILL.md name does not match folder name");
  });

  test("nextMove.description con 6 incluye 'mcp.json'", async () => {
    const tmp = await fs.mkdtemp(tmpBase);
    try {
      await fs.mkdir(path.join(tmp, "power/my-power"), { recursive: true });
      await fs.writeFile(
        path.join(tmp, "power/my-power/plugin.json"),
        JSON.stringify({
          name: "my-power",
          version: "1.0.0",
          description: "Test power",
          author: "Author Name",
          keywords: ["test", "power"]
        })
      );
      const r = await scanRepository(tmp);
      const powersDim = r.dimensions.find(d => d.name === "powers");
      assert.ok(powersDim, "dimension powers no encontrada");
      assert.ok(powersDim.nextMove.description.includes("mcp.json"), `nextMove.description="${powersDim.nextMove.description}" no incluye "mcp.json"`);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("nextMove.description con 8 incluye '$schema'", async () => {
    const tmp = await fs.mkdtemp(tmpBase);
    try {
      await fs.mkdir(path.join(tmp, "power/my-power"), { recursive: true });
      await fs.writeFile(
        path.join(tmp, "power/my-power/plugin.json"),
        JSON.stringify({
          name: "my-power",
          version: "1.0.0",
          description: "Test power",
          author: "Author Name",
          keywords: ["test", "power"]
        })
      );
      await fs.writeFile(
        path.join(tmp, "power/my-power/mcp.json"),
        JSON.stringify({
          mcpServers: {
            "my-power": {
              command: "node",
              args: ["server.mjs"]
            }
          }
        })
      );
      const r = await scanRepository(tmp);
      const powersDim = r.dimensions.find(d => d.name === "powers");
      assert.ok(powersDim, "dimension powers no encontrada");
      assert.ok(powersDim.nextMove.description.includes("$schema"), `nextMove.description="${powersDim.nextMove.description}" no incluye "$schema"`);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  test("evidence con 10 incluye la ruta de plugin.json", async () => {
    const tmp = await fs.mkdtemp(tmpBase);
    try {
      await fs.mkdir(path.join(tmp, "power/my-power/skills/my-power"), { recursive: true });
      await fs.writeFile(
        path.join(tmp, "power/my-power/plugin.json"),
        JSON.stringify({
          "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
          name: "my-power",
          version: "1.0.0",
          description: "Test power",
          author: { name: "Author Name" },
          keywords: ["test", "power", "kiro"]
        })
      );
      await fs.writeFile(
        path.join(tmp, "power/my-power/skills/my-power/SKILL.md"),
        `---
name: my-power
description: This is a test power that measures Kiro usage in 10 dimensions and provides actionable feedback for improvement.
---

# My Power Skill

Guía para usar el Power instalable.
`.trim()
      );
      const r = await scanRepository(tmp);
      const powersDim = r.dimensions.find(d => d.name === "powers");
      assert.ok(powersDim, "dimension powers no encontrada");
      assert.ok(powersDim.evidence.some(e => e.includes("power/my-power/plugin.json")), `evidence=${JSON.stringify(powersDim.evidence)} no incluye la ruta de plugin.json`);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
