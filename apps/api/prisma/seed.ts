import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  const name = process.env.OWNER_NAME?.trim() || "Business Owner";
  if (!email || !password || password.length < 12) {
    throw new Error("Set OWNER_EMAIL and OWNER_PASSWORD (at least 12 characters) before seeding the BizNexa owner.");
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const owner = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: "OWNER", active: true },
    create: { name, email, passwordHash, role: "OWNER" },
    select: { id: true, email: true, role: true },
  });
  console.log("BizNexa owner account is ready:", owner.email, owner.role);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
