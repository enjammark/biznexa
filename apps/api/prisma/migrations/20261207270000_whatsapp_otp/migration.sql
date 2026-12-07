ALTER TABLE "EmailVerification" ADD COLUMN "phone" TEXT;
ALTER TABLE "EmailVerification" ADD COLUMN "deliveryChannel" VARCHAR(12) NOT NULL DEFAULT 'EMAIL';
