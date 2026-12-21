-- CreateEnum
CREATE TYPE "TipoListaContratosGov" AS ENUM ('FORNECIMENTO_BENS', 'LOCACOES', 'PEQUENOS_CREDORES', 'PRESTACAO_SERVICOS', 'REALIZACAO_OBRAS');

-- CreateEnum
CREATE TYPE "StatusFiscalizacao" AS ENUM ('RASCUNHO', 'NOTAS_CONFERIDAS', 'DOCUMENTOS_EM_REVISAO', 'PROVISORIO_ASSINADO', 'DEFINITIVO_ASSINADO', 'LANCADO_CONTRATOSGOV', 'CONCLUIDA');

-- CreateEnum
CREATE TYPE "TipoInstrumentoCobranca" AS ENUM ('NFE', 'NFSE', 'FATURA', 'RECIBO', 'BOLETO', 'OUTRO');

-- CreateEnum
CREATE TYPE "OrigemDadosNota" AS ENUM ('XML', 'IA', 'MANUAL');

-- CreateEnum
CREATE TYPE "StatusNota" AS ENUM ('RASCUNHO', 'CONFIRMADA');

-- CreateEnum
CREATE TYPE "TipoRetencao" AS ENUM ('INSS', 'IR', 'CSLL', 'PIS', 'COFINS', 'ISS', 'OUTRA');

-- CreateEnum
CREATE TYPE "ModoGlosa" AS ENUM ('VALOR', 'PERCENTUAL');

-- AlterTable
ALTER TABLE "ctr_contrato" ADD COLUMN     "prazoPagamentoDias" INTEGER,
ADD COLUMN     "tipoLista" "TipoListaContratosGov";

