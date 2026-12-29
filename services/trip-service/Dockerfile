
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY services/trip-service/package.json ./services/trip-service/

RUN npm ci --workspace=@treksync/trip-service --omit=dev

COPY services/trip-service/src/ ./services/trip-service/src/
COPY shared/utils /app/shared/utils
COPY shared/keys/public.pem /app/shared/keys/public.pem
COPY shared/proto/group.proto /app/shared/proto/group.proto
COPY shared/proto/trip.proto /app/shared/proto/trip.proto

WORKDIR /app/services/trip-service

EXPOSE 5003

CMD ["npm", "start"]
