// Gera src/modules/_registro.generated.ts a partir das pastas em src/modules.
// Criar um módulo = criar src/modules/<id>/module.ts exportando `default`.
// Roda automaticamente antes de dev, build, typecheck e testes.
import { readdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const raiz = join(import.meta.dirname, "..", "src", "modules");
const ids = readdirSync(raiz, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(raiz, d.name, "module.ts")))
  .map((d) => d.name)
  .sort();

const ident = (id) => "m_" + id.replace(/[^a-zA-Z0-9]/g, "_");
const conteudo = `// Arquivo gerado por scripts/gerar-registro-modulos.mjs. Não edite.
import type { ModuleManifest } from "@/core/modules/types";
${ids.map((id) => `import ${ident(id)} from "./${id}/module";`).join("\n")}

export const MODULOS: ModuleManifest[] = [${ids.map(ident).join(", ")}];
`;
const destino = join(raiz, "_registro.generated.ts");
if (!existsSync(destino) || readFileSync(destino, "utf8") !== conteudo) {
  writeFileSync(destino, conteudo);
  console.log(`Módulos registrados: ${ids.join(", ") || "(nenhum)"}`);
}
