import type { PrismaClient, Bookmark, Prisma } from "@prisma/client";
import { GraphQLError } from "graphql";
import { validateTitle, validateUrl } from "../validation/bookmarkValidation.js";
import type {
  CreateBookmarkInput,
  UpdateBookmarkInput,
  BookmarkConnection,
  PaginationCursor,
} from "../types/graphql.js";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/** Encode a pagination cursor to a Base64 string */
function encodeCursor(cursor: PaginationCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64");
}

/** Decode a Base64 pagination cursor string */
function decodeCursor(cursorStr: string): PaginationCursor {
  try {
    const decoded = Buffer.from(cursorStr, "base64").toString("utf-8");
    const parsed: unknown = JSON.parse(decoded);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("createdAt" in parsed) ||
      !("id" in parsed)
    ) {
      throw new Error("Invalid cursor structure");
    }

    const cursor = parsed as Record<string, unknown>;

    if (typeof cursor["createdAt"] !== "string" || typeof cursor["id"] !== "string") {
      throw new Error("Invalid cursor field types");
    }

    // Validate the date is parseable
    const date = new Date(cursor["createdAt"]);
    if (isNaN(date.getTime())) {
      throw new Error("Invalid cursor date");
    }

    return { createdAt: cursor["createdAt"], id: cursor["id"] as string };
  } catch {
    throw new GraphQLError("Invalid pagination cursor");
  }
}

export function createBookmarkService(prisma: PrismaClient) {
  return {
    async createBookmark(input: CreateBookmarkInput): Promise<Bookmark> {
      const validatedTitle = validateTitle(input.title);
      validateUrl(input.url);

      // Verify folder exists
      const folder = await prisma.folder.findUnique({
        where: { id: input.folderId },
      });
      if (!folder) {
        throw new GraphQLError("Folder not found");
      }

      return prisma.bookmark.create({
        data: {
          title: validatedTitle,
          url: input.url,
          tags: input.tags,
          folderId: input.folderId,
        },
      });
    },

    async getBookmarks(
      folderId?: string | null,
      search?: string | null,
      take?: number | null,
      cursor?: string | null
    ): Promise<BookmarkConnection> {
      const pageSize = Math.min(
        Math.max(take ?? DEFAULT_PAGE_SIZE, 1),
        MAX_PAGE_SIZE
      );

      const where: Prisma.BookmarkWhereInput = {};

      if (folderId) {
        where.folderId = folderId;
      }

      if (search) {
        where.title = {
          contains: search,
          mode: "insensitive",
        };
      }

      // Build cursor condition for pagination
      if (cursor) {
        const decoded = decodeCursor(cursor);
        const cursorDate = new Date(decoded.createdAt);

        where.OR = [
          { createdAt: { gt: cursorDate } },
          {
            createdAt: { equals: cursorDate },
            id: { gt: decoded.id },
          },
        ];
      }

      // Fetch one extra to determine hasMore
      const bookmarks = await prisma.bookmark.findMany({
        where,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: pageSize + 1,
      });

      const hasMore = bookmarks.length > pageSize;
      const items = hasMore ? bookmarks.slice(0, pageSize) : bookmarks;

      const lastItem = items[items.length - 1];
      const nextCursor = hasMore && lastItem
        ? encodeCursor({
            createdAt: lastItem.createdAt.toISOString(),
            id: lastItem.id,
          })
        : null;

      return { items, nextCursor, hasMore };
    },

    async updateBookmark(
      id: string,
      input: UpdateBookmarkInput
    ): Promise<Bookmark> {
      // Verify bookmark exists
      const existing = await prisma.bookmark.findUnique({ where: { id } });
      if (!existing) {
        throw new GraphQLError("Bookmark not found");
      }

      const data: Prisma.BookmarkUpdateInput = {};

      if (input.title !== undefined && input.title !== null) {
        data.title = validateTitle(input.title);
      }

      if (input.url !== undefined && input.url !== null) {
        validateUrl(input.url);
        data.url = input.url;
      }

      if (input.tags !== undefined && input.tags !== null) {
        data.tags = input.tags;
      }

      return prisma.bookmark.update({
        where: { id },
        data,
      });
    },

    async deleteBookmark(id: string): Promise<boolean> {
      const existing = await prisma.bookmark.findUnique({ where: { id } });
      if (!existing) {
        throw new GraphQLError("Bookmark not found");
      }

      await prisma.bookmark.delete({ where: { id } });
      return true;
    },

    async moveBookmark(id: string, folderId: string): Promise<Bookmark> {
      // Verify bookmark exists
      const existing = await prisma.bookmark.findUnique({ where: { id } });
      if (!existing) {
        throw new GraphQLError("Bookmark not found");
      }

      // Verify target folder exists
      const folder = await prisma.folder.findUnique({
        where: { id: folderId },
      });
      if (!folder) {
        throw new GraphQLError("Folder not found");
      }

      return prisma.bookmark.update({
        where: { id },
        data: { folderId },
      });
    },

    async getBookmarksByFolderId(folderId: string): Promise<Bookmark[]> {
      return prisma.bookmark.findMany({
        where: { folderId },
        orderBy: { createdAt: "asc" },
      });
    },
  };
}

export type BookmarkService = ReturnType<typeof createBookmarkService>;
