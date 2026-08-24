import type { Folder } from "@prisma/client";
import { createFolderService } from "../services/folderService.js";
import { createBookmarkService } from "../services/bookmarkService.js";
import type {
  GraphQLContext,
  FolderByIdArgs,
  CreateFolderArgs,
} from "../types/graphql.js";

export const folderResolvers = {
  Query: {
    folders: (_parent: unknown, _args: unknown, context: GraphQLContext) => {
      const service = createFolderService(context.prisma);
      return service.getAllFolders();
    },

    folder: (_parent: unknown, args: FolderByIdArgs, context: GraphQLContext) => {
      const service = createFolderService(context.prisma);
      return service.getFolderById(args.id);
    },
  },

  Mutation: {
    createFolder: (_parent: unknown, args: CreateFolderArgs, context: GraphQLContext) => {
      const service = createFolderService(context.prisma);
      return service.createFolder(args.name);
    },
  },

  Folder: {
    createdAt: (parent: Folder) => parent.createdAt.toISOString(),

    bookmarks: (parent: Folder, _args: unknown, context: GraphQLContext) => {
      const service = createBookmarkService(context.prisma);
      return service.getBookmarksByFolderId(parent.id);
    },
  },
};
