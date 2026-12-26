
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/user-service/package.json ./services/user-service/

RUN npm ci --workspace=@treksync/user-service --omit=dev

COPY services/user-service/src/ ./services/user-service/src/
COPY shared/proto/ ./shared/proto/
COPY shared/messaging/ ./shared/messaging/

WORKDIR /app/services/user-service

EXPOSE 3001 50051

CMD ["node", "src/server.js"]
