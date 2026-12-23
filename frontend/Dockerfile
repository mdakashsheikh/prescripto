FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# The address of the API is fixed at build time
ARG API_URL=http://backend:4000
ENV API_URL=$API_URL STANDALONE=true
RUN npm run build

FROM node:24-slim
WORKDIR /app
ARG API_URL=http://backend:4000
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 API_URL=$API_URL
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
USER node
CMD ["node", "server.js"]
