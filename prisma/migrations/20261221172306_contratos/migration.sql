-- CreateEnum
CREATE TYPE "TipoContrato" AS ENUM ('SERVICO_DEDICACAO_EXCLUSIVA', 'SERVICO_CONTINUO', 'SERVICO_ESCOPO', 'FORNECIMENTO_CONTINUO', 'FORNECIMENTO', 'SERVICO_ENGENHARIA', 'OBRA', 'LOCACAO', 'OUTRO');

-- CreateEnum
CREATE TYPE "SituacaoContrato" AS ENUM ('VIGENTE', 'SUSPENSO', 'ENCERRADO', 'RESCINDIDO');

-- CreateEnum
CREATE TYPE "FuncaoContrato" AS ENUM ('GESTOR', 'FISCAL_TECNICO', 'FISCAL_ADMINISTRATIVO', 'FISCAL_SETORIAL');

-- CreateEnum
CREATE TYPE "TipoMarco" AS ENUM ('PRORROGACAO', 'REPACTUACAO', 'REAJUSTE', 'TERMO_ADITIVO', 'APOSTILAMENTO', 'OUTRO');

-- CreateEnum
CREATE TYPE "SituacaoMarco" AS ENUM ('PREVISTO', 'EM_ANDAMENTO', 'CONCLUIDO', 'CANCELADO');

-- CreateTable
CREATE TABLE "ctr_contrato" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "tipo" "TipoContrato" NOT NULL,
    "objeto" TEXT NOT NULL,
    "fornecedorId" TEXT,
    "processo" TEXT,
    "valorGlobal" DECIMAL(14,2),
    "valorMensal" DECIMAL(14,2),
    "assinadoEm" DATE,
    "vigenciaInicio" DATE NOT NULL,
    "vigenciaFim" DATE NOT NULL,
    "prorrogavel" BOOLEAN NOT NULL DEFAULT true,
    "vigenciaMaxima" DATE,
    "dataBase" DATE,
    "indiceReajuste" TEXT,
    "situacao" "SituacaoContrato" NOT NULL DEFAULT 'VIGENTE',
    "observacoes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_contrato_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_responsavel" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "servidorId" TEXT NOT NULL,
    "funcao" "FuncaoContrato" NOT NULL,
    "substituto" BOOLEAN NOT NULL DEFAULT false,
    "portaria" TEXT,
    "desde" DATE,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "ctr_responsavel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_marco" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "tipo" "TipoMarco" NOT NULL,
    "titulo" TEXT,
    "dataPrevista" DATE NOT NULL,
    "situacao" "SituacaoMarco" NOT NULL DEFAULT 'PREVISTO',
    "novaVigenciaFim" DATE,
    "percentual" DECIMAL(7,4),
    "novoValorMensal" DECIMAL(14,2),
    "documento" TEXT,
    "observacoes" TEXT,
    "concluidoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_marco_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ctr_contrato_numero_key" ON "ctr_contrato"("numero");

-- CreateIndex
CREATE INDEX "ctr_contrato_situacao_vigenciaFim_idx" ON "ctr_contrato"("situacao", "vigenciaFim");

-- CreateIndex
CREATE INDEX "ctr_responsavel_contratoId_idx" ON "ctr_responsavel"("contratoId");

-- CreateIndex
CREATE INDEX "ctr_responsavel_servidorId_idx" ON "ctr_responsavel"("servidorId");

-- CreateIndex
CREATE INDEX "ctr_marco_contratoId_dataPrevista_idx" ON "ctr_marco"("contratoId", "dataPrevista");

-- CreateIndex
CREATE INDEX "ctr_marco_situacao_dataPrevista_idx" ON "ctr_marco"("situacao", "dataPrevista");

-- AddForeignKey
ALTER TABLE "ctr_contrato" ADD CONSTRAINT "ctr_contrato_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "core_fornecedor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_responsavel" ADD CONSTRAINT "ctr_responsavel_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_responsavel" ADD CONSTRAINT "ctr_responsavel_servidorId_fkey" FOREIGN KEY ("servidorId") REFERENCES "core_servidor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_marco" ADD CONSTRAINT "ctr_marco_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

