-- CreateTable
CREATE TABLE "ctr_guia" (
    "id" TEXT NOT NULL,
    "versao" INTEGER NOT NULL,
    "conferidoEm" DATE NOT NULL,
    "linkManual" TEXT NOT NULL,
    "acesso" TEXT NOT NULL,
    "caminhoEmpenho" TEXT NOT NULL,
    "alertas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "abas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "observacao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT,

    CONSTRAINT "ctr_guia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ctr_guia_campo" (
    "id" TEXT NOT NULL,
    "guiaId" TEXT NOT NULL,
    "aba" INTEGER NOT NULL,
    "ordem" INTEGER NOT NULL,
    "rotulo" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "ajuda" TEXT,

    CONSTRAINT "ctr_guia_campo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ctr_guia_versao_key" ON "ctr_guia"("versao");

-- CreateIndex
CREATE INDEX "ctr_guia_campo_guiaId_idx" ON "ctr_guia_campo"("guiaId");

-- AddForeignKey
ALTER TABLE "ctr_guia_campo" ADD CONSTRAINT "ctr_guia_campo_guiaId_fkey" FOREIGN KEY ("guiaId") REFERENCES "ctr_guia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

