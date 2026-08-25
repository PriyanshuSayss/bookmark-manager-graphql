import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function setup() {
  console.log("Applying schema to Neon PostgreSQL...");
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "folders" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "folders_pkey" PRIMARY KEY ("id")
      );
    `);
    console.log("Created table 'folders'");

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "bookmarks" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "url" TEXT NOT NULL,
        "tags" TEXT[],
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "folder_id" TEXT NOT NULL,
        CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("id")
      );
    `);
    console.log("Created table 'bookmarks'");

    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "bookmarks_folder_id_idx" ON "bookmarks"("folder_id");
    `);

    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "bookmarks_created_at_id_idx" ON "bookmarks"("created_at", "id");
    `);

    await prisma.$executeRawUnsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'bookmarks_folder_id_fkey'
        ) THEN
          ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_folder_id_fkey" 
          FOREIGN KEY ("folder_id") REFERENCES "folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;
    `);
    console.log("Created foreign keys & indexes");

    console.log("✅ Neon PostgreSQL database schema initialized successfully!");
  } catch (err) {
    console.error("Migration error:", err);
  } finally {
    await prisma.$disconnect();
  }
}

setup();
