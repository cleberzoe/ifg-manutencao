-- AlterTable
ALTER TABLE "core_usuario" ADD COLUMN     "sessoesDesde" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "core_redefinicao_senha" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ipHash" TEXT,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "usadoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "core_redefinicao_senha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "core_redefinicao_senha_tokenHash_key" ON "core_redefinicao_senha"("tokenHash");

-- CreateIndex
CREATE INDEX "core_redefinicao_senha_usuarioId_createdAt_idx" ON "core_redefinicao_senha"("usuarioId", "createdAt");

-- CreateIndex
CREATE INDEX "core_redefinicao_senha_ipHash_createdAt_idx" ON "core_redefinicao_senha"("ipHash", "createdAt");

-- AddForeignKey
ALTER TABLE "core_redefinicao_senha" ADD CONSTRAINT "core_redefinicao_senha_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "core_usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
