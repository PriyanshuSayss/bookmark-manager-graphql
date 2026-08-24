import { createServer } from "http";
import { createSchema, createYoga } from "graphql-yoga";
import { readFileSync } from "fs";
import { resolve } from "path";
import { createContext } from "./context.js";
import { folderResolvers } from "./resolvers/folderResolvers.js";
import { bookmarkResolvers } from "./resolvers/bookmarkResolvers.js";

const typeDefs = readFileSync(
  resolve(import.meta.dir, "schema.graphql"),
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

const port = parseInt(process.env["PORT"] ?? "4000", 10);

const server = createServer(yoga);

server.listen(port, () => {
  console.log(`🚀 GraphQL server running at http://localhost:${port}/graphql`);
});
