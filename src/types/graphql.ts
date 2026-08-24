import type { Bookmark, Folder } from "@prisma/client";

/** GraphQL context available in all resolvers */
export interface GraphQLContext {
  prisma: import("@prisma/client").PrismaClient;
}

/** Arguments for the folder(id) query */
export interface FolderByIdArgs {
  id: string;
}

/** Arguments for the bookmarks query */
export interface BookmarksQueryArgs {
  folderId?: string | null;
  search?: string | null;
  take?: number | null;
  cursor?: string | null;
}

/** Input for createBookmark mutation */
export interface CreateBookmarkInput {
  title: string;
  url: string;
  tags: string[];
  folderId: string;
}

/** Input for updateBookmark mutation */
export interface UpdateBookmarkInput {
  title?: string | null;
  url?: string | null;
  tags?: string[] | null;
}

/** Arguments for updateBookmark mutation */
export interface UpdateBookmarkArgs {
  id: string;
  input: UpdateBookmarkInput;
}

/** Arguments for deleteBookmark mutation */
export interface DeleteBookmarkArgs {
  id: string;
}

/** Arguments for moveBookmark mutation */
export interface MoveBookmarkArgs {
  id: string;
  folderId: string;
}

/** Arguments for createFolder mutation */
export interface CreateFolderArgs {
  name: string;
}

/** Decoded cursor for pagination */
export interface PaginationCursor {
  createdAt: string;
  id: string;
}

/** Paginated bookmark result */
export interface BookmarkConnection {
  items: Bookmark[];
  nextCursor: string | null;
  hasMore: boolean;
}

/** Bookmark as returned by GraphQL (with string dates) */
export type BookmarkGraphQL = Omit<Bookmark, "createdAt"> & {
  createdAt: string;
};

/** Folder as returned by GraphQL (with string dates) */
export type FolderGraphQL = Omit<Folder, "createdAt"> & {
  createdAt: string;
};
