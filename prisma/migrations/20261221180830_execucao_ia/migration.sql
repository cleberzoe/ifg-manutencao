-- CreateTable
CREATE TABLE "ctr_execucao_ia" (
    "id" TEXT NOT NULL,
    "tarefa" TEXT NOT NULL,
    "promptVersao" TEXT NOT NULL,
    "modelo" TEXT NOT NULL,
    "tokensEntrada" INTEGER NOT NULL DEFAULT 0,
    "tokensSaida" INTEGER NOT NULL DEFAULT 0,
    "custoMicroUsd" INTEGER NOT NULL DEFAULT 0,
    "duracaoMs" INTEGER NOT NULL,
    "sucesso" BOOLEAN NOT NULL,
    "erro" TEXT,
    "entidade" TEXT,
    "entidadeId" TEXT,
    "usuarioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ctr_execucao_ia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ctr_execucao_ia_createdAt_idx" ON "ctr_execucao_ia"("createdAt");

