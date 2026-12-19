FROM node:24-bookworm-slim AS build
WORKDIR /app/mock3
COPY mock3/package*.json ./
COPY mock3/packages/domain/package.json ./packages/domain/package.json
COPY mock3/packages/stubs/package.json ./packages/stubs/package.json
COPY mock3/packages/openapi/package.json ./packages/openapi/package.json
RUN npm ci --ignore-scripts
COPY mock3/packages/domain/src ./packages/domain/src
COPY mock3/tsconfig.json ./
COPY mock3/packages/stubs/src ./packages/stubs/src
COPY mock3/packages/stubs/tsconfig.json ./packages/stubs/
COPY mock3/packages/openapi/src ./packages/openapi/src
COPY mock3/packages/openapi/tsconfig.json ./packages/openapi/
COPY mock3/src ./src
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-bookworm-slim
WORKDIR /app/mock3
COPY --from=build /app/mock3/node_modules ./node_modules
COPY --from=build /app/mock3/dist ./dist
COPY --from=build /app/mock3/packages/stubs/dist ./packages/stubs/dist
COPY --from=build /app/mock3/packages/stubs/package.json ./packages/stubs/package.json
COPY --from=build /app/mock3/packages/domain ./packages/domain
COPY --from=build /app/mock3/packages/openapi/dist ./packages/openapi/dist
COPY --from=build /app/mock3/packages/openapi/package.json ./packages/openapi/package.json
COPY spec/openapi.yaml /app/spec/openapi.yaml
USER node
ENV HOST=0.0.0.0
EXPOSE 4012
CMD ["node", "dist/server.js"]
