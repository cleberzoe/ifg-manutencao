/**
 * Roda dentro da aba do SUAP, com o login que já está aberto nela. Só lê a lista de servidores
 * (Gestão de Pessoas › Servidores). Precisa ser autocontida: o Chrome a copia para a página.
 */
export async function coletar(uo) {
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const limpo = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

  async function abrir(filtros) {
    let r;
    try {
      r = await fetch(`/admin/rh/servidor/?${new URLSearchParams({ setor__uo: uo, excluido__exact: "0", ...filtros })}`, { signal: AbortSignal.timeout(60_000) });
    } catch {
      // Um desvio para outro endereço (verificação contra robôs) também cai aqui
      throw new Error("O SUAP não respondeu ou pediu uma verificação. Recarregue a aba do SUAP, resolva o que ele pedir e tente de novo.");
    }
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    if (doc.querySelector("input[type=password]")) throw new Error("Entre no SUAP nesta aba e tente de novo.");
    if (r.status === 403) throw new Error("A sua conta do SUAP não tem acesso à lista de servidores.");
    if (!r.ok || !doc.querySelector("#result_list")) throw new Error("Não achei a lista de servidores no SUAP. Recarregue a aba do SUAP e tente de novo.");
    return doc;
  }

  function ler(doc) {
    return [...doc.querySelectorAll("#result_list tbody tr")].flatMap((linha) => {
      const campo = (coluna, rotulo) =>
        limpo([...linha.querySelectorAll(`td.field-${coluna} dt`)].find((d) => limpo(d).startsWith(rotulo))?.nextElementSibling);
      const [, nome, matricula] = campo("get_info_principal", "Nome").match(/^(.+?)\s*\((\d+)\)$/) ?? [];
      if (!matricula) return [];
      return [{
        matricula,
        nome,
        email: campo("get_info_principal", "E-mail"),
        cargo: campo("get_info_cargo", "Cargo"),
        situacao: campo("get_info_cargo", "Situação"),
        setor: campo("get_info_funcional", "SUAP"),
      }];
    });
  }

  try {
    let doc = await abrir({});
    const unidade = limpo(doc.querySelector('select[name="setor__uo__djt_filter_ac"] option:checked') ?? doc.querySelector('select[name="setor__uo__djt_filter_ac"] option'));
    if (!unidade) throw new Error("Não consegui ler o nome do câmpus no filtro do SUAP.");
    const total = Number(limpo(doc.querySelector(".pagination")).match(/Mostrando (\d+)/)?.[1] ?? ler(doc).length);
    const pessoas = new Map(ler(doc).map((p) => [p.matricula, p]));
    const linhas = doc.querySelectorAll("#result_list tbody tr").length;
    if (pessoas.size < total && [...doc.querySelectorAll(".pagination a")].some((a) => limpo(a) === "Mostrar tudo")) {
      doc = await abrir({ all: "" });
      for (const p of ler(doc)) pessoas.set(p.matricula, p);
    } else {
      const paginas = Math.min(Math.ceil(total / Math.max(linhas, 1)), 60);
      for (let p = 2; p <= paginas; p++) {
        await esperar(1000); // devagar, para não pesar no SUAP
        for (const x of ler(await abrir({ p: String(p) }))) pessoas.set(x.matricula, x);
      }
    }
    // Lista pela metade apagaria gente da cópia do portal
    if (!pessoas.size || pessoas.size < total) throw new Error(`O SUAP informou ${total} servidores, mas só consegui ler ${pessoas.size}. Nada foi enviado. Tente de novo.`);
    return { unidade, pessoas: [...pessoas.values()] };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : String(e) };
  }
}
