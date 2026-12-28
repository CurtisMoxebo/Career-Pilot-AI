FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

RUN npm run build --workspace=@careerpilot/shared

EXPOSE 5173

CMD ["npm", "run", "dev", "--workspace=@careerpilot/web", "--", "--host", "0.0.0.0", "--port", "5173"]