-- CreateTable
CREATE TABLE "ctr_item" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "unidade" TEXT,
    "quantidade" DECIMAL(14,4) NOT NULL,
    "valorUnitario" DECIMAL(14,4) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_empenho" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "subelemento" TEXT,
    "valor" DECIMAL(14,2) NOT NULL,
    "saldo" DECIMAL(14,2),
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_empenho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_fiscalizacao" (
    "id" TEXT NOT NULL,
    "contratoId" TEXT NOT NULL,
    "competencia" TEXT NOT NULL,
    "competenciasExtras" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "StatusFiscalizacao" NOT NULL DEFAULT 'RASCUNHO',
    "processoPagamento" TEXT,
    "observacoes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_fiscalizacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_fiscalizacao_evento" (
    "id" TEXT NOT NULL,
    "fiscalizacaoId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "usuarioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ctr_fiscalizacao_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_nota" (
    "id" TEXT NOT NULL,
    "fiscalizacaoId" TEXT NOT NULL,
    "arquivoId" TEXT,
    "xmlId" TEXT,
    "origem" "OrigemDadosNota" NOT NULL DEFAULT 'MANUAL',
    "tipoInstrumento" "TipoInstrumentoCobranca" NOT NULL,
    "numero" TEXT NOT NULL,
    "serie" TEXT,
    "chave" TEXT,
    "dataEmissao" DATE NOT NULL,
    "dataRecebimento" DATE,
    "dataAteste" DATE,
    "cnpjEmitente" TEXT NOT NULL,
    "cnpjTomador" TEXT,
    "competencia" TEXT,
    "valorBruto" INTEGER NOT NULL,
    "juros" INTEGER NOT NULL DEFAULT 0,
    "multa" INTEGER NOT NULL DEFAULT 0,
    "status" "StatusNota" NOT NULL DEFAULT 'RASCUNHO',
    "confirmadaEm" TIMESTAMP(3),
    "confirmadaPorId" TEXT,
    "lancadaContratosGov" DATE,
    "dadosOrigem" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_nota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_nota_item" (
    "id" TEXT NOT NULL,
    "notaId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "descricao" TEXT NOT NULL,
    "unidade" TEXT,
    "quantidade" DECIMAL(14,4) NOT NULL,
    "valorUnitario" DECIMAL(14,4) NOT NULL,
    "valorTotal" INTEGER NOT NULL,
    "contratoItemId" TEXT,

    CONSTRAINT "ctr_nota_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_nota_retencao" (
    "id" TEXT NOT NULL,
    "notaId" TEXT NOT NULL,
    "tipo" "TipoRetencao" NOT NULL,
    "valor" INTEGER NOT NULL,

    CONSTRAINT "ctr_nota_retencao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_glosa" (
    "id" TEXT NOT NULL,
    "notaId" TEXT NOT NULL,
    "itemId" TEXT,
    "modo" "ModoGlosa" NOT NULL,
    "valorInformado" INTEGER,
    "percentual" DECIMAL(7,4),
    "valor" INTEGER NOT NULL,
    "motivo" TEXT NOT NULL,
    "fundamento" TEXT,
    "chamadoIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_glosa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_configuracao" (
    "id" TEXT NOT NULL DEFAULT 'geral',
    "limitePequenosCredores" INTEGER NOT NULL,
    "cnpjsTomador" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "iaLimiteMensal" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "ctr_configuracao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ctr_item_contratoId_idx" ON "ctr_item"("contratoId");

-- CreateIndex
CREATE INDEX "ctr_empenho_contratoId_idx" ON "ctr_empenho"("contratoId");

-- CreateIndex
CREATE UNIQUE INDEX "ctr_fiscalizacao_contratoId_competencia_key" ON "ctr_fiscalizacao"("contratoId", "competencia");

-- CreateIndex
CREATE INDEX "ctr_fiscalizacao_evento_fiscalizacaoId_createdAt_idx" ON "ctr_fiscalizacao_evento"("fiscalizacaoId", "createdAt");

-- CreateIndex
CREATE INDEX "ctr_nota_fiscalizacaoId_idx" ON "ctr_nota"("fiscalizacaoId");

-- CreateIndex
CREATE INDEX "ctr_nota_cnpjEmitente_numero_idx" ON "ctr_nota"("cnpjEmitente", "numero");

-- CreateIndex
CREATE INDEX "ctr_nota_item_notaId_idx" ON "ctr_nota_item"("notaId");

-- CreateIndex
CREATE INDEX "ctr_nota_retencao_notaId_idx" ON "ctr_nota_retencao"("notaId");

-- CreateIndex
CREATE INDEX "ctr_glosa_notaId_idx" ON "ctr_glosa"("notaId");

-- AddForeignKey
ALTER TABLE "ctr_item" ADD CONSTRAINT "ctr_item_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_empenho" ADD CONSTRAINT "ctr_empenho_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_fiscalizacao" ADD CONSTRAINT "ctr_fiscalizacao_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_fiscalizacao_evento" ADD CONSTRAINT "ctr_fiscalizacao_evento_fiscalizacaoId_fkey" FOREIGN KEY ("fiscalizacaoId") REFERENCES "ctr_fiscalizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_nota" ADD CONSTRAINT "ctr_nota_fiscalizacaoId_fkey" FOREIGN KEY ("fiscalizacaoId") REFERENCES "ctr_fiscalizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_nota_item" ADD CONSTRAINT "ctr_nota_item_notaId_fkey" FOREIGN KEY ("notaId") REFERENCES "ctr_nota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_nota_item" ADD CONSTRAINT "ctr_nota_item_contratoItemId_fkey" FOREIGN KEY ("contratoItemId") REFERENCES "ctr_item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_nota_retencao" ADD CONSTRAINT "ctr_nota_retencao_notaId_fkey" FOREIGN KEY ("notaId") REFERENCES "ctr_nota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_glosa" ADD CONSTRAINT "ctr_glosa_notaId_fkey" FOREIGN KEY ("notaId") REFERENCES "ctr_nota"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_glosa" ADD CONSTRAINT "ctr_glosa_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ctr_nota_item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

