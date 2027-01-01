# syntax=docker/dockerfile:1

# Stage 1 builds the pages for the big screen and the phones.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# Stage 2 hands them out and passes messages on. Photos and videos of a
# running game are in /data until it is over.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 MEDIA_DIR=/data
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/shared ./shared
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/health || exit 1
CMD ["node", "server/main.ts"]
