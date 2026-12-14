FROM node:22-bookworm-slim AS ui
WORKDIR /client
COPY nestledger-mern/client/package*.json ./
RUN npm ci
COPY nestledger-mern/client/ ./
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_GOOGLE_MAPS_API_KEY
ARG VITE_GOOGLE_MAP_ID
RUN npm run build

FROM node:22-bookworm-slim
WORKDIR /app
COPY nestledger-mern/server/package*.json ./
RUN npm ci --omit=dev
COPY nestledger-mern/server/src ./src
COPY --from=ui /client/dist ./public
ENV CLIENT_DIST=/app/public
USER node
EXPOSE 5000
CMD ["node", "src/server.js"]
