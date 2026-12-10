# Local development image for the Agrivet admin web app.
FROM node:22-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends tini \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm install --include=optional
# Rollup's optional Linux native binary is required by Vite at runtime.
RUN npm install @rollup/rollup-linux-x64-gnu

COPY tsconfig.json ./
COPY vite.config.ts index.html tailwind.config.js postcss.config.js ./
COPY public ./public
COPY src ./src

ENV NODE_ENV=development
EXPOSE 5173

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]
