FROM node:26.13.1-alpine3.23 AS build
RUN npm install -g pnpm@11.9.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG PUBLIC_WEB_URL=http://localhost:4321/
ARG PUBLIC_DOCS_URL=http://localhost:4322
ARG PUBLIC_API_URL=http://localhost:8080
ARG PUBLIC_CMS_URL=http://localhost:8082
ARG PUBLIC_AUTH_URL=http://localhost:8083
ENV PUBLIC_WEB_URL=$PUBLIC_WEB_URL \
    PUBLIC_DOCS_URL=$PUBLIC_DOCS_URL \
    PUBLIC_API_URL=$PUBLIC_API_URL \
    PUBLIC_CMS_URL=$PUBLIC_CMS_URL \
    PUBLIC_AUTH_URL=$PUBLIC_AUTH_URL
RUN pnpm build

FROM alpine:3.23.3
RUN apk add --no-cache busybox-extras && adduser -D -H -u 10001 web
COPY --from=build --chown=web /app/dist /www
COPY httpd.conf /etc/httpd.conf
COPY --chmod=755 start.sh /start.sh
USER web
EXPOSE 4322
CMD ["/start.sh"]
