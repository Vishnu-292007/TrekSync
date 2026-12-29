FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY services/location-service/package.json ./services/location-service/
RUN npm ci --workspace=@treksync/location-service --omit=dev --no-audit --no-fund
COPY services/location-service/src ./services/location-service/src
COPY shared/keys/public.pem ./shared/keys/public.pem
COPY shared/utils/verifyToken.js ./shared/utils/verifyToken.js
COPY shared/messaging ./shared/messaging
COPY shared/proto ./shared/proto
WORKDIR /app/services/location-service
USER node
EXPOSE 5005
CMD ["node", "src/server.js"]
