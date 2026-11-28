FROM node:20 AS deps

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

# Verificações + testes unitários (Chromium headless). Usado pelo deploy antes de publicar:
#   docker build --target test .
FROM deps AS test

RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium \
 && rm -rf /var/lib/apt/lists/*

ENV CHROME_BIN=/usr/bin/chromium

RUN npm run lint:styles && npm run check:ui && npm run test:ci

FROM deps AS build

# Estilos só com tokens e regras de UI/dependência (spec 002) antes do build de produção
RUN npm run lint:styles && npm run check:ui && npm run build

FROM nginx:alpine

RUN rm -rf /usr/share/nginx/html/*

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist/matia-frontend/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
