# Local development image for the Agrivet API.
FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    openssl ca-certificates tini \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci --omit=optional || npm install

COPY prisma ./prisma
RUN npx prisma generate

COPY tsconfig.json ./
COPY src ./src
COPY .env.example ./.env

ENV NODE_ENV=development
EXPOSE 4000

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["npm", "run", "dev"]
