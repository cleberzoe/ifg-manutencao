-- CreateEnum
CREATE TYPE "EscopoModelo" AS ENUM ('GERAL', 'TIPO_CONTRATO', 'CONTRATO');

-- CreateEnum
CREATE TYPE "StatusDocumento" AS ENUM ('RASCUNHO', 'APROVADO');

-- CreateTable
CREATE TABLE "ctr_tipo_documento" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "sistema" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_tipo_documento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_modelo" (
    "id" TEXT NOT NULL,
    "tipoDocumentoId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "escopo" "EscopoModelo" NOT NULL DEFAULT 'GERAL',
    "tipoContrato" "TipoContrato",
    "contratoId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_modelo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_modelo_versao" (
    "id" TEXT NOT NULL,
    "modeloId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "arquivoId" TEXT NOT NULL,
    "marcadores" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "trechosOriginais" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "observacao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "ctr_modelo_versao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_documento" (
    "id" TEXT NOT NULL,
    "fiscalizacaoId" TEXT NOT NULL,
    "tipoDocumentoId" TEXT NOT NULL,
    "versaoId" TEXT NOT NULL,
    "responsavelId" TEXT,
    "funcao" "FuncaoContrato",
    "dados" JSONB NOT NULL,
    "textos" JSONB NOT NULL DEFAULT '{}',
    "verificacoes" JSONB NOT NULL DEFAULT '[]',
    "arquivoId" TEXT,
    "status" "StatusDocumento" NOT NULL DEFAULT 'RASCUNHO',
    "aprovadoPorId" TEXT,
    "aprovadoEm" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "ctr_documento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ctr_tipo_documento_codigo_key" ON "ctr_tipo_documento"("codigo");

-- CreateIndex
CREATE INDEX "ctr_modelo_tipoDocumentoId_idx" ON "ctr_modelo"("tipoDocumentoId");

-- CreateIndex
CREATE UNIQUE INDEX "ctr_modelo_versao_modeloId_numero_key" ON "ctr_modelo_versao"("modeloId", "numero");

-- CreateIndex
CREATE INDEX "ctr_documento_fiscalizacaoId_idx" ON "ctr_documento"("fiscalizacaoId");

-- AddForeignKey
ALTER TABLE "ctr_modelo" ADD CONSTRAINT "ctr_modelo_tipoDocumentoId_fkey" FOREIGN KEY ("tipoDocumentoId") REFERENCES "ctr_tipo_documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_modelo" ADD CONSTRAINT "ctr_modelo_contratoId_fkey" FOREIGN KEY ("contratoId") REFERENCES "ctr_contrato"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_modelo_versao" ADD CONSTRAINT "ctr_modelo_versao_modeloId_fkey" FOREIGN KEY ("modeloId") REFERENCES "ctr_modelo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_documento" ADD CONSTRAINT "ctr_documento_fiscalizacaoId_fkey" FOREIGN KEY ("fiscalizacaoId") REFERENCES "ctr_fiscalizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_documento" ADD CONSTRAINT "ctr_documento_tipoDocumentoId_fkey" FOREIGN KEY ("tipoDocumentoId") REFERENCES "ctr_tipo_documento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_documento" ADD CONSTRAINT "ctr_documento_versaoId_fkey" FOREIGN KEY ("versaoId") REFERENCES "ctr_modelo_versao"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ctr_documento" ADD CONSTRAINT "ctr_documento_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "core_servidor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

