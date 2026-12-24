-- AlterTable
ALTER TABLE "ProviderConfig" ADD COLUMN "webhookToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ProviderConfig_webhookToken_key" ON "ProviderConfig"("webhookToken");
