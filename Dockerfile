# The always-on server. Saved hearths live in /data: attach a disk there, or they are lost at every update.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.mjs store.mjs index.html style.css ./
COPY js js
COPY shared shared
COPY vendor vendor
COPY assets assets
ENV AERWILD_DATA=/data
CMD ["node", "server.mjs", "--online"]
