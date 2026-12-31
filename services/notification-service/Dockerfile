FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/notification-service/package.json ./services/notification-service/

RUN npm ci --workspace=@treksync/notification-service --omit=dev

COPY services/notification-service/src/ ./services/notification-service/src/
COPY shared/proto/group.proto ./shared/proto/group.proto
COPY shared/messaging/ ./shared/messaging/
COPY shared/utils/verifyToken.js ./shared/utils/verifyToken.js

WORKDIR /app/services/notification-service

EXPOSE 5006

CMD ["node", "src/server.js"]