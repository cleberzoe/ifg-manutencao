-- CreateEnum
CREATE TYPE "NivelConfiabilidade" AS ENUM ('BRONZE', 'PRATA', 'OURO', 'LOCAL');

-- CreateEnum
CREATE TYPE "TipoLocal" AS ENUM ('BLOCO', 'PAVIMENTO', 'AMBIENTE', 'AREA_EXTERNA');

-- CreateTable
CREATE TABLE "core_setor" (
    "id" TEXT NOT NULL,
    "sigla" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_setor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_servidor" (
    "id" TEXT NOT NULL,
    "cpfHash" TEXT,
    "cpfMascarado" TEXT,
    "nome" TEXT NOT NULL,
    "siape" TEXT,
    "email" TEXT,
    "cargo" TEXT,
    "setorId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_servidor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT,
    "cpfHash" TEXT,
    "cpfMascarado" TEXT,
    "senhaHash" TEXT,
    "trocarSenha" BOOLEAN NOT NULL DEFAULT false,
    "tentativasFalhas" INTEGER NOT NULL DEFAULT 0,
    "bloqueadoAte" TIMESTAMP(3),
    "nivelConfiabilidade" "NivelConfiabilidade" NOT NULL DEFAULT 'LOCAL',
    "servidorId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "ultimoAcessoEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_papel" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "modulo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "permissoes" TEXT[],
    "nivelMinimo" "NivelConfiabilidade" NOT NULL DEFAULT 'BRONZE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_papel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_permissao_modulo" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "papelId" TEXT NOT NULL,
    "modulo" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_permissao_modulo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_local" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "tipo" "TipoLocal" NOT NULL,
    "descricao" TEXT,
    "paiId" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "fotoAnexoId" TEXT,
    "responsavelId" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_local_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_anexo" (
    "id" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "nomeOriginal" TEXT,
    "mime" TEXT NOT NULL,
    "tamanho" INTEGER NOT NULL,
    "largura" INTEGER,
    "altura" INTEGER,
    "entidade" TEXT,
    "entidadeId" TEXT,
    "publico" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_anexo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_notificacao" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "corpo" TEXT,
    "link" TEXT,
    "lidaEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_notificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_log_auditoria" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT,
    "acao" TEXT NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidadeId" TEXT,
    "dados" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_log_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_protocolo" (
    "id" TEXT NOT NULL,
    "prefixo" TEXT NOT NULL,
    "ano" INTEGER NOT NULL,
    "ultimo" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_protocolo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_fornecedor" (
    "id" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "razaoSocial" TEXT NOT NULL,
    "nomeFantasia" TEXT,
    "email" TEXT,
    "telefone" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_fornecedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_modulo_config" (
    "id" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "core_modulo_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "core_setor_sigla_key" ON "core_setor"("sigla");

-- CreateIndex
CREATE UNIQUE INDEX "core_servidor_cpfHash_key" ON "core_servidor"("cpfHash");

-- CreateIndex
CREATE UNIQUE INDEX "core_servidor_siape_key" ON "core_servidor"("siape");

-- CreateIndex
CREATE UNIQUE INDEX "core_usuario_email_key" ON "core_usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "core_usuario_cpfHash_key" ON "core_usuario"("cpfHash");

-- CreateIndex
CREATE UNIQUE INDEX "core_usuario_servidorId_key" ON "core_usuario"("servidorId");

-- CreateIndex
CREATE UNIQUE INDEX "core_papel_codigo_key" ON "core_papel"("codigo");

-- CreateIndex
CREATE INDEX "core_permissao_modulo_modulo_idx" ON "core_permissao_modulo"("modulo");

-- CreateIndex
CREATE UNIQUE INDEX "core_permissao_modulo_usuarioId_papelId_key" ON "core_permissao_modulo"("usuarioId", "papelId");

-- CreateIndex
CREATE UNIQUE INDEX "core_local_codigo_key" ON "core_local"("codigo");

-- CreateIndex
CREATE INDEX "core_local_paiId_idx" ON "core_local"("paiId");

-- CreateIndex
CREATE UNIQUE INDEX "core_anexo_chave_key" ON "core_anexo"("chave");

-- CreateIndex
CREATE INDEX "core_anexo_entidade_entidadeId_idx" ON "core_anexo"("entidade", "entidadeId");

-- CreateIndex
CREATE INDEX "core_notificacao_usuarioId_lidaEm_idx" ON "core_notificacao"("usuarioId", "lidaEm");

-- CreateIndex
CREATE INDEX "core_log_auditoria_entidade_entidadeId_idx" ON "core_log_auditoria"("entidade", "entidadeId");

-- CreateIndex
CREATE INDEX "core_log_auditoria_createdAt_idx" ON "core_log_auditoria"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "core_protocolo_prefixo_ano_key" ON "core_protocolo"("prefixo", "ano");

-- CreateIndex
CREATE UNIQUE INDEX "core_fornecedor_cnpj_key" ON "core_fornecedor"("cnpj");

-- AddForeignKey
ALTER TABLE "core_servidor" ADD CONSTRAINT "core_servidor_setorId_fkey" FOREIGN KEY ("setorId") REFERENCES "core_setor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_usuario" ADD CONSTRAINT "core_usuario_servidorId_fkey" FOREIGN KEY ("servidorId") REFERENCES "core_servidor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_permissao_modulo" ADD CONSTRAINT "core_permissao_modulo_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "core_usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_permissao_modulo" ADD CONSTRAINT "core_permissao_modulo_papelId_fkey" FOREIGN KEY ("papelId") REFERENCES "core_papel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_local" ADD CONSTRAINT "core_local_paiId_fkey" FOREIGN KEY ("paiId") REFERENCES "core_local"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_local" ADD CONSTRAINT "core_local_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "core_servidor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_notificacao" ADD CONSTRAINT "core_notificacao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "core_usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
