# syntax=docker/dockerfile:1
ARG NODE_VERSION=26.15.0
FROM node:${NODE_VERSION}-alpine

ENV NODE_ENV=production
WORKDIR /usr/src/app

# npm workspaces share the lockfile at the repository root.
COPY package.json package-lock.json ./
COPY services/social-service/package.json ./services/social-service/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace=@treksync/social-service --omit=dev --no-audit --no-fund

COPY shared/keys/public.pem ./shared/keys/public.pem
COPY shared/utils/verifyToken.js ./shared/utils/verifyToken.js
COPY shared/proto/group.proto ./shared/proto/group.proto

WORKDIR /usr/src/app/services/social-service
COPY services/social-service/src ./src
COPY services/social-service/scripts/setupFloci.js ./scripts/
USER node
EXPOSE 7000
CMD ["node", "src/server.js"]
