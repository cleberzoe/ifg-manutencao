# Para usar outro registro (ex.: limite do Docker Hub): --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim
ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE} AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS deps
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

# Imagem com o código completo: usada para migrations, seed e scripts
FROM deps AS ferramentas
COPY . .
RUN npm run db:generate && npm run modulos

FROM ferramentas AS build
RUN npm run build

FROM base AS app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN groupadd -r app && useradd -r -g app app
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
# Fontes TTF usadas nos PDFs (placas e relatórios)
COPY --from=build --chown=app:app /app/src/ui/fonts/ttf ./src/ui/fonts/ttf
USER app
EXPOSE 3000
CMD ["node", "server.js"]
