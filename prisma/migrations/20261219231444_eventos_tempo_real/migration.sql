-- CreateTable
CREATE TABLE "core_evento_tempo_real" (
    "id" BIGSERIAL NOT NULL,
    "modulo" TEXT NOT NULL,
    "dados" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "core_evento_tempo_real_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "core_evento_tempo_real_createdAt_idx" ON "core_evento_tempo_real"("createdAt");

