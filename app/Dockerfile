# ---- dependencies ----
FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund

# ---- runtime ----
FROM node:24-alpine
LABEL org.opencontainers.image.source="https://github.com/sachinsinsinwar/golive-demo"
ENV NODE_ENV=production
WORKDIR /app

# The app only needs node at runtime. Removing npm, npx, yarn and corepack
# shrinks the image and removes their bundled dependencies from the attack surface.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /opt/yarn* /usr/local/bin/yarn /usr/local/bin/yarnpkg

COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public

ARG APP_VERSION=dev
ARG BUILD_TIME=unknown
ENV APP_VERSION=$APP_VERSION \
    BUILD_TIME=$BUILD_TIME

# Never run as root inside the container.
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health > /dev/null || exit 1

CMD ["node", "src/server.js"]
