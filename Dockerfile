FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/game/package.json packages/game/package.json
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
ENV PORT=3011
EXPOSE 3011
RUN mkdir -p /app/data && chown -R node:node /app/data
USER node
CMD ["node", "apps/api/dist/main.js"]
