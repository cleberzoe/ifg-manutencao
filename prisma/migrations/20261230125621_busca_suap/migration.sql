-- AlterTable
ALTER TABLE "core_servidor" ADD COLUMN     "campus" TEXT;

-- CreateTable
CREATE TABLE "core_unidade_suap" (
    "sigla" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "sincronizadaEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_unidade_suap_pkey" PRIMARY KEY ("sigla")
);

-- CreateTable
CREATE TABLE "core_servidor_suap" (
    "matricula" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "busca" TEXT NOT NULL,
    "campus" TEXT NOT NULL,
    "setor" TEXT,
    "cargo" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_servidor_suap_pkey" PRIMARY KEY ("matricula")
);

-- CreateIndex
CREATE INDEX "core_servidor_suap_campus_idx" ON "core_servidor_suap"("campus");
