import type { PrismaClient, Folder } from "@prisma/client";
import { GraphQLError } from "graphql";
import { validateFolderName } from "../validation/bookmarkValidation.js";

export function createFolderService(prisma: PrismaClient) {
  return {
    async getAllFolders(): Promise<Folder[]> {
      return prisma.folder.findMany({
        orderBy: { createdAt: "asc" },
      });
    },

    async getFolderById(id: string): Promise<Folder> {
      const folder = await prisma.folder.findUnique({ where: { id } });
      if (!folder) {
        throw new GraphQLError("Folder not found");
      }
      return folder;
    },

    async createFolder(name: string): Promise<Folder> {
      const validatedName = validateFolderName(name);
      return prisma.folder.create({
        data: { name: validatedName },
      });
    },
  };
}

export type FolderService = ReturnType<typeof createFolderService>;
