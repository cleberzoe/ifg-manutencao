import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";

export async function locaisParaMaterial() {
  return achatarArvore(await arvoreDeLocais(true)).map((l) => ({ id: l.id, rotulo: l.caminho }));
}
