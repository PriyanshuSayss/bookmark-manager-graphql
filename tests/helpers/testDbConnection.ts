import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: ["query", "info", "warn", "error"],
});

async function main() {
  console.log("Connecting to database...");
  try {
    const result = await prisma.$queryRaw`SELECT 1 as connected`;
    console.log("Successfully connected to PostgreSQL:", result);
  } catch (err) {
    console.error("Connection failed:", err);
  } finally {
    await prisma.$disconnect();
  }
}

main();
