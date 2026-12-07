CREATE TABLE "EmailVerification" (
 "email" TEXT NOT NULL, "name" VARCHAR(120) NOT NULL, "passwordHash" TEXT NOT NULL, "codeHash" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0, "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "EmailVerification_pkey" PRIMARY KEY ("email")
);
CREATE INDEX "EmailVerification_expiresAt_idx" ON "EmailVerification"("expiresAt");
