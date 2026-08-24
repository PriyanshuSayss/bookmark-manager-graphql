import type { Bookmark } from "@prisma/client";
import { createBookmarkService } from "../services/bookmarkService.js";
import type {
  GraphQLContext,
  BookmarksQueryArgs,
  UpdateBookmarkArgs,
  DeleteBookmarkArgs,
  MoveBookmarkArgs,
} from "../types/graphql.js";

interface CreateBookmarkMutationArgs {
  input: {
    title: string;
    url: string;
    tags: string[];
    folderId: string;
  };
}

export const bookmarkResolvers = {
  Query: {
    bookmarks: (
      _parent: unknown,
      args: BookmarksQueryArgs,
      context: GraphQLContext
    ) => {
      const service = createBookmarkService(context.prisma);
      return service.getBookmarks(
        args.folderId,
        args.search,
        args.take,
        args.cursor
      );
    },
  },

  Mutation: {
    createBookmark: (
      _parent: unknown,
      args: CreateBookmarkMutationArgs,
      context: GraphQLContext
    ) => {
      const service = createBookmarkService(context.prisma);
      return service.createBookmark(args.input);
    },

    updateBookmark: (
      _parent: unknown,
      args: UpdateBookmarkArgs,
      context: GraphQLContext
    ) => {
      const service = createBookmarkService(context.prisma);
      return service.updateBookmark(args.id, args.input);
    },

    deleteBookmark: (
      _parent: unknown,
      args: DeleteBookmarkArgs,
      context: GraphQLContext
    ) => {
      const service = createBookmarkService(context.prisma);
      return service.deleteBookmark(args.id);
    },

    moveBookmark: (
      _parent: unknown,
      args: MoveBookmarkArgs,
      context: GraphQLContext
    ) => {
      const service = createBookmarkService(context.prisma);
      return service.moveBookmark(args.id, args.folderId);
    },
  },

  Bookmark: {
    createdAt: (parent: Bookmark) => parent.createdAt.toISOString(),
  },
};
