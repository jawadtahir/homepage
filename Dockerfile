# syntax=docker/dockerfile:1
# Stages: test (Playwright suite against the real build) and production
# (the static build behind unprivileged nginx). CI builds `test` first and
# pushes `production` only if it passes, for amd64 (home) and arm64 (oracle).
# Node always runs on the builder's own platform: its output is static files,
# so only the final nginx stage differs per platform and no emulation is needed.

FROM --platform=$BUILDPLATFORM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS build
COPY . .
# The live blog's feed; if it cannot be read, the posts are left out.
ARG BLOG_FEED_URL=https://blog.jawadtahir.de/rss/
RUN npx astro check && BLOG_FEED_URL="$BLOG_FEED_URL" npx astro build

FROM mcr.microsoft.com/playwright:v1.65.1-noble AS test
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx playwright test

FROM nginxinc/nginx-unprivileged:1.29-alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
