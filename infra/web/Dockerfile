FROM node:22-alpine AS build
WORKDIR /app
COPY apps/web/package.json apps/web/package-lock.json ./
RUN npm ci
COPY apps/web/index.html apps/web/vite.config.ts apps/web/tsconfig.json apps/web/tsconfig.node.json ./
COPY apps/web/public ./public
COPY apps/web/src ./src
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_MAP_STYLE_URL=
ARG VITE_MAP_API_KEY=
ARG VITE_GEOCODER_URL=https://nominatim.openstreetmap.org/search
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_MAP_STYLE_URL=$VITE_MAP_STYLE_URL
ENV VITE_MAP_API_KEY=$VITE_MAP_API_KEY
ENV VITE_GEOCODER_URL=$VITE_GEOCODER_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY infra/web/nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
