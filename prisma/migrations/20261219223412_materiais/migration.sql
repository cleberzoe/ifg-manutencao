-- CreateEnum
CREATE TYPE "StatusSolicitacao" AS ENUM ('RASCUNHO', 'ENVIADA', 'EM_ANALISE', 'APROVADA', 'RECUSADA', 'ATENDIDA');

-- CreateEnum
CREATE TYPE "UrgenciaMaterial" AS ENUM ('NORMAL', 'ALTA', 'URGENTE');

-- CreateTable
CREATE TABLE "man_solicitacao_material" (
    "id" TEXT NOT NULL,
    "numero" TEXT,
    "solicitanteId" TEXT NOT NULL,
    "justificativa" TEXT NOT NULL,
    "localId" TEXT,
    "chamadoId" TEXT,
    "urgencia" "UrgenciaMaterial" NOT NULL DEFAULT 'NORMAL',
    "status" "StatusSolicitacao" NOT NULL DEFAULT 'RASCUNHO',
    "links" TEXT[],
    "enviadaEm" TIMESTAMP(3),
    "decididaEm" TIMESTAMP(3),
    "atendidaEm" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_solicitacao_material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_item_solicitacao" (
    "id" TEXT NOT NULL,
    "solicitacaoId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "quantidade" DECIMAL(12,3) NOT NULL,
    "unidade" TEXT NOT NULL,
    "valorEstimado" DECIMAL(14,2),
    "codigoCatmat" TEXT,
    "ataItemRef" TEXT,
    "saldoAlmoxarifado" DECIMAL(12,3),
    "naturezaDespesa" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_item_solicitacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_solicitacao_evento" (
    "id" TEXT NOT NULL,
    "solicitacaoId" TEXT NOT NULL,
    "statusDe" "StatusSolicitacao",
    "statusPara" "StatusSolicitacao",
    "texto" TEXT,
    "usuarioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_solicitacao_evento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "man_solicitacao_material_numero_key" ON "man_solicitacao_material"("numero");

-- CreateIndex
CREATE INDEX "man_solicitacao_material_status_idx" ON "man_solicitacao_material"("status");

-- CreateIndex
CREATE INDEX "man_solicitacao_material_solicitanteId_idx" ON "man_solicitacao_material"("solicitanteId");

-- CreateIndex
CREATE INDEX "man_solicitacao_evento_solicitacaoId_createdAt_idx" ON "man_solicitacao_evento"("solicitacaoId", "createdAt");

-- AddForeignKey
ALTER TABLE "man_item_solicitacao" ADD CONSTRAINT "man_item_solicitacao_solicitacaoId_fkey" FOREIGN KEY ("solicitacaoId") REFERENCES "man_solicitacao_material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_solicitacao_evento" ADD CONSTRAINT "man_solicitacao_evento_solicitacaoId_fkey" FOREIGN KEY ("solicitacaoId") REFERENCES "man_solicitacao_material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

