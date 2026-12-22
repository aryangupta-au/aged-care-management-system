# Aged Care Management System — app image.
# The API and static demo run on Node built-ins only, so there are no
# runtime dependencies to install (TypeScript is a dev-only tool).
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

# Copy the manifest first for layer caching, then the source.
COPY package.json ./
COPY index.html ./
COPY css ./css
COPY js ./js
COPY assets ./assets
COPY server ./server

# Run as the unprivileged user that ships with the Node image.
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1

CMD ["node", "server/index.js"]
