FROM oven/bun:1-alpine AS base
WORKDIR /app

# Install dependencies
COPY package.json bun.lock ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile
RUN bun run gendb

# Copy source
COPY . .

EXPOSE 4000
CMD ["bun", "src/server.ts"]
