NO ejecutes comandos: no tienes permiso. Edita SOLO README.md, package.json y power/kiro-radar/README.md, y termina. Lee antes los tres archivos.

package.json (agrega, sin cambiar nada más):
- "keywords": ["kiro", "mcp", "cli", "ai", "spec-driven"]
- "author": "Henry Taborda"
- "homepage": "https://github.com/HenryStark866/kiro-radar#readme"
- "repository": { "type": "git", "url": "git+https://github.com/HenryStark866/kiro-radar.git" }
- "bugs": { "url": "https://github.com/HenryStark866/kiro-radar/issues" }
NO agregues "license" ni crees LICENSE: Henry no la ha decidido.

README.md:
1. Reemplaza "Instalación" y "Uso" por una sección "Pruébalo" con dos caminos, en este orden:
   a. Sin clonar, en cualquier repositorio (requiere Node.js 22.18 o superior y git):
      npx -y -p github:HenryStark866/kiro-radar kiro-radar scan .
   b. Desde el clon: git clone https://github.com/HenryStark866/kiro-radar, cd kiro-radar, npm install, y luego npx kiro-radar scan /ruta/a/mi-repo
   Después, un bloque "Opciones" con los comandos desde el clon: scan, scan /ruta, scan --json, scan --badge badge.svg. Conserva la línea de códigos de salida.
   Aclara en una frase: el paquete todavía no está publicado en npm, así que `npx kiro-radar` solo funciona dentro del clon.
2. En "La idea ingeniosa", reemplaza las jugadas inventadas por la salida real del autoescaneo del 2026-12-30:
 1. [+10pts] Crear workflow.json con 2+ nodos
 2. [+4pts] Agregar env con variables ${VAR}
 3. [+4pts] Marcar tarea [x] y segundo spec
   y di que este repo obtiene 78/100 en su propio escaneo de esa fecha.
3. En "Cómo se probó" cambia "Node 22+" por "Node 22.18+" y "sin dependencias externas" por "sin dependencias de ejecución". Agrega: `npm run test:pack` empaqueta, instala y prueba la CLI y el servidor MCP.
4. En "Servidor MCP y Power" agrega cómo registrar el servidor en otro proyecto, con el mismo JSON de power/kiro-radar/mcp.json (npx -y -p github:HenryStark866/kiro-radar kiro-radar-mcp). Deja claro que el JSON con "node packages/mcp/server.mjs" sirve solo dentro de este repo.
5. Al final agrega "Créditos": "Hecho por Henry Taborda (CDH Maker, Medellín) para el reto abierto de Kiro." No agregues nombres de organizadores ni patrocinadores.
6. Conserva el aviso de proyecto no oficial y el resto de secciones.

power/kiro-radar/README.md:
- "Node.js 22 o superior" pasa a "Node.js 22.18 o superior".
- La sección "Autoescaneo" usa: npx -y -p github:HenryStark866/kiro-radar kiro-radar scan .
- Borra el párrafo suelto "**Power instalable:** ..." que repite la sección de instalación.

Español claro, frases cortas, tuteo, sin superlativos.
