FROM node:24-alpine AS client-build
WORKDIR /workspace/client

COPY client/package*.json ./
RUN npm ci

COPY client/ ./
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app/server
ENV NODE_ENV=production

COPY server/package*.json ./
RUN npm ci --omit=dev

COPY server/ ./
COPY --from=client-build /workspace/client/dist ./public

RUN mkdir -p uploads \
  && chown -R node:node uploads \
  && test -s public/index.html

USER node
EXPOSE 5000
CMD ["npm", "start"]
