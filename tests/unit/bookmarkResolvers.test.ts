import { describe, it, expect, beforeEach } from "vitest";
import { bookmarkResolvers } from "../../src/resolvers/bookmarkResolvers.js";
import { createMockPrisma, asPrisma, type MockPrisma } from "../helpers/mockPrisma.js";
import type { GraphQLContext } from "../../src/types/graphql.js";

describe("bookmarkResolvers", () => {
  let mockPrisma: MockPrisma;
  let context: GraphQLContext;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    context = { prisma: asPrisma(mockPrisma) };
  });

  describe("Query.bookmarks", () => {
    it("delegates to bookmarkService.getBookmarks", async () => {
      mockPrisma.bookmark.findMany.mockResolvedValue([]);

      const result = await bookmarkResolvers.Query.bookmarks(
        null,
        { folderId: "f1", search: "test", take: 10, cursor: null },
        context
      );

      expect(result).toEqual({
        items: [],
        nextCursor: null,
        hasMore: false,
      });
    });
  });

  describe("Mutation.createBookmark", () => {
    it("delegates to bookmarkService.createBookmark", async () => {
      const mockCreated = {
        id: "b1",
        title: "Test",
        url: "https://example.com",
        tags: ["tag1"],
        folderId: "f1",
        createdAt: new Date(),
      };
      mockPrisma.folder.findUnique.mockResolvedValue({ id: "f1", name: "Folder 1" });
      mockPrisma.bookmark.create.mockResolvedValue(mockCreated);

      const result = await bookmarkResolvers.Mutation.createBookmark(
        null,
        {
          input: {
            title: "Test",
            url: "https://example.com",
            tags: ["tag1"],
            folderId: "f1",
          },
        },
        context
      );

      expect(result).toEqual(mockCreated);
    });
  });

  describe("Mutation.updateBookmark", () => {
    it("delegates to bookmarkService.updateBookmark", async () => {
      const existing = {
        id: "b1",
        title: "Test",
        url: "https://example.com",
        tags: [],
        folderId: "f1",
        createdAt: new Date(),
      };
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.update.mockResolvedValue({
        ...existing,
        title: "Updated",
      });

      const result = await bookmarkResolvers.Mutation.updateBookmark(
        null,
        { id: "b1", input: { title: "Updated" } },
        context
      );

      expect(result.title).toBe("Updated");
    });
  });

  describe("Mutation.deleteBookmark", () => {
    it("delegates to bookmarkService.deleteBookmark", async () => {
      const existing = {
        id: "b1",
        title: "Test",
        url: "https://example.com",
        tags: [],
        folderId: "f1",
        createdAt: new Date(),
      };
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.delete.mockResolvedValue(existing);

      const result = await bookmarkResolvers.Mutation.deleteBookmark(
        null,
        { id: "b1" },
        context
      );

      expect(result).toBe(true);
    });
  });

  describe("Mutation.moveBookmark", () => {
    it("delegates to bookmarkService.moveBookmark", async () => {
      const existing = {
        id: "b1",
        title: "Test",
        url: "https://example.com",
        tags: [],
        folderId: "f1",
        createdAt: new Date(),
      };
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.folder.findUnique.mockResolvedValue({ id: "f2", name: "Folder 2" });
      mockPrisma.bookmark.update.mockResolvedValue({
        ...existing,
        folderId: "f2",
      });

      const result = await bookmarkResolvers.Mutation.moveBookmark(
        null,
        { id: "b1", folderId: "f2" },
        context
      );

      expect(result.folderId).toBe("f2");
    });
  });

  describe("Bookmark field resolvers", () => {
    it("formats createdAt as ISO string", () => {
      const date = new Date("2024-01-01T12:00:00.000Z");
      const bookmark = {
        id: "b1",
        title: "Test",
        url: "https://example.com",
        tags: [],
        folderId: "f1",
        createdAt: date,
      };
      expect(bookmarkResolvers.Bookmark.createdAt(bookmark)).toBe("2024-01-01T12:00:00.000Z");
    });
  });
});
