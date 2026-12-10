# syntax=docker/dockerfile:1

# Stage 1 builds the static site: HTML, scripts, and the pdf.js and Tesseract
# files the browser loads. All the work on a user's files happens in their browser.
FROM node:22-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Dependencies first, so they are cached until the lock file changes. The
# postinstall step downloads the OCR language data and copies the browser files.
COPY package.json package-lock.json ./
COPY scripts scripts
RUN npm ci

COPY . .
RUN npm run build


# Stage 2 only hands out those files. It runs as a non-root user, accepts GET
# and HEAD only, and has nowhere to keep anything a visitor sends.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/nginx/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/ || exit 1
