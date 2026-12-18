# Painfold, self-hosted (#75): the static build served with the same security
# headers as painfold.com. The image holds only the built site, the small
# static server and the header rules, never node_modules: the build stage is
# left behind. The name model and the ONNX runtime are fetched and hash-checked
# at build time, so the container works offline.
#
#   docker build -t painfold .
#   docker run --rm -p 8080:8080 painfold
#
# HF_TOKEN (optional build argument) lets the model download fall back to
# Hugging Face when the GitHub release copy is unreachable.
FROM node:24-alpine AS build
WORKDIR /app
ARG HF_TOKEN
ENV HF_TOKEN=$HF_TOKEN NUXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run generate

FROM node:24-alpine
# Node alone serves the site: npm, npx and corepack (and the node_modules they ship with) leave the image.
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn*
WORKDIR /srv
ENV NODE_ENV=production PORT=8080
COPY --from=build /app/.output/public ./.output/public
COPY scripts/serve-static.ts ./scripts/serve-static.ts
COPY deploy/headers.ts deploy/model.ts ./deploy/
EXPOSE 8080
USER node
CMD ["sh", "-c", "node scripts/serve-static.ts --port ${PORT}"]
