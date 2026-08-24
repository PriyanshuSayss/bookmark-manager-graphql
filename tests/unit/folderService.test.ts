import { describe, it, expect, beforeEach } from "vitest";
import { GraphQLError } from "graphql";
import { createFolderService } from "../../src/services/folderService.js";
import { createMockPrisma, asPrisma, type MockPrisma } from "../helpers/mockPrisma.js";

describe("FolderService", () => {
  let mockPrisma: MockPrisma;
  let service: ReturnType<typeof createFolderService>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    service = createFolderService(asPrisma(mockPrisma));
  });

  describe("getAllFolders", () => {
    it("returns all folders ordered by createdAt", async () => {
      const folders = [
        { id: "f1", name: "Dev", createdAt: new Date("2024-01-01") },
        { id: "f2", name: "Design", createdAt: new Date("2024-01-02") },
      ];
      mockPrisma.folder.findMany.mockResolvedValue(folders);

      const result = await service.getAllFolders();

      expect(result).toEqual(folders);
      expect(result).toHaveLength(2);
      expect(result[0]?.name).toBe("Dev");
      expect(result[1]?.name).toBe("Design");
      expect(mockPrisma.folder.findMany).toHaveBeenCalledWith({
        orderBy: { createdAt: "asc" },
      });
    });

    it("returns empty array when no folders exist", async () => {
      mockPrisma.folder.findMany.mockResolvedValue([]);

      const result = await service.getAllFolders();

      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });
  });

  describe("getFolderById", () => {
    it("returns the folder when it exists", async () => {
      const folder = { id: "f1", name: "Dev", createdAt: new Date("2024-01-01") };
      mockPrisma.folder.findUnique.mockResolvedValue(folder);

      const result = await service.getFolderById("f1");

      expect(result).toEqual(folder);
      expect(result.name).toBe("Dev");
      expect(mockPrisma.folder.findUnique).toHaveBeenCalledWith({
        where: { id: "f1" },
      });
    });

    it("throws GraphQLError when folder does not exist", async () => {
      mockPrisma.folder.findUnique.mockResolvedValue(null);

      await expect(service.getFolderById("nonexistent")).rejects.toThrow(
        GraphQLError
      );
      await expect(service.getFolderById("nonexistent")).rejects.toThrow(
        "Folder not found"
      );
    });
  });

  describe("createFolder", () => {
    it("creates a folder with a valid name", async () => {
      const folder = { id: "f1", name: "Dev Links", createdAt: new Date() };
      mockPrisma.folder.create.mockResolvedValue(folder);

      const result = await service.createFolder("Dev Links");

      expect(result).toEqual(folder);
      expect(result.name).toBe("Dev Links");
      expect(mockPrisma.folder.create).toHaveBeenCalledWith({
        data: { name: "Dev Links" },
      });
    });

    it("trims whitespace from folder name", async () => {
      const folder = { id: "f1", name: "Trimmed", createdAt: new Date() };
      mockPrisma.folder.create.mockResolvedValue(folder);

      await service.createFolder("  Trimmed  ");

      expect(mockPrisma.folder.create).toHaveBeenCalledWith({
        data: { name: "Trimmed" },
      });
    });

    it("throws GraphQLError for empty folder name", async () => {
      await expect(service.createFolder("")).rejects.toThrow(GraphQLError);
      await expect(service.createFolder("")).rejects.toThrow(
        "Folder name cannot be empty"
      );
    });

    it("throws GraphQLError for whitespace-only folder name", async () => {
      await expect(service.createFolder("   ")).rejects.toThrow(
        "Folder name cannot be empty"
      );
    });
  });
});
