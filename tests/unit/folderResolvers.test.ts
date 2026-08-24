import { describe, it, expect, beforeEach } from "vitest";
import { folderResolvers } from "../../src/resolvers/folderResolvers.js";
import { createMockPrisma, asPrisma, type MockPrisma } from "../helpers/mockPrisma.js";
import type { GraphQLContext } from "../../src/types/graphql.js";

describe("folderResolvers", () => {
  let mockPrisma: MockPrisma;
  let context: GraphQLContext;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    context = { prisma: asPrisma(mockPrisma) };
  });

  describe("Query.folders", () => {
    it("delegates to folderService.getAllFolders", async () => {
      const mockFolders = [
        { id: "f1", name: "Folder 1", createdAt: new Date("2024-01-01") },
      ];
      mockPrisma.folder.findMany.mockResolvedValue(mockFolders);

      const result = await folderResolvers.Query.folders(null, {}, context);
      expect(result).toEqual(mockFolders);
      expect(mockPrisma.folder.findMany).toHaveBeenCalled();
    });
  });

  describe("Query.folder", () => {
    it("delegates to folderService.getFolderById", async () => {
      const mockFolder = { id: "f1", name: "Folder 1", createdAt: new Date("2024-01-01") };
      mockPrisma.folder.findUnique.mockResolvedValue(mockFolder);

      const result = await folderResolvers.Query.folder(null, { id: "f1" }, context);
      expect(result).toEqual(mockFolder);
    });
  });

  describe("Mutation.createFolder", () => {
    it("delegates to folderService.createFolder", async () => {
      const mockFolder = { id: "f1", name: "New Folder", createdAt: new Date("2024-01-01") };
      mockPrisma.folder.create.mockResolvedValue(mockFolder);

      const result = await folderResolvers.Mutation.createFolder(null, { name: "New Folder" }, context);
      expect(result).toEqual(mockFolder);
    });
  });

  describe("Folder field resolvers", () => {
    it("formats createdAt as ISO string", () => {
      const date = new Date("2024-01-01T12:00:00.000Z");
      const folder = { id: "f1", name: "Folder 1", createdAt: date };
      expect(folderResolvers.Folder.createdAt(folder)).toBe("2024-01-01T12:00:00.000Z");
    });

    it("resolves nested bookmarks for folder", async () => {
      const folder = { id: "f1", name: "Folder 1", createdAt: new Date() };
      const bookmarks = [
        {
          id: "b1",
          title: "B1",
          url: "https://example.com",
          tags: [],
          folderId: "f1",
          createdAt: new Date(),
        },
      ];
      mockPrisma.bookmark.findMany.mockResolvedValue(bookmarks);

      const result = await folderResolvers.Folder.bookmarks(folder, {}, context);
      expect(result).toEqual(bookmarks);
      expect(mockPrisma.bookmark.findMany).toHaveBeenCalledWith({
        where: { folderId: "f1" },
        orderBy: { createdAt: "asc" },
      });
    });
  });
});
