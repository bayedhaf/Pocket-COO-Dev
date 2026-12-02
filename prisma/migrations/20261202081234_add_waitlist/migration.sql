-- CreateEnum
CREATE TYPE "ContactType" AS ENUM ('EMAIL', 'PHONE');

-- CreateTable
CREATE TABLE "Waitlist" (
    "id" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "contactType" "ContactType" NOT NULL,
    "country" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "ipHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Waitlist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Waitlist_contact_key" ON "Waitlist"("contact");

-- CreateIndex
CREATE INDEX "Waitlist_ipHash_createdAt_idx" ON "Waitlist"("ipHash", "createdAt");
