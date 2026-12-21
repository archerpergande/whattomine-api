FROM node:24-bookworm-slim AS dependencies
WORKDIR /app/mock
COPY mock/package*.json ./
COPY mock/packages/domain/package.json ./packages/domain/package.json
COPY mock/packages/stubs/package.json ./packages/stubs/package.json
COPY mock/packages/openapi/package.json ./packages/openapi/package.json
RUN npm ci --ignore-scripts

FROM dependencies AS source
COPY mock/packages/domain/src ./packages/domain/src
COPY mock/tsconfig.json ./
COPY mock/packages/stubs/src ./packages/stubs/src
COPY mock/packages/stubs/tsconfig.json ./packages/stubs/
COPY mock/packages/openapi/src ./packages/openapi/src
COPY mock/packages/openapi/tsconfig.json ./packages/openapi/
COPY mock/src ./src

FROM source AS test
COPY mock/jest*.cjs ./
COPY mock/tests ./tests
COPY mock/packages/openapi/jest.config.cjs ./packages/openapi/
COPY mock/packages/openapi/tests ./packages/openapi/tests
COPY mock/packages/stubs/jest.config.cjs ./packages/stubs/
COPY mock/packages/stubs/tests ./packages/stubs/tests
COPY spec/openapi.yaml /app/spec/openapi.yaml
CMD ["npm", "test"]

FROM source AS build
RUN npm run build && npm prune --omit=dev --ignore-scripts

FROM node:24-bookworm-slim AS production
WORKDIR /app/mock
COPY --from=build /app/mock/node_modules ./node_modules
COPY --from=build /app/mock/dist ./dist
COPY --from=build /app/mock/packages/stubs/dist ./packages/stubs/dist
COPY --from=build /app/mock/packages/stubs/package.json ./packages/stubs/package.json
COPY --from=build /app/mock/packages/domain ./packages/domain
COPY --from=build /app/mock/packages/openapi/dist ./packages/openapi/dist
COPY --from=build /app/mock/packages/openapi/package.json ./packages/openapi/package.json
COPY spec/openapi.yaml /app/spec/openapi.yaml
USER node
ENV HOST=0.0.0.0
EXPOSE 4012
CMD ["node", "dist/server.js"]
