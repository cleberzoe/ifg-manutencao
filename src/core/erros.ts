/** Erro de regra de negócio com mensagens por campo do formulário. */
export class ErroValidacao extends Error {
  constructor(public campos: Record<string, string>) {
    super(Object.values(campos)[0] ?? "Dados inválidos");
  }
}
