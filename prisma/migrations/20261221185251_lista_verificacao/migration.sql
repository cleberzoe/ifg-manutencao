-- CreateEnum
CREATE TYPE "ResultadoVerificacao" AS ENUM ('CONFORME', 'NAO_CONFORME', 'NAO_SE_APLICA');

-- CreateTable
CREATE TABLE "ctr_item_verificacao" (
    "id" TEXT NOT NULL,
    "modeloId" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "pergunta" TEXT NOT NULL,
    "documento" TEXT,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_item_verificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_resposta_verificacao" (
    "id" TEXT NOT NULL,
    "fiscalizacaoId" TEXT NOT NULL,
    "itemId" TEXT,
    "ordem" INTEGER NOT NULL,
    "pergunta" TEXT NOT NULL,
    "documento" TEXT,
    "obrigatorio" BOOLEAN NOT NULL DEFAULT true,
    "sugestao" "ResultadoVerificacao",
    "sugestaoObservacao" TEXT,
    "fonteAnexoId" TEXT,
    "fontePagina" INTEGER,
    "fonteTrecho" TEXT,
    "resposta" "ResultadoVerificacao",
    "observacao" TEXT,
    "respondidoPorId" TEXT,
    "respondidoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_resposta_verificacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ctr_item_verificacao_modeloId_idx" ON "ctr_item_verificacao"("modeloId");

-- CreateIndex
CREATE INDEX "ctr_resposta_verificacao_fiscalizacaoId_idx" ON "ctr_resposta_verificacao"("fiscalizacaoId");

-- AddForeignKey
ALTER TABLE "ctr_item_verificacao" ADD CONSTRAINT "ctr_item_verificacao_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "ctr_modelo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_resposta_verificacao" ADD CONSTRAINT "ctr_resposta_verificacao_fiscalizacaoId_fkey" FOREIGN KEY ("fiscalizacaoId") REFERENCES "ctr_fiscalizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

