import type { PrismaClient } from "@prisma/client";
import { vi } from "vitest";

type MockPrismaModel = {
  findMany: ReturnType<typeof vi.fn>;
  findUnique: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
};

export interface MockPrisma {
  folder: MockPrismaModel;
  bookmark: MockPrismaModel;
}

export function createMockPrisma(): MockPrisma {
  return {
    folder: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    bookmark: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
}

/** Cast MockPrisma to PrismaClient for use in service constructors */
export function asPrisma(mock: MockPrisma): PrismaClient {
  return mock as unknown as PrismaClient;
}
