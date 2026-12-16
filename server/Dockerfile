FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

RUN mkdir -p uploads \
  && chown -R node:node uploads \
  && test -s public/index.html

USER node
EXPOSE 5000
CMD ["npm", "start"]