import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export async function dbHealth() {
  try {
    await prisma.$queryRaw`SELECT 1;`;
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
