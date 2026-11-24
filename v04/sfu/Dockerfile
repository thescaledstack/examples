# mediasoup runs a native C++ worker. The prebuilt binary it downloads did not run on this kernel (Docker Desktop VM),
# so the worker is compiled in a full Debian build stage and only the binary is copied into the slim runtime image.
FROM node:24 AS build
WORKDIR /app
# MEDIASOUP_SKIP_WORKER_PREBUILT_DOWNLOAD: go straight to compiling (the download + check alone cost 10 minutes here).
# The worker build needs pip; Debian marks pip as "externally managed", hence PIP_BREAK_SYSTEM_PACKAGES.
ENV MAKEFLAGS=-j8 MEDIASOUP_SKIP_WORKER_PREBUILT_DOWNLOAD=true PIP_BREAK_SYSTEM_PACKAGES=1
RUN apt-get update && apt-get install -y --no-install-recommends python3-pip && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY client ./client
RUN npx vite build client \
 && cp node_modules/mediasoup/worker/out/Release/mediasoup-worker /mediasoup-worker \
 && npm prune --omit=dev \
 && rm -rf node_modules/mediasoup/worker

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=3002 MEDIASOUP_WORKER_BIN=/usr/local/bin/mediasoup-worker
COPY --from=build /mediasoup-worker /usr/local/bin/mediasoup-worker
COPY --from=build /app/node_modules ./node_modules
COPY package*.json ./
COPY server ./server
COPY --from=build /app/client/dist ./client/dist
USER node
EXPOSE 3002
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s CMD node -e "fetch('http://127.0.0.1:3002/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.mjs"]
