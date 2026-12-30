# Kiro Radar

Escanea un repositorio y puntúa cómo usa Kiro en **10 dimensiones** (0–100).

> Aviso: proyecto de la comunidad, no oficial de Kiro ni de AWS.

## La idea ingeniosa

Cada dimensión no solo da un número: te dice **la siguiente jugada de Kiro que más puntos sube**. El autoescaneo del 2026-12-30 mostró estas próximas jugadas:

```
⚡ PRÓXIMAS JUGADAS
 1. [+10pts] Crear workflow.json con 2+ nodos
 2. [+4pts] Agregar env con variables ${VAR}
 3. [+4pts] Marcar tarea [x] y segundo spec
```

Este repo obtiene **78/100** en su propio escaneo de esa fecha. El Report también incluye `topMoves`: las 3 jugadas con mayor ganancia en todo el repo.

## Pruébalo

**Sin clonar**, en cualquier repositorio (requiere Node.js 22.18 o superior y git):

```bash
npx -y -p github:HenryStark866/kiro-radar kiro-radar scan .
```

**Desde el clon**:

```bash
git clone https://github.com/HenryStark866/kiro-radar
cd kiro-radar
npm install
npx kiro-radar scan /ruta/a/mi-repo
```

El paquete todavía no está publicado en npm, así que `npx kiro-radar` a secas solo funciona dentro del clon.

### Opciones (desde el clon)

```bash
# Escanear el directorio actual
npx kiro-radar scan

# Escanear una ruta específica
npx kiro-radar scan /ruta/a/mi-repo

# Salida JSON
npx kiro-radar scan --json

# Generar insignia SVG
npx kiro-radar scan --badge badge.svg
```

Código de salida `0` = OK, `2` = ruta no existe.

## Las 10 dimensiones

| Dimensión | Qué mide |
|-----------|----------|
| `specs` | Archivos `requirements.md`, `design.md`, `tasks.md` con requisitos EARS y tareas marcadas |
| `steering` | Archivos de contexto en `.kiro/steering/` con modos de `inclusion` variados |
| `hooks` | Hooks JSON v1 con triggers bloqueantes (`PreToolUse`, `UserPromptSubmit`, `PreTaskExec`) |
| `skills` | Skills en `.kiro/skills/*/SKILL.md` con `name` y `description` reales |
| `mcp` | Servidores en `.kiro/settings/mcp.json` con variables `${VAR}` en env |
| `powers` | Power instalable en `power/` con plugin.json oficial y componente (skills/ o mcp.json) |
| `agents` | Perfiles en `.kiro/agents/` con `tools` sin comodín y `permissions.rules` |
| `workflows` | Recetas en `.kiro/workflows/` con nodos `repeat` y `parallel` |
| `protection` | `.kiroignore` con contenido y hooks bloqueantes activos |
| `traceability` | Tests presentes, `docs/evidence/` con referencias `[kiro:<spec>]`, tests e2e |

## Cómo se probó

- **Runner**: `node --test` (Node 22.18+, sin dependencias de ejecución)
- **Propiedades**: `fast-check` seed 42, 50 corridas — determinismo, suma exacta, rango 0-10, trampa, seguridad de rutas
- **Fixtures**:
  - `fixtures/excellent` → debe puntuar ≥ 80
  - `fixtures/minimal` → debe puntuar ≥ 20 y < 80
  - `fixtures/trap` → debe puntuar ≤ 20 y ninguna dimensión ≥ 4
- **Autoescaneo**: el repo se escanea a sí mismo en la demo

```bash
npm test
npx kiro-radar scan .
npm run test:pack
```

## Servidor MCP y Power

Kiro Radar expone sus funciones como herramientas MCP para que puedas usarlas directamente desde el chat de Kiro.

**Iniciar el servidor manualmente:**

```bash
node packages/mcp/server.mjs
```

**Herramientas disponibles:**

| Herramienta | Qué hace |
|---|---|
| `scan_repository` | Escanea un repo y devuelve totalScore + desglose por dimensión |
| `next_moves` | Devuelve las 3 jugadas con mayor ganancia de puntos |

**Registro automático (`.kiro/settings/mcp.json`):**

```json
{
  "mcpServers": {
    "kiro-radar": {
      "command": "node",
      "args": ["packages/mcp/server.mjs"]
    }
  }
}
```

Para usar el servidor MCP en otro proyecto, añade este JSON a tu `.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "kiro-radar": {
      "command": "npx",
      "args": ["-y", "-p", "github:HenryStark866/kiro-radar", "kiro-radar-mcp"]
    }
  }
}
```

Nota: el JSON con `"node packages/mcp/server.mjs"` sirve solo dentro de este repo.

**Power instalable:** `power/kiro-radar/` — incluye el servidor MCP, la skill `kiro-radar-coach` y documentación. Instálalo desde Kiro → Settings → Powers → Install local Power.

## Generado por Kiro

Todo el código fuente, specs, hooks, skills y configuración de este proyecto fue generado por **Kiro** (sesión principal + subagentes). El humano aprobó compuertas y registró decisiones en `MEMORY.md`.

## Créditos

Hecho por Henry Taborda (CDH Maker, Medellín) para el reto abierto de Kiro.
