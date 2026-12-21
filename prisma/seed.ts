/**
 * Dados de exemplo do IFG Câmpus Senador Canedo para demonstração.
 * Idempotente: pode rodar mais de uma vez.
 *   npm run db:seed                 → demonstração completa (pessoas, locais, chamados)
 *   npm run db:dados-iniciais       → produção: só papéis, setores, categorias e prazos
 */
import "dotenv/config";
import { db } from "../src/core/db";
import { sincronizarPapeis } from "../src/core/modules/registro";
import { gerarHashSenha } from "../src/core/auth/senha";
import { TipoLocal } from "../src/generated/prisma/enums";
import { seedManutencao } from "../src/modules/manutencao/seed";
import { seedContratos, seedFiscalizacao } from "../src/modules/contratos/seed";
import { seedModelosPadrao } from "../src/modules/contratos/fiscalizacao/documentos/seed";
import { seedGuia } from "../src/modules/contratos/fiscalizacao/guia/servico";

const SENHA_DEMO = process.env.SEED_SENHA ?? "ifg-demo-2027";

const SETORES = [
  ["GEAD", "Gerência de Administração"],
  ["CMAN", "Coordenação de Manutenção"],
  ["GEPEX", "Gerência de Pesquisa, Pós-Graduação e Extensão"],
  ["GE", "Gerência de Ensino"],
  ["DG", "Direção-Geral"],
] as const;

type L = [codigo: string, nome: string, tipo: TipoLocal, filhos?: L[]];
const LOCAIS: L[] = [
  ["A", "Bloco A – Administrativo", "BLOCO", [
    ["A-T", "Térreo", "PAVIMENTO", [
      ["A-T-REC", "Recepção", "AMBIENTE"],
      ["A-T-SEC", "Secretaria Acadêmica", "AMBIENTE"],
      ["A-T-BAN-F", "Banheiro feminino", "AMBIENTE"],
      ["A-T-BAN-M", "Banheiro masculino", "AMBIENTE"],
    ]],
    ["A-1", "1º andar", "PAVIMENTO", [
      ["A-1-GEAD", "Gerência de Administração", "AMBIENTE"],
      ["A-1-DG", "Direção-Geral", "AMBIENTE"],
      ["A-1-REU", "Sala de reuniões", "AMBIENTE"],
    ]],
  ]],
  ["B", "Bloco B – Salas de aula", "BLOCO", [
    ["B-T", "Térreo", "PAVIMENTO", [
      ["B-T-S101", "Sala 101", "AMBIENTE"],
      ["B-T-S102", "Sala 102", "AMBIENTE"],
      ["B-T-LAB1", "Laboratório de Informática 1", "AMBIENTE"],
      ["B-T-LAB2", "Laboratório de Informática 2", "AMBIENTE"],
      ["B-T-BAN-F", "Banheiro feminino", "AMBIENTE"],
      ["B-T-BAN-M", "Banheiro masculino", "AMBIENTE"],
    ]],
    ["B-1", "1º andar", "PAVIMENTO", [
      ["B-1-S201", "Sala 201", "AMBIENTE"],
      ["B-1-S202", "Sala 202", "AMBIENTE"],
      ["B-1-LABQ", "Laboratório de Química", "AMBIENTE"],
    ]],
  ]],
  ["C", "Bloco C – Convivência", "BLOCO", [
    ["C-T", "Térreo", "PAVIMENTO", [
      ["C-T-BIB", "Biblioteca", "AMBIENTE"],
      ["C-T-CANT", "Cantina", "AMBIENTE"],
      ["C-T-AUD", "Auditório", "AMBIENTE"],
    ]],
  ]],
  ["EXT", "Áreas externas", "AREA_EXTERNA", [
    ["EXT-EST", "Estacionamento", "AMBIENTE"],
    ["EXT-QUAD", "Quadra poliesportiva", "AMBIENTE"],
    ["EXT-PORT", "Portaria", "AMBIENTE"],
  ]],
];

async function criarLocais(lista: L[], paiId: string | null) {
  for (const [ordem, [codigo, nome, tipo, filhos]] of lista.entries()) {
    const l = await db.local.upsert({ where: { codigo }, create: { codigo, nome, tipo, paiId, ordem }, update: { nome, tipo, paiId, ordem } });
    if (filhos) await criarLocais(filhos, l.id);
  }
}

async function pessoa(nome: string, email: string, siape: string, setor: string, cargo: string, papeis: string[]) {
  const setorId = (await db.setor.findUniqueOrThrow({ where: { sigla: setor } })).id;
  const s = await db.servidor.upsert({ where: { siape }, create: { nome, email, siape, setorId, cargo }, update: { nome, email, setorId, cargo } });
  const u = await db.usuario.upsert({
    where: { email },
    create: { nome, email, servidorId: s.id, senhaHash: await gerarHashSenha(SENHA_DEMO) },
    update: { servidorId: s.id },
  });
  for (const codigo of papeis) {
    const p = await db.papel.findUniqueOrThrow({ where: { codigo } });
    await db.permissaoModulo.upsert({
      where: { usuarioId_papelId: { usuarioId: u.id, papelId: p.id } },
      create: { usuarioId: u.id, papelId: p.id, modulo: p.modulo },
      update: {},
    });
  }
  return u;
}

async function main() {
  await sincronizarPapeis();
  for (const [sigla, nome] of SETORES) await db.setor.upsert({ where: { sigla }, create: { sigla, nome }, update: { nome } });
  if (process.argv.includes("--producao")) {
    await seedManutencao(db, { demo: false });
    await seedModelosPadrao(db);
    await seedGuia(db);
    console.log("Dados iniciais prontos (papéis, setores, categorias e prazos).");
    return;
  }
  await criarLocais(LOCAIS, null);

  await pessoa("Administrador do Sistema", "admin@ifg.edu.br", "1000001", "GEAD", "Analista de Tecnologia da Informação", ["core:admin", "manutencao:gestor", "contratos:gestor"]);
  await pessoa("Ana Gestora", "gestora@ifg.edu.br", "1000002", "GEAD", "Gerente de Administração", ["manutencao:gestor", "contratos:gestor"]);
  await pessoa("Bruno Técnico", "tecnico@ifg.edu.br", "1000003", "CMAN", "Técnico em Eletrotécnica", ["manutencao:tecnico", "contratos:fiscal"]);
  await pessoa("Carla Técnica", "tecnica@ifg.edu.br", "1000005", "CMAN", "Auxiliar de Manutenção", ["manutencao:tecnico"]);
  await pessoa("Daniel Professor", "servidor@ifg.edu.br", "1000004", "GE", "Professor EBTT", []);

  // Fornecedor fictício para demonstração (CNPJ de exemplo, válido só no cálculo)
  await db.fornecedor.upsert({
    where: { cnpj: "11222333000181" },
    create: { cnpj: "11222333000181", razaoSocial: "Exemplo Manutenção Predial Ltda.", nomeFantasia: "Exemplo Predial" },
    update: {},
  });

  await seedManutencao(db);
  await seedContratos(db);
  await seedFiscalizacao(db);
  await seedModelosPadrao(db);
  await seedGuia(db);

  console.log(`Seed concluído. Contas de demonstração com a senha "${SENHA_DEMO}":`);
  console.log("  admin@ifg.edu.br · gestora@ifg.edu.br · tecnico@ifg.edu.br · tecnica@ifg.edu.br · servidor@ifg.edu.br");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
