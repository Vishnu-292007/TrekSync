
FROM node:22-alpine

WORKDIR /app/services/trip-service

COPY services/trip-service/package.json ./package.json

RUN npm install --omit=dev

COPY services/trip-service/src ./src

COPY shared/utils /app/shared/utils
COPY shared/keys/public.pem /app/shared/keys/public.pem

EXPOSE 3002

CMD ["npm", "start"]
