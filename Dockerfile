FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production
ENV PORT=3011
EXPOSE 3011
USER node
CMD ["node", "server.mjs"]
