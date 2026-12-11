# syntax=docker/dockerfile:1.7

# ---------- Build ----------
FROM oven/bun:1 AS builder

WORKDIR /workspace

# Dependências primeiro, para aproveitar o cache
COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# Código-fonte e arquivos de configuração
COPY . .

# Apenas valores públicos, incorporados ao bundle do navegador.
# NÃO coloque segredos aqui (BETTER_AUTH_SECRET, DATABASE_URL).
ARG BETTER_AUTH_URL
ENV BETTER_AUTH_URL=${BETTER_AUTH_URL}

ARG VITE_LINKPTT_WS_URL=wss://linkptt.fieldlink.net.br/ws
ENV VITE_LINKPTT_WS_URL=${VITE_LINKPTT_WS_URL}

RUN bun run build


# ---------- Runtime ----------
FROM oven/bun:1 AS runner

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

COPY --from=builder --chown=bun:bun /workspace/.output ./.output

USER bun

EXPOSE 3000

CMD ["bun", ".output/server/index.mjs"]
