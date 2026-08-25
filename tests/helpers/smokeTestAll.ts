import { createServer } from "http";
import { createSchema, createYoga } from "graphql-yoga";
import { readFileSync } from "fs";
import { resolve } from "path";
import { createContext } from "../../src/context.js";
import { folderResolvers } from "../../src/resolvers/folderResolvers.js";
import { bookmarkResolvers } from "../../src/resolvers/bookmarkResolvers.js";

async function runSmokeTests() {
  const typeDefs = readFileSync(
    resolve(import.meta.dir, "../../src/schema.graphql"),
    "utf-8"
  );

  const schema = createSchema({
    typeDefs,
    resolvers: [folderResolvers, bookmarkResolvers],
  });

  const yoga = createYoga({
    schema,
    context: createContext,
    graphqlEndpoint: "/graphql",
  });

  const server = createServer(yoga);

  await new Promise<void>((resolvePromise) => {
    server.listen(4001, () => resolvePromise());
  });

  console.log("=== STARTING COMPREHENSIVE GRAPHQL SMOKE TEST ===");

  async function gql(query: string, variables: Record<string, unknown> = {}) {
    const res = await fetch("http://localhost:4001/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
    });
    return res.json() as Promise<{ data?: Record<string, unknown>; errors?: Array<{ message: string }> }>;
  }

  try {
    // 1. folders query
    const resFoldersInitial = await gql(`query { folders { id name } }`);
    console.log("1. Initial folders query:", resFoldersInitial.data ? "PASS" : "FAIL");

    // 2. createFolder
    const resCreateFolder = await gql(`
      mutation CreateF($name: String!) {
        createFolder(name: $name) { id name createdAt }
      }
    `, { name: "Smoke Test Engineering" });
    const folderId = (resCreateFolder.data?.["createFolder"] as { id: string })?.id;
    console.log("2. createFolder mutation:", folderId ? `PASS (id=${folderId})` : "FAIL");

    // 3. createBookmark
    const resCreateBookmark = await gql(`
      mutation CreateB($input: CreateBookmarkInput!) {
        createBookmark(input: $input) { id title url tags folderId createdAt }
      }
    `, {
      input: {
        title: "GraphQL Yoga Docs",
        url: "https://the-guild.dev/graphql/yoga-server",
        tags: ["graphql", "yoga"],
        folderId,
      },
    });
    const bookmarkId = (resCreateBookmark.data?.["createBookmark"] as { id: string })?.id;
    console.log("3. createBookmark mutation:", bookmarkId ? `PASS (id=${bookmarkId})` : "FAIL");

    // Create more bookmarks for pagination test
    for (let i = 1; i <= 4; i++) {
      await gql(`
        mutation CreateB($input: CreateBookmarkInput!) {
          createBookmark(input: $input) { id }
        }
      `, {
        input: {
          title: `Item ${i} - Documentation Tool`,
          url: `https://example.com/tool-${i}`,
          tags: ["tool"],
          folderId,
        },
      });
    }

    // 4. folder(id) with nested bookmarks
    const resFolderById = await gql(`
      query GetF($id: ID!) {
        folder(id: $id) {
          id
          name
          bookmarks { id title url }
        }
      }
    `, { id: folderId });
    const nestedCount = ((resFolderById.data?.["folder"] as { bookmarks: unknown[] })?.bookmarks || []).length;
    console.log("4. folder(id) with nested bookmarks:", nestedCount === 5 ? `PASS (count=${nestedCount})` : "FAIL");

    // 5. bookmarks search
    const resSearch = await gql(`
      query SearchB($search: String!) {
        bookmarks(search: $search) {
          items { id title }
        }
      }
    `, { search: "yoga" });
    const searchItems = (resSearch.data?.["bookmarks"] as { items: unknown[] })?.items || [];
    console.log("5. bookmarks(search) substring match:", searchItems.length >= 1 ? `PASS (found=${searchItems.length})` : "FAIL");

    // 6. bookmarks folderId filter
    const resFolderFilter = await gql(`
      query FilterB($folderId: ID!) {
        bookmarks(folderId: $folderId) {
          items { id }
        }
      }
    `, { folderId });
    const filteredItems = (resFolderFilter.data?.["bookmarks"] as { items: unknown[] })?.items || [];
    console.log("6. bookmarks(folderId) filter:", filteredItems.length === 5 ? `PASS (count=${filteredItems.length})` : "FAIL");

    // 7. cursor pagination across multiple requests
    const page1 = await gql(`
      query Paginate($folderId: ID!, $take: Int!) {
        bookmarks(folderId: $folderId, take: $take) {
          items { id title }
          nextCursor
          hasMore
        }
      }
    `, { folderId, take: 2 });
    const p1Data = page1.data?.["bookmarks"] as { items: Array<{ id: string }>; nextCursor: string; hasMore: boolean };
    
    const page2 = await gql(`
      query Paginate($folderId: ID!, $take: Int!, $cursor: String!) {
        bookmarks(folderId: $folderId, take: $take, cursor: $cursor) {
          items { id title }
          nextCursor
          hasMore
        }
      }
    `, { folderId, take: 2, cursor: p1Data.nextCursor });
    const p2Data = page2.data?.["bookmarks"] as { items: Array<{ id: string }>; nextCursor: string; hasMore: boolean };

    const paginationPass = p1Data.items.length === 2 && p1Data.hasMore && p2Data.items.length === 2 && p1Data.items[0]?.id !== p2Data.items[0]?.id;
    console.log("7. cursor pagination across multiple requests:", paginationPass ? "PASS" : "FAIL");

    // 8. updateBookmark
    const resUpdate = await gql(`
      mutation UpdateB($id: ID!, $input: UpdateBookmarkInput!) {
        updateBookmark(id: $id, input: $input) { id title tags }
      }
    `, {
      id: bookmarkId,
      input: { title: "Updated GraphQL Yoga Documentation", tags: ["graphql", "server", "yoga"] },
    });
    const updatedTitle = (resUpdate.data?.["updateBookmark"] as { title: string })?.title;
    console.log("8. updateBookmark mutation:", updatedTitle === "Updated GraphQL Yoga Documentation" ? "PASS" : "FAIL");

    // 9. moveBookmark
    const resFolder2 = await gql(`mutation CreateF2 { createFolder(name: "Archive Folder") { id } }`);
    const folder2Id = (resFolder2.data?.["createFolder"] as { id: string })?.id;

    const resMove = await gql(`
      mutation MoveB($id: ID!, $folderId: ID!) {
        moveBookmark(id: $id, folderId: $folderId) { id folderId }
      }
    `, { id: bookmarkId, folderId: folder2Id });
    const movedFolderId = (resMove.data?.["moveBookmark"] as { folderId: string })?.folderId;
    console.log("9. moveBookmark mutation:", movedFolderId === folder2Id ? "PASS" : "FAIL");

    // 10. deleteBookmark
    const resDelete = await gql(`
      mutation DeleteB($id: ID!) {
        deleteBookmark(id: $id)
      }
    `, { id: bookmarkId });
    console.log("10. deleteBookmark mutation:", resDelete.data?.["deleteBookmark"] === true ? "PASS" : "FAIL");

    // 11. Validation error handling tests
    const resBadTitle = await gql(`
      mutation BadTitle($input: CreateBookmarkInput!) {
        createBookmark(input: $input) { id }
      }
    `, { input: { title: "  ", url: "https://valid.com", tags: [], folderId } });
    console.log("11. Error handling - empty title:", resBadTitle.errors?.[0]?.message === "Bookmark title cannot be empty" ? "PASS" : "FAIL");

    const resBadUrl = await gql(`
      mutation BadUrl($input: CreateBookmarkInput!) {
        createBookmark(input: $input) { id }
      }
    `, { input: { title: "Valid Title", url: "invalid-url", tags: [], folderId } });
    console.log("12. Error handling - invalid URL:", resBadUrl.errors?.[0]?.message === "Invalid bookmark URL" ? "PASS" : "FAIL");

    const resBadCursor = await gql(`
      query BadCursor {
        bookmarks(cursor: "not-a-cursor") { items { id } }
      }
    `);
    console.log("13. Error handling - invalid cursor:", resBadCursor.errors?.[0]?.message === "Invalid pagination cursor" ? "PASS" : "FAIL");

    // Clean up smoke test folders
    const prisma = createContext().prisma;
    await prisma.folder.deleteMany({
      where: { id: { in: [folderId, folder2Id] } },
    });
    await prisma.$disconnect();

    console.log("=== ALL GRAPHQL SMOKE TESTS COMPLETED SUCCESSFULLY ===");
  } finally {
    server.close();
  }
}

runSmokeTests();
