import { PrismaClient } from "@prisma/client";

const connection = new URL(process.env.DATABASE_URL ?? "invalid:");
if (!["localhost", "127.0.0.1", "[::1]"].includes(connection.hostname)) {
  throw new Error("This synthetic fixture requires a disposable local PostgreSQL database.");
}

const prisma = new PrismaClient();
try {
  await prisma.laundryMachine.createMany({
    data: [
      { id: "10000000-0000-4000-8000-000000000101", name: "Demo Washer 1", location: "Synthetic fixtures" },
      { id: "10000000-0000-4000-8000-000000000102", name: "Demo Washer 2", location: "Synthetic fixtures" },
    ],
    skipDuplicates: true,
  });
} finally {
  await prisma.$disconnect();
}
