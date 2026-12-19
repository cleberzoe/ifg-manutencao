-- CreateEnum
CREATE TYPE "StatusChamado" AS ENUM ('RECEBIDO', 'EM_TRIAGEM', 'AGENDADO', 'EM_EXECUCAO', 'AGUARDANDO', 'CONCLUIDO', 'RECUSADO', 'DUPLICADO');

-- CreateEnum
CREATE TYPE "Prioridade" AS ENUM ('BAIXA', 'MEDIA', 'ALTA', 'URGENTE');

-- CreateEnum
CREATE TYPE "OrigemChamado" AS ENUM ('QRCODE', 'LINK', 'EQUIPE', 'PREVENTIVA');

-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('CRIADO', 'STATUS', 'COMENTARIO', 'ATRIBUICAO', 'PRIORIDADE', 'AGENDAMENTO', 'REFORCO', 'FOTO', 'MATERIAL', 'HORAS', 'AVALIACAO', 'REABERTO');

-- CreateEnum
CREATE TYPE "TipoResponsavel" AS ENUM ('TECNICO', 'EQUIPE', 'TERCEIRIZADA');

-- AlterTable
ALTER TABLE "core_anexo" ADD COLUMN     "rotulo" TEXT;

-- CreateTable
CREATE TABLE "core_push_inscricao" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_push_inscricao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_categoria" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "icone" TEXT NOT NULL,
    "ajuda" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_prazo_atendimento" (
    "id" TEXT NOT NULL,
    "categoriaId" TEXT,
    "prioridade" "Prioridade" NOT NULL,
    "horas" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_prazo_atendimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_chamado" (
    "id" TEXT NOT NULL,
    "protocolo" TEXT NOT NULL,
    "localId" TEXT,
    "localTexto" TEXT,
    "categoriaId" TEXT NOT NULL,
    "descricao" TEXT,
    "urgente" BOOLEAN NOT NULL DEFAULT false,
    "status" "StatusChamado" NOT NULL DEFAULT 'RECEBIDO',
    "prioridade" "Prioridade" NOT NULL DEFAULT 'MEDIA',
    "prazoEm" TIMESTAMP(3),
    "origem" "OrigemChamado" NOT NULL DEFAULT 'LINK',
    "solicitanteNome" TEXT,
    "solicitanteContato" TEXT,
    "solicitanteId" TEXT,
    "chaveAcompanhamento" TEXT NOT NULL,
    "ipHash" TEXT,
    "idEnvio" TEXT,
    "reforcos" INTEGER NOT NULL DEFAULT 0,
    "duplicadoDeId" TEXT,
    "agendadoPara" TIMESTAMP(3),
    "concluidoEm" TIMESTAMP(3),
    "fornecedorId" TEXT,
    "contratoRef" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_chamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_chamado_evento" (
    "id" TEXT NOT NULL,
    "chamadoId" TEXT NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "publico" BOOLEAN NOT NULL DEFAULT false,
    "texto" TEXT,
    "statusDe" "StatusChamado",
    "statusPara" "StatusChamado",
    "horas" DECIMAL(6,2),
    "dados" JSONB,
    "usuarioId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_chamado_evento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_atribuicao" (
    "id" TEXT NOT NULL,
    "chamadoId" TEXT NOT NULL,
    "tipo" "TipoResponsavel" NOT NULL,
    "usuarioId" TEXT,
    "equipe" TEXT,
    "fornecedorId" TEXT,
    "contratoRef" TEXT,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_atribuicao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_avaliacao_atendimento" (
    "id" TEXT NOT NULL,
    "chamadoId" TEXT NOT NULL,
    "nota" INTEGER NOT NULL,
    "comentario" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_avaliacao_atendimento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "man_qrcode" (
    "id" TEXT NOT NULL,
    "localId" TEXT,
    "leituras" INTEGER NOT NULL DEFAULT 0,
    "ultimaLeituraEm" TIMESTAMP(3),
    "ultimaImpressaoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "man_qrcode_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "core_push_inscricao_endpoint_key" ON "core_push_inscricao"("endpoint");

-- CreateIndex
CREATE INDEX "core_push_inscricao_usuarioId_idx" ON "core_push_inscricao"("usuarioId");

-- CreateIndex
CREATE UNIQUE INDEX "man_categoria_slug_key" ON "man_categoria"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "man_prazo_atendimento_categoriaId_prioridade_key" ON "man_prazo_atendimento"("categoriaId", "prioridade");

-- CreateIndex
CREATE UNIQUE INDEX "man_chamado_protocolo_key" ON "man_chamado"("protocolo");

-- CreateIndex
CREATE UNIQUE INDEX "man_chamado_chaveAcompanhamento_key" ON "man_chamado"("chaveAcompanhamento");

-- CreateIndex
CREATE UNIQUE INDEX "man_chamado_idEnvio_key" ON "man_chamado"("idEnvio");

-- CreateIndex
CREATE INDEX "man_chamado_status_idx" ON "man_chamado"("status");

-- CreateIndex
CREATE INDEX "man_chamado_localId_categoriaId_status_idx" ON "man_chamado"("localId", "categoriaId", "status");

-- CreateIndex
CREATE INDEX "man_chamado_createdAt_idx" ON "man_chamado"("createdAt");

-- CreateIndex
CREATE INDEX "man_chamado_evento_chamadoId_createdAt_idx" ON "man_chamado_evento"("chamadoId", "createdAt");

-- CreateIndex
CREATE INDEX "man_atribuicao_usuarioId_ativa_idx" ON "man_atribuicao"("usuarioId", "ativa");

-- CreateIndex
CREATE UNIQUE INDEX "man_avaliacao_atendimento_chamadoId_key" ON "man_avaliacao_atendimento"("chamadoId");

-- CreateIndex
CREATE UNIQUE INDEX "man_qrcode_localId_key" ON "man_qrcode"("localId");

-- AddForeignKey
ALTER TABLE "man_prazo_atendimento" ADD CONSTRAINT "man_prazo_atendimento_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "man_categoria"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_chamado" ADD CONSTRAINT "man_chamado_localId_fkey" FOREIGN KEY ("localId") REFERENCES "core_local"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_chamado" ADD CONSTRAINT "man_chamado_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "man_categoria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_chamado" ADD CONSTRAINT "man_chamado_duplicadoDeId_fkey" FOREIGN KEY ("duplicadoDeId") REFERENCES "man_chamado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_chamado_evento" ADD CONSTRAINT "man_chamado_evento_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "man_chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_atribuicao" ADD CONSTRAINT "man_atribuicao_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "man_chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_avaliacao_atendimento" ADD CONSTRAINT "man_avaliacao_atendimento_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "man_chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "man_qrcode" ADD CONSTRAINT "man_qrcode_localId_fkey" FOREIGN KEY ("localId") REFERENCES "core_local"("id") ON DELETE CASCADE ON UPDATE CASCADE;
