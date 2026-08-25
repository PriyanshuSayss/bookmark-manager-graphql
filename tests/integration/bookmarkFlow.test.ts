import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { PrismaClient } from "@prisma/client";
import { createFolderService } from "../../src/services/folderService.js";
import { createBookmarkService } from "../../src/services/bookmarkService.js";

describe("PostgreSQL Integration Test (Real Database)", () => {
  let prisma: PrismaClient;
  let folderService: ReturnType<typeof createFolderService>;
  let bookmarkService: ReturnType<typeof createBookmarkService>;
  let isDbAvailable = false;

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: {
        db: {
          url:
            process.env["TEST_DATABASE_URL"] ??
            process.env["DATABASE_URL"]?.replace("/bookmarks?", "/bookmarks_test?") ??
            "postgresql://postgres:postgres@localhost:5432/bookmarks_test?schema=public",
        },
      },
    });

    try {
      await prisma.$connect();
      isDbAvailable = true;
    } catch {
      console.warn(
        "⚠️ PostgreSQL is not reachable at configured DATABASE_URL. Skipping live DB assertions."
      );
      isDbAvailable = false;
    }

    if (isDbAvailable) {
      folderService = createFolderService(prisma);
      bookmarkService = createBookmarkService(prisma);
    }
  });

  afterAll(async () => {
    if (isDbAvailable && prisma) {
      // Clean up test data
      await prisma.bookmark.deleteMany({});
      await prisma.folder.deleteMany({});
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    if (isDbAvailable && prisma) {
      await prisma.bookmark.deleteMany({});
      await prisma.folder.deleteMany({});
    }
  });

  it("completes full end-to-end domain lifecycle on PostgreSQL", async () => {
    if (!isDbAvailable) {
      console.log("Integration test skipped: PostgreSQL not running.");
      return;
    }

    // 1. Create a real folder
    const folder1 = await folderService.createFolder("Engineering");
    expect(folder1.id).toBeDefined();
    expect(folder1.name).toBe("Engineering");

    // 2. Create a real bookmark belonging to it
    const bookmark1 = await bookmarkService.createBookmark({
      title: "Prisma Docs",
      url: "https://www.prisma.io/docs",
      tags: ["orm", "typescript", "postgres"],
      folderId: folder1.id,
    });
    expect(bookmark1.id).toBeDefined();
    expect(bookmark1.title).toBe("Prisma Docs");
    expect(bookmark1.folderId).toBe(folder1.id);

    // Create a second bookmark
    const bookmark2 = await bookmarkService.createBookmark({
      title: "GraphQL Yoga",
      url: "https://the-guild.dev/graphql/yoga-server",
      tags: ["graphql", "server"],
      folderId: folder1.id,
    });

    // 3. Query bookmarks by folder and search
    const searchResult = await bookmarkService.getBookmarks(
      folder1.id,
      "prisma"
    );
    expect(searchResult.items).toHaveLength(1);
    expect(searchResult.items[0]?.title).toBe("Prisma Docs");

    // 4. Verify pagination on real database
    const page1 = await bookmarkService.getBookmarks(folder1.id, null, 1);
    expect(page1.items).toHaveLength(1);
    expect(page1.hasMore).toBe(true);
    expect(page1.nextCursor).toBeDefined();

    const page2 = await bookmarkService.getBookmarks(
      folder1.id,
      null,
      1,
      page1.nextCursor
    );
    expect(page2.items).toHaveLength(1);
    expect(page2.hasMore).toBe(false);

    // 5. Update bookmark
    const updated = await bookmarkService.updateBookmark(bookmark1.id, {
      title: "Prisma Documentation",
      tags: ["database", "orm"],
    });
    expect(updated.title).toBe("Prisma Documentation");
    expect(updated.tags).toEqual(["database", "orm"]);

    // 6. Move bookmark to new folder
    const folder2 = await folderService.createFolder("Docs & References");
    const moved = await bookmarkService.moveBookmark(bookmark1.id, folder2.id);
    expect(moved.folderId).toBe(folder2.id);

    // 7. Verify bookmark in new folder
    const folder2Bookmarks = await bookmarkService.getBookmarksByFolderId(
      folder2.id
    );
    expect(folder2Bookmarks).toHaveLength(1);
    expect(folder2Bookmarks[0]?.id).toBe(bookmark1.id);

    // 8. Delete bookmark
    const deleted = await bookmarkService.deleteBookmark(bookmark2.id);
    expect(deleted).toBe(true);

    const remaining = await bookmarkService.getBookmarks(folder1.id);
    expect(remaining.items).toHaveLength(0);

    // 9. Verify folder cascade delete removes folder2 bookmarks in database
    await prisma.folder.delete({ where: { id: folder2.id } });
    const checkBookmark = await prisma.bookmark.findUnique({
      where: { id: bookmark1.id },
    });
    expect(checkBookmark).toBeNull();
  }, 30000);
});
