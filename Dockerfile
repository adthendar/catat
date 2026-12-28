FROM node:24-alpine AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
COPY prisma prisma
RUN npm ci --no-fund --no-audit && npx prisma generate

FROM deps AS api
COPY apps/api apps/api
RUN npm run api:build
USER node
CMD ["node","apps/api/dist/main.js"]

FROM deps AS web
ENV API_ORIGIN=http://api:3001
COPY apps/web apps/web
RUN npm run web:build
USER node
CMD ["node","node_modules/next/dist/bin/next","start","apps/web","-H","0.0.0.0"]
