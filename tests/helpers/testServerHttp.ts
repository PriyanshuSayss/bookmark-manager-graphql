import { createServer } from "http";
import { createSchema, createYoga } from "graphql-yoga";
import { readFileSync } from "fs";
import { resolve } from "path";
import { createContext } from "../../src/context.js";
import { folderResolvers } from "../../src/resolvers/folderResolvers.js";
import { bookmarkResolvers } from "../../src/resolvers/bookmarkResolvers.js";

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

server.listen(4000, async () => {
  console.log("Server started on port 4000. Testing GraphQL query...");
  try {
    const res = await fetch("http://localhost:4000/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `
          query {
            folders {
              id
              name
            }
          }
        `,
      }),
    });
    const data = await res.json();
    console.log("GraphQL Response from Live Neon Database:", JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Test failed:", e);
  } finally {
    server.close();
    process.exit(0);
  }
});
