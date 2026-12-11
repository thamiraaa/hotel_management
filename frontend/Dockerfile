FROM node:22-alpine AS build
WORKDIR /app
ARG VITE_API_BASE_URL=
ARG VITE_API_ALLOWED_ORIGINS=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_API_ALLOWED_ORIGINS=$VITE_API_ALLOWED_ORIGINS
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci
COPY frontend ./frontend
RUN npm --workspace frontend run build

FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080
