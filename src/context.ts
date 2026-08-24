import { PrismaClient } from "@prisma/client";
import type { GraphQLContext } from "./types/graphql.js";

const prisma = new PrismaClient();

export function createContext(): GraphQLContext {
  return { prisma };
}

export { prisma };
