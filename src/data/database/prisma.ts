import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
  // Hosted PostgreSQL round trips can exceed Prisma's five-second default for
  // atomic multi-query operations such as saving all 21 weekly menu entries.
  transactionOptions: { maxWait: 10_000, timeout: 30_000 },
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
