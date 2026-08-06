-- CreateTable
CREATE TABLE "AdVariant" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "cta" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdVariant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdVariant_campaignId_idx" ON "AdVariant"("campaignId");

-- AddForeignKey
ALTER TABLE "AdVariant" ADD CONSTRAINT "AdVariant_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
