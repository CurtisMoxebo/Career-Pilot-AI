FROM node:22-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm run build --workspace=@careerpilot/shared
RUN npm run db:generate --workspace=@careerpilot/api

EXPOSE 4000

CMD ["sh", "-c", "npm run db:migrate:deploy --workspace=@careerpilot/api && npm run dev --workspace=@careerpilot/api"]
