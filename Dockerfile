# syntax=docker/dockerfile:1.7

# Build
FROM oven/bun:1 AS builder

WORKDIR /workspace

# Manifestos do monorepo para resolver os workspaces.
COPY package.json bun.lock ./

RUN bun install --frozen-lockfile

# Código dos pacotes compartilhados e do terminal.
COPY src ./src

# Configuração incorporada ao bundle do navegador.
#
ARG BETTER_AUTH_URL
ENV BETTER_AUTH_URL=${BETTER_AUTH_URL}

ARG BETTER_AUTH_SECRET
ENV BETTER_AUTH_SECRET=${BETTER_AUTH_SECRET}

ARG DATABASE_URL
ENV DATABASE_URL=${DATABASE_URL}

ARG VITE_LINKPTT_WS_URL=wss://linkptt.fieldlink.net.br/ws
ENV VITE_LINKPTT_WS_URL=${VITE_LINKPTT_WS_URL}


# Runtime
FROM oven/bun:1 AS runner

WORKDIR /app

ENV NODE_ENV=production

ENV HOST=0.0.0.0
ENV PORT=3001

COPY --from=builder /workspace/.output ./.output

EXPOSE 2999

CMD ["bun", ".output/server/index.mjs"]
