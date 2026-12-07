ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPPORT_AGENT';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPPORT_SUPERVISOR';

ALTER TABLE "User" ADD COLUMN "phone" TEXT;
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
ALTER TABLE "BusinessSettings" ADD COLUMN "supportHours" JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE "EmailVerification" ADD COLUMN "phone" TEXT;
ALTER TABLE "EmailVerification" ADD COLUMN "deliveryChannel" VARCHAR(12) NOT NULL DEFAULT 'EMAIL';

CREATE TYPE "SupportTicketStatus" AS ENUM ('OPEN','IN_PROGRESS','WAITING_CUSTOMER','ESCALATED','RESOLVED','CLOSED');
CREATE TYPE "SupportPriority" AS ENUM ('LOW','NORMAL','HIGH','URGENT');
CREATE TYPE "SupportChannel" AS ENUM ('IN_APP','EMAIL','WHATSAPP','WEB');
CREATE TYPE "SupportSenderType" AS ENUM ('CUSTOMER','AI','AGENT','SYSTEM');

CREATE TABLE "SupportTicket" (
 "id" TEXT NOT NULL,
 "ticketNumber" TEXT NOT NULL,
 "subject" VARCHAR(180) NOT NULL,
 "status" "SupportTicketStatus" NOT NULL DEFAULT 'OPEN',
 "priority" "SupportPriority" NOT NULL DEFAULT 'NORMAL',
 "channel" "SupportChannel" NOT NULL DEFAULT 'IN_APP',
 "customerName" VARCHAR(120) NOT NULL,
 "customerEmail" VARCHAR(254),
 "customerPhone" VARCHAR(20),
 "createdById" TEXT,
 "assignedToId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "resolvedAt" TIMESTAMP(3),
 CONSTRAINT "SupportTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SupportTicket_ticketNumber_key" ON "SupportTicket"("ticketNumber");
CREATE INDEX "SupportTicket_status_priority_lastMessageAt_idx" ON "SupportTicket"("status","priority","lastMessageAt");
CREATE INDEX "SupportTicket_assignedToId_status_idx" ON "SupportTicket"("assignedToId","status");
CREATE INDEX "SupportTicket_createdById_createdAt_idx" ON "SupportTicket"("createdById","createdAt");
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SupportTicket" ADD CONSTRAINT "SupportTicket_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SupportMessage" (
 "id" TEXT NOT NULL,
 "ticketId" TEXT NOT NULL,
 "senderType" "SupportSenderType" NOT NULL,
 "senderUserId" TEXT,
 "content" VARCHAR(5000) NOT NULL,
 "isInternal" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SupportMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SupportMessage_ticketId_createdAt_idx" ON "SupportMessage"("ticketId","createdAt");
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "SupportTicket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SupportMessage" ADD CONSTRAINT "SupportMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
