FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json ./

COPY services/group-service/package.json ./services/group-service/

RUN npm ci --workspace=@treksync/group-service --omit=dev

COPY services/group-service/src/ ./services/group-service/src/

COPY services/group-service/keys/public.pem ./services/group-service/keys/public.pem

COPY shared/proto/user.proto ./shared/proto/user.proto
COPY shared/proto/group.proto ./shared/proto/group.proto
COPY shared/messaging/*.js shared/messaging/package.json ./shared/messaging/

WORKDIR /app/services/group-service

EXPOSE 3002

USER node

CMD ["node", "src/server.js"]
