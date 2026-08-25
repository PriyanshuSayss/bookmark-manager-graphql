# Bookmark Manager GraphQL API

A production-quality Bookmark Manager GraphQL API built with **Bun**, **TypeScript**, **GraphQL Yoga** (schema-first), **Prisma ORM**, and **PostgreSQL**.

---

## 1. Project Overview

The **Bookmark Manager GraphQL API** allows users to organize bookmarks within folders. Features include:
- Creating, listing, and inspecting folders with nested bookmarks.
- Creating, updating, deleting, and moving bookmarks between folders.
- Searching bookmarks by title substring and filtering by folder.
- Stable, deterministic **cursor-based pagination**.
- Input validation (valid URLs, non-empty titles) with clean GraphQL domain error responses.

---

## 2. Tech Stack

- **Runtime**: [Bun](https://bun.sh/)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict Mode, 0% `any`)
- **GraphQL Server**: [GraphQL Yoga](https://the-guild.dev/graphql/yoga-server) (Schema-first)
- **Database ORM**: [Prisma ORM](https://www.prisma.io/)
- **Database**: [PostgreSQL 16](https://www.postgresql.org/) (Docker Compose)
- **Testing**: [Vitest](https://vitest.dev/)
- **Linting**: [ESLint](https://eslint.org/) (TypeScript ESLint v9 Flat Config)

---

## 3. Setup & Getting Started

### Prerequisites
- [Bun](https://bun.sh/) (v1.0+)
- [Docker & Docker Compose](https://www.docker.com/)

### Quickstart

```bash
# 1. Clone the repository
git clone https://github.com/PriyanshuSayss/bookmark-manager-graphql.git
cd bookmark-manager-graphql

# 2. Start PostgreSQL container
docker compose up -d

# 3. Install dependencies
bun install

# 4. Generate Prisma Client & apply migrations
bun run gendb
bun run migrate

# 5. Start the development server
bun run dev
```

The GraphQL API and interactive GraphiQL playground will be accessible at:
```
http://localhost:4000/graphql
```

---

## 4. Environment Variables

Create a `.env` file in the root directory (or copy from `.env.example`):

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/bookmarks?schema=public` |
| `PORT` | HTTP port for GraphQL Yoga | `4000` |
| `TEST_DATABASE_URL` | *(Optional)* PostgreSQL URL for integration tests | `postgresql://postgres:postgres@localhost:5432/bookmarks_test?schema=public` |

---

## 5. Database Architecture

- **PostgreSQL**: Runs locally via Docker Compose (`postgres:16-alpine`).
- **Prisma Schema**: Defined in [`prisma/schema.prisma`](prisma/schema.prisma) with two core models:
  - `Folder`: `id` (UUID), `name`, `createdAt`, `bookmarks` (1:many relation)
  - `Bookmark`: `id` (UUID), `title`, `url`, `tags`, `folderId` (FK), `createdAt`
- **Referential Integrity**: Cascading delete is configured on folder deletion.
- **Indexes**:
  - `folderId` index for fast lookups by folder.
  - Composite index `[createdAt, id]` for deterministic cursor-based pagination.
- **Migrations**: Generated via Prisma CLI (`bunx prisma migrate dev --name init`).

---

## 6. GraphQL API Documentation

### Queries

#### `folders`
Returns all folders ordered chronologically.

```graphql
query GetFolders {
  folders {
    id
    name
    createdAt
  }
}
```

#### `folder(id: ID!)`
Returns a single folder by ID along with its nested bookmarks.

```graphql
query GetFolder {
  folder(id: "c7b5f928-8d2a-4a6c-9c60-e4b789182390") {
    id
    name
    createdAt
    bookmarks {
      id
      title
      url
      tags
      createdAt
    }
  }
}
```

#### `bookmarks(folderId: ID, search: String, take: Int, cursor: String)`
Returns bookmarks with optional folder filtering, title substring search, and cursor pagination.

```graphql
query GetBookmarks {
  bookmarks(
    folderId: "c7b5f928-8d2a-4a6c-9c60-e4b789182390"
    search: "docs"
    take: 10
  ) {
    items {
      id
      title
      url
      tags
      createdAt
    }
    nextCursor
    hasMore
  }
}
```

---

### Mutations

#### `createFolder(name: String!)`
Creates a new folder. Fails if name is empty or whitespace-only.

```graphql
mutation CreateFolder {
  createFolder(name: "Development") {
    id
    name
    createdAt
  }
}
```

#### `createBookmark(input: CreateBookmarkInput!)`
Creates a bookmark in the specified folder. Validates title non-emptiness and URL protocol (`http:` / `https:`).

```graphql
mutation CreateBookmark {
  createBookmark(
    input: {
      title: "Prisma Documentation"
      url: "https://www.prisma.io/docs"
      tags: ["orm", "typescript", "postgres"]
      folderId: "c7b5f928-8d2a-4a6c-9c60-e4b789182390"
    }
  ) {
    id
    title
    url
    tags
    folderId
    createdAt
  }
}
```

#### `updateBookmark(id: ID!, input: UpdateBookmarkInput!)`
Updates title, url, or tags of an existing bookmark.

```graphql
mutation UpdateBookmark {
  updateBookmark(
    id: "9b3c4a6e-7210-4d51-8e54-8c9e7428f521"
    input: {
      title: "Prisma ORM Guides"
      tags: ["prisma", "database"]
    }
  ) {
    id
    title
    url
    tags
  }
}
```

#### `deleteBookmark(id: ID!)`
Deletes a bookmark by ID.

```graphql
mutation DeleteBookmark {
  deleteBookmark(id: "9b3c4a6e-7210-4d51-8e54-8c9e7428f521")
}
```

#### `moveBookmark(id: ID!, folderId: ID!)`
Moves an existing bookmark to a new target folder after validating both exist.

```graphql
mutation MoveBookmark {
  moveBookmark(
    id: "9b3c4a6e-7210-4d51-8e54-8c9e7428f521"
    folderId: "e2f1a8c4-1234-4567-89ab-cdef01234567"
  ) {
    id
    title
    folderId
  }
}
```

---

## 7. Pagination Strategy

The API implements **opaque, deterministic cursor-based pagination**:
1. **Ordering**: Bookmarks are ordered by `(createdAt ASC, id ASC)`. Because timestamps may collide, the primary key `id` guarantees total ordering.
2. **Cursor Encoding**: Cursors are Base64-encoded JSON payloads containing `{ "createdAt": "<ISO-String>", "id": "<UUID>" }`. This hides database internals from API consumers while remaining stateless.
3. **`take + 1` Lookahead**: When `take` is requested (e.g. `take: 10`), the server queries `11` items. If 11 items are returned, `hasMore` is set to `true`, `nextCursor` is generated from the 10th item, and only 10 items are returned in `items`.
4. **Filtering Compatibility**: Pagination works simultaneously with `folderId` and `search` parameters.
5. **Cursor Validation**: Invalid or malformed cursor strings are caught and return a clear `GraphQLError("Invalid pagination cursor")`.

---

## 8. Testing

### Unit Tests
Unit tests use **Vitest** with fully isolated Prisma mocks to test resolvers, services, validation rules, and error handling without external dependencies:

```bash
bun test
# or with vitest directly
bun run test
```

### PostgreSQL Integration Tests
Live integration tests run against the real PostgreSQL container configured in `docker-compose.yml`:

```bash
# Ensure postgres container is up
docker compose up -d

# Run integration tests
bun run test:integration
```

---

## 9. Linting and Type Checking

The codebase enforces strict TypeScript (`strict: true`, no `any`, explicit types) and ESLint rules.

```bash
# Run ESLint
bun run lint

# Run TypeScript type check
bun run typecheck

# Run complete sanity verification (lint + typecheck + tests)
bun run sanity
```

---

## 10. How I'd Extend This for Production

If extending this application for large-scale production use, I would add:
- **Authentication & Authorization**: JWT or session-based authentication with user-scoped folders/bookmarks.
- **Full-Text Search**: PostgreSQL `tsvector` + `tsquery` with GIN indexes, or integrating Elasticsearch/Meilisearch for typo-tolerant fuzzy bookmark search.
- **Caching Layer**: Redis-backed cache for folder trees and popular bookmark queries with cache invalidation hooks.
- **Observability & Tracing**: OpenTelemetry instrumentation, Prometheus metrics (request latency, resolver timings), and structured JSON logging.
- **Rate Limiting & Query Complexity**: Complexity limiting on GraphQL queries to prevent deeply nested resource exhaustion attacks.
- **API Versioning & Schema Governance**: Deprecation strategies and schema registry checks (e.g., GraphQL Hive).
