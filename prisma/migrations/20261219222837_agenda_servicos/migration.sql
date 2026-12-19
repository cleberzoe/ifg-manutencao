-- CreateEnum
CREATE TYPE "Periodicidade" AS ENUM ('DIARIA', 'SEMANAL', 'MENSAL', 'ANUAL');

-- CreateEnum
CREATE TYPE "StatusOrdem" AS ENUM ('PREVISTA', 'EM_EXECUCAO', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoEventoAgenda" AS ENUM ('VISITA_TERCEIRO', 'INDISPONIBILIDADE', 'OUTRO');

-- AlterTable
ALTER TABLE "core_usuario" ADD COLUMN     "tokenAgenda" TEXT;

-- CreateTable
CREATE TABLE "man_servico_recorrente" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "categoriaId" TEXT,
    "periodicidade" "Periodicidade" NOT NULL,
    "intervalo" INTEGER NOT NULL DEFAULT 1,
    "inicioEm" TIMESTAMP(3) NOT NULL,
    "proximaEm" TIMESTAMP(3) NOT NULL,
    "duracaoMin" INTEGER NOT NULL DEFAULT 60,
    "localIds" TEXT[],
    "responsavelTipo" "TipoResponsavel" NOT NULL DEFAULT 'TECNICO',
    "usuarioId" TEXT,
    "equipe" TEXT,
    "fornecedorId" TEXT,
    "contratoRef" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_servico_recorrente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_ordem_servico" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "servicoId" TEXT NOT NULL,
    "previstaPara" TIMESTAMP(3) NOT NULL,
    "status" "StatusOrdem" NOT NULL DEFAULT 'PREVISTA',
    "localIds" TEXT[],
    "usuarioId" TEXT,
    "fornecedorId" TEXT,
    "observacao" TEXT,
    "concluidaEm" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_ordem_servico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_checklist_item" (
    "id" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "servicoId" TEXT,
    "ordemId" TEXT,
    "feito" BOOLEAN NOT NULL DEFAULT false,
    "feitoPorId" TEXT,
    "feitoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_checklist_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_evento_agenda" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoEventoAgenda" NOT NULL DEFAULT 'OUTRO',
    "descricao" TEXT,
    "inicio" TIMESTAMP(3) NOT NULL,
    "fim" TIMESTAMP(3) NOT NULL,
    "diaInteiro" BOOLEAN NOT NULL DEFAULT false,
    "localId" TEXT,
    "fornecedorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_evento_agenda_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "man_ordem_servico_numero_key" ON "man_ordem_servico"("numero");

-- CreateIndex
CREATE INDEX "man_ordem_servico_previstaPara_idx" ON "man_ordem_servico"("previstaPara");

-- CreateIndex
CREATE UNIQUE INDEX "man_ordem_servico_servicoId_previstaPara_key" ON "man_ordem_servico"("servicoId", "previstaPara");

-- CreateIndex
CREATE INDEX "man_evento_agenda_inicio_idx" ON "man_evento_agenda"("inicio");

-- CreateIndex
CREATE UNIQUE INDEX "core_usuario_tokenAgenda_key" ON "core_usuario"("tokenAgenda");

-- AddForeignKey
ALTER TABLE "man_ordem_servico" ADD CONSTRAINT "man_ordem_servico_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "man_servico_recorrente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_checklist_item" ADD CONSTRAINT "man_checklist_item_servicoId_fkey" FOREIGN KEY ("servicoId") REFERENCES "man_servico_recorrente"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_checklist_item" ADD CONSTRAINT "man_checklist_item_ordemId_fkey" FOREIGN KEY ("ordemId") REFERENCES "man_ordem_servico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

