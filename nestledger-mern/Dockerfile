FROM node:22-bookworm-slim AS ui
WORKDIR /client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_GOOGLE_MAPS_API_KEY
ARG VITE_GOOGLE_MAP_ID
RUN npm run build

FROM node:22-bookworm-slim AS api
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
USER node
EXPOSE 5000
CMD ["node","src/server.js"]

FROM nginx:alpine AS web
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=ui /client/dist /usr/share/nginx/html

# Default Railway image. Compose selects the separate api and web targets.
FROM api AS railway
COPY --from=ui /client/dist /app/public
ENV CLIENT_DIST=/app/public
