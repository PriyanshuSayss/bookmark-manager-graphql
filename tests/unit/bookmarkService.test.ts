import { describe, it, expect, beforeEach } from "vitest";
import { createBookmarkService } from "../../src/services/bookmarkService.js";
import {
  createMockPrisma,
  asPrisma,
  type MockPrisma,
} from "../helpers/mockPrisma.js";

function makeBookmark(overrides: Record<string, unknown> = {}) {
  return {
    id: "b1",
    title: "GitHub",
    url: "https://github.com",
    tags: ["dev"],
    folderId: "f1",
    createdAt: new Date("2024-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

describe("BookmarkService", () => {
  let mockPrisma: MockPrisma;
  let service: ReturnType<typeof createBookmarkService>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    service = createBookmarkService(asPrisma(mockPrisma));
  });

  describe("createBookmark", () => {
    it("creates a bookmark with valid input", async () => {
      const bookmark = makeBookmark();
      mockPrisma.folder.findUnique.mockResolvedValue({ id: "f1", name: "Dev" });
      mockPrisma.bookmark.create.mockResolvedValue(bookmark);

      const result = await service.createBookmark({
        title: "GitHub",
        url: "https://github.com",
        tags: ["dev"],
        folderId: "f1",
      });

      expect(result.id).toBe("b1");
      expect(result.title).toBe("GitHub");
      expect(result.url).toBe("https://github.com");
      expect(result.tags).toEqual(["dev"]);
      expect(result.folderId).toBe("f1");
    });

    it("trims the title before creating", async () => {
      mockPrisma.folder.findUnique.mockResolvedValue({ id: "f1", name: "Dev" });
      mockPrisma.bookmark.create.mockResolvedValue(
        makeBookmark({ title: "Trimmed" })
      );

      await service.createBookmark({
        title: "  Trimmed  ",
        url: "https://example.com",
        tags: [],
        folderId: "f1",
      });

      expect(mockPrisma.bookmark.create).toHaveBeenCalledWith({
        data: {
          title: "Trimmed",
          url: "https://example.com",
          tags: [],
          folderId: "f1",
        },
      });
    });

    it("throws for empty title", async () => {
      await expect(
        service.createBookmark({
          title: "",
          url: "https://example.com",
          tags: [],
          folderId: "f1",
        })
      ).rejects.toThrow("Bookmark title cannot be empty");
    });

    it("throws for whitespace-only title", async () => {
      await expect(
        service.createBookmark({
          title: "   ",
          url: "https://example.com",
          tags: [],
          folderId: "f1",
        })
      ).rejects.toThrow("Bookmark title cannot be empty");
    });

    it("throws for invalid URL", async () => {
      await expect(
        service.createBookmark({
          title: "Test",
          url: "not-a-url",
          tags: [],
          folderId: "f1",
        })
      ).rejects.toThrow("Invalid bookmark URL");
    });

    it("throws for ftp URL", async () => {
      await expect(
        service.createBookmark({
          title: "Test",
          url: "ftp://example.com",
          tags: [],
          folderId: "f1",
        })
      ).rejects.toThrow("Invalid bookmark URL");
    });

    it("throws when folder does not exist", async () => {
      mockPrisma.folder.findUnique.mockResolvedValue(null);

      await expect(
        service.createBookmark({
          title: "Test",
          url: "https://example.com",
          tags: [],
          folderId: "nonexistent",
        })
      ).rejects.toThrow("Folder not found");
    });
  });

  describe("getBookmarks", () => {
    it("returns bookmarks with default pagination", async () => {
      const bookmarks = [makeBookmark()];
      mockPrisma.bookmark.findMany.mockResolvedValue(bookmarks);

      const result = await service.getBookmarks();

      expect(result.items).toEqual(bookmarks);
      expect(result.hasMore).toBe(false);
      expect(result.nextCursor).toBeNull();
    });

    it("filters by folderId", async () => {
      mockPrisma.bookmark.findMany.mockResolvedValue([]);

      await service.getBookmarks("f1");

      const call = mockPrisma.bookmark.findMany.mock.calls[0] as [
        { where: { folderId?: string } }
      ];
      expect(call[0].where.folderId).toBe("f1");
    });

    it("filters by search term (title substring)", async () => {
      mockPrisma.bookmark.findMany.mockResolvedValue([]);

      await service.getBookmarks(null, "github");

      const call = mockPrisma.bookmark.findMany.mock.calls[0] as [
        { where: { title?: { contains: string; mode: string } } }
      ];
      expect(call[0].where.title).toEqual({
        contains: "github",
        mode: "insensitive",
      });
    });

    it("combines folderId and search filters", async () => {
      mockPrisma.bookmark.findMany.mockResolvedValue([]);

      await service.getBookmarks("f1", "test");

      const call = mockPrisma.bookmark.findMany.mock.calls[0] as [
        {
          where: {
            folderId?: string;
            title?: { contains: string; mode: string };
          };
        }
      ];
      expect(call[0].where.folderId).toBe("f1");
      expect(call[0].where.title).toEqual({
        contains: "test",
        mode: "insensitive",
      });
    });

    it("returns hasMore=true when more items exist", async () => {
      // Request take=2, return 3 items → hasMore=true
      const bookmarks = [
        makeBookmark({ id: "b1" }),
        makeBookmark({ id: "b2" }),
        makeBookmark({ id: "b3" }),
      ];
      mockPrisma.bookmark.findMany.mockResolvedValue(bookmarks);

      const result = await service.getBookmarks(null, null, 2);

      expect(result.items).toHaveLength(2);
      expect(result.hasMore).toBe(true);
      expect(result.nextCursor).toBeDefined();
      expect(result.nextCursor).not.toBeNull();
    });

    it("returns hasMore=false when no more items", async () => {
      const bookmarks = [makeBookmark({ id: "b1" })];
      mockPrisma.bookmark.findMany.mockResolvedValue(bookmarks);

      const result = await service.getBookmarks(null, null, 5);

      expect(result.items).toHaveLength(1);
      expect(result.hasMore).toBe(false);
      expect(result.nextCursor).toBeNull();
    });

    it("paginates across multiple requests using cursor", async () => {
      // First request: return 3 items for take=2
      const page1Items = [
        makeBookmark({
          id: "b1",
          createdAt: new Date("2024-01-01T00:00:00.000Z"),
        }),
        makeBookmark({
          id: "b2",
          createdAt: new Date("2024-01-02T00:00:00.000Z"),
        }),
        makeBookmark({
          id: "b3",
          createdAt: new Date("2024-01-03T00:00:00.000Z"),
        }),
      ];
      mockPrisma.bookmark.findMany.mockResolvedValue(page1Items);

      const page1 = await service.getBookmarks(null, null, 2);
      expect(page1.items).toHaveLength(2);
      expect(page1.hasMore).toBe(true);
      expect(page1.nextCursor).toBeDefined();
      expect(page1.nextCursor).not.toBeNull();

      // Second request: use cursor, return 1 item
      const page2Items = [
        makeBookmark({
          id: "b3",
          createdAt: new Date("2024-01-03T00:00:00.000Z"),
        }),
      ];
      mockPrisma.bookmark.findMany.mockResolvedValue(page2Items);

      const page2 = await service.getBookmarks(
        null,
        null,
        2,
        page1.nextCursor ?? ""
      );
      expect(page2.items).toHaveLength(1);
      expect(page2.hasMore).toBe(false);
      expect(page2.nextCursor).toBeNull();
    });

    it("paginates through 5+ records across multiple pages with zero overlap until completion", async () => {
      // 5 bookmarks created chronologically
      const allBookmarks = [
        makeBookmark({ id: "b1", title: "Site 1", createdAt: new Date("2024-01-01T00:00:00.000Z") }),
        makeBookmark({ id: "b2", title: "Site 2", createdAt: new Date("2024-01-02T00:00:00.000Z") }),
        makeBookmark({ id: "b3", title: "Site 3", createdAt: new Date("2024-01-03T00:00:00.000Z") }),
        makeBookmark({ id: "b4", title: "Site 4", createdAt: new Date("2024-01-04T00:00:00.000Z") }),
        makeBookmark({ id: "b5", title: "Site 5", createdAt: new Date("2024-01-05T00:00:00.000Z") }),
      ];

      // Page 1: request take=2 -> return 3 items [b1, b2, b3] (b3 is lookahead)
      mockPrisma.bookmark.findMany.mockResolvedValueOnce(allBookmarks.slice(0, 3));
      const page1 = await service.getBookmarks(null, null, 2);
      expect(page1.items).toHaveLength(2);
      expect(page1.items.map((b) => b.id)).toEqual(["b1", "b2"]);
      expect(page1.hasMore).toBe(true);
      expect(page1.nextCursor).toBeDefined();
      expect(page1.nextCursor).not.toBeNull();

      // Page 2: request take=2 with page1 cursor -> return 3 items [b3, b4, b5] (b5 is lookahead)
      mockPrisma.bookmark.findMany.mockResolvedValueOnce(allBookmarks.slice(2, 5));
      const page2 = await service.getBookmarks(null, null, 2, page1.nextCursor ?? "");
      expect(page2.items).toHaveLength(2);
      expect(page2.items.map((b) => b.id)).toEqual(["b3", "b4"]);
      expect(page2.hasMore).toBe(true);
      expect(page2.nextCursor).toBeDefined();
      expect(page2.nextCursor).not.toBeNull();

      // Page 3: request take=2 with page2 cursor -> return 1 item [b5] (no lookahead, end of results)
      mockPrisma.bookmark.findMany.mockResolvedValueOnce(allBookmarks.slice(4, 5));
      const page3 = await service.getBookmarks(null, null, 2, page2.nextCursor ?? "");
      expect(page3.items).toHaveLength(1);
      expect(page3.items.map((b) => b.id)).toEqual(["b5"]);
      expect(page3.hasMore).toBe(false);
      expect(page3.nextCursor).toBeNull();

      // Verify zero overlap across all pages
      const collectedIds = [
        ...page1.items.map((b) => b.id),
        ...page2.items.map((b) => b.id),
        ...page3.items.map((b) => b.id),
      ];
      expect(collectedIds).toEqual(["b1", "b2", "b3", "b4", "b5"]);
      expect(new Set(collectedIds).size).toBe(5);
    });

    it("throws for invalid cursor", async () => {
      await expect(
        service.getBookmarks(null, null, 10, "not-a-valid-cursor")
      ).rejects.toThrow("Invalid pagination cursor");
    });

    it("throws for cursor with missing fields", async () => {
      const badCursor = Buffer.from(JSON.stringify({ id: "b1" })).toString(
        "base64"
      );
      await expect(
        service.getBookmarks(null, null, 10, badCursor)
      ).rejects.toThrow("Invalid pagination cursor");
    });

    it("throws for cursor with invalid date", async () => {
      const badCursor = Buffer.from(
        JSON.stringify({ createdAt: "not-a-date", id: "b1" })
      ).toString("base64");
      await expect(
        service.getBookmarks(null, null, 10, badCursor)
      ).rejects.toThrow("Invalid pagination cursor");
    });
  });

  describe("updateBookmark", () => {
    it("updates bookmark title", async () => {
      const existing = makeBookmark();
      const updated = makeBookmark({ title: "Updated Title" });
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.update.mockResolvedValue(updated);

      const result = await service.updateBookmark("b1", {
        title: "Updated Title",
      });

      expect(result.title).toBe("Updated Title");
    });

    it("updates bookmark url", async () => {
      const existing = makeBookmark();
      const updated = makeBookmark({ url: "https://updated.com" });
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.update.mockResolvedValue(updated);

      const result = await service.updateBookmark("b1", {
        url: "https://updated.com",
      });

      expect(result.url).toBe("https://updated.com");
    });

    it("updates bookmark tags", async () => {
      const existing = makeBookmark();
      const updated = makeBookmark({ tags: ["new-tag"] });
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.update.mockResolvedValue(updated);

      const result = await service.updateBookmark("b1", {
        tags: ["new-tag"],
      });

      expect(result.tags).toEqual(["new-tag"]);
    });

    it("validates title when provided", async () => {
      const existing = makeBookmark();
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);

      await expect(
        service.updateBookmark("b1", { title: "" })
      ).rejects.toThrow("Bookmark title cannot be empty");
    });

    it("validates URL when provided", async () => {
      const existing = makeBookmark();
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);

      await expect(
        service.updateBookmark("b1", { url: "bad-url" })
      ).rejects.toThrow("Invalid bookmark URL");
    });

    it("throws when bookmark does not exist", async () => {
      mockPrisma.bookmark.findUnique.mockResolvedValue(null);

      await expect(
        service.updateBookmark("nonexistent", { title: "Test" })
      ).rejects.toThrow("Bookmark not found");
    });
  });

  describe("deleteBookmark", () => {
    it("deletes an existing bookmark and returns true", async () => {
      const existing = makeBookmark();
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.bookmark.delete.mockResolvedValue(existing);

      const result = await service.deleteBookmark("b1");

      expect(result).toBe(true);
      expect(mockPrisma.bookmark.delete).toHaveBeenCalledWith({
        where: { id: "b1" },
      });
    });

    it("throws when bookmark does not exist", async () => {
      mockPrisma.bookmark.findUnique.mockResolvedValue(null);

      await expect(service.deleteBookmark("nonexistent")).rejects.toThrow(
        "Bookmark not found"
      );
    });
  });

  describe("moveBookmark", () => {
    it("moves a bookmark to a different folder", async () => {
      const existing = makeBookmark({ folderId: "f1" });
      const moved = makeBookmark({ folderId: "f2" });
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.folder.findUnique.mockResolvedValue({
        id: "f2",
        name: "Other",
      });
      mockPrisma.bookmark.update.mockResolvedValue(moved);

      const result = await service.moveBookmark("b1", "f2");

      expect(result.folderId).toBe("f2");
      expect(mockPrisma.bookmark.update).toHaveBeenCalledWith({
        where: { id: "b1" },
        data: { folderId: "f2" },
      });
    });

    it("throws when bookmark does not exist", async () => {
      mockPrisma.bookmark.findUnique.mockResolvedValue(null);

      await expect(service.moveBookmark("nonexistent", "f2")).rejects.toThrow(
        "Bookmark not found"
      );
    });

    it("throws when target folder does not exist", async () => {
      const existing = makeBookmark();
      mockPrisma.bookmark.findUnique.mockResolvedValue(existing);
      mockPrisma.folder.findUnique.mockResolvedValue(null);

      await expect(service.moveBookmark("b1", "nonexistent")).rejects.toThrow(
        "Folder not found"
      );
    });
  });

  describe("getBookmarksByFolderId", () => {
    it("returns bookmarks for a specific folder", async () => {
      const bookmarks = [
        makeBookmark({ id: "b1", folderId: "f1" }),
        makeBookmark({ id: "b2", folderId: "f1" }),
      ];
      mockPrisma.bookmark.findMany.mockResolvedValue(bookmarks);

      const result = await service.getBookmarksByFolderId("f1");

      expect(result).toHaveLength(2);
      expect(result[0]?.folderId).toBe("f1");
      expect(result[1]?.folderId).toBe("f1");
    });
  });
});
