CREATE TABLE "BusinessSettings" (
 "id" TEXT NOT NULL DEFAULT 'default', "businessName" VARCHAR(160) NOT NULL DEFAULT 'My Business', "currency" VARCHAR(3) NOT NULL DEFAULT 'BHD', "vatRate" DECIMAL(5,2) NOT NULL DEFAULT 10, "timezone" VARCHAR(80) NOT NULL DEFAULT 'Asia/Bahrain', "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "BusinessSettings_pkey" PRIMARY KEY ("id")
);
INSERT INTO "BusinessSettings" ("id","businessName","currency","vatRate","timezone","updatedAt") VALUES ('default','My Business',COALESCE(NULLIF(current_setting('biznexa.default_currency', true),''),'BHD'),10,'Asia/Bahrain',CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;
