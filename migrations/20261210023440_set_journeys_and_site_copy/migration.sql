-- CreateEnum
CREATE TYPE "JourneyStatusType" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "JourneyDepartureStatusType" AS ENUM ('open', 'closed');

-- AlterTable
ALTER TABLE "AgencySettings" ADD COLUMN     "heroPhoto_extension" TEXT,
ADD COLUMN     "heroPhoto_filesize" INTEGER,
ADD COLUMN     "heroPhoto_height" INTEGER,
ADD COLUMN     "heroPhoto_id" TEXT,
ADD COLUMN     "heroPhoto_width" INTEGER,
ADD COLUMN     "heroText" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "heroTitle" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "reasons" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "tagline" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "testimonialAuthor" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "testimonialPhoto_extension" TEXT,
ADD COLUMN     "testimonialPhoto_filesize" INTEGER,
ADD COLUMN     "testimonialPhoto_height" INTEGER,
ADD COLUMN     "testimonialPhoto_id" TEXT,
ADD COLUMN     "testimonialPhoto_width" INTEGER,
ADD COLUMN     "testimonialQuote" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "testimonialStars" INTEGER DEFAULT 0;

-- AlterTable
ALTER TABLE "Trip" ADD COLUMN     "departure" TEXT;

-- CreateTable
CREATE TABLE "Journey" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "slug" TEXT NOT NULL DEFAULT '',
    "summary" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "included" TEXT NOT NULL DEFAULT '',
    "cancellationPolicy" TEXT NOT NULL DEFAULT '',
    "days" INTEGER DEFAULT 7,
    "itinerary" JSONB DEFAULT '[]',
    "pricePerTravelerCents" INTEGER DEFAULT 0,
    "depositBps" INTEGER DEFAULT 0,
    "balanceDueDays" INTEGER DEFAULT 60,
    "commissionBps" INTEGER DEFAULT 0,
    "photo_id" TEXT,
    "photo_filesize" INTEGER,
    "photo_width" INTEGER,
    "photo_height" INTEGER,
    "photo_extension" TEXT,
    "destination" TEXT,
    "supplier" TEXT,
    "advisor" TEXT,
    "status" "JourneyStatusType" DEFAULT 'draft',
    "currencyCode" TEXT NOT NULL DEFAULT 'USD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Journey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JourneyDeparture" (
    "id" TEXT NOT NULL,
    "journey" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "capacity" INTEGER DEFAULT 12,
    "status" "JourneyDepartureStatusType" DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JourneyDeparture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Subscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL DEFAULT '',
    "source" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Subscriber_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Journey_slug_key" ON "Journey"("slug");

-- CreateIndex
CREATE INDEX "Journey_destination_idx" ON "Journey"("destination");

-- CreateIndex
CREATE INDEX "Journey_supplier_idx" ON "Journey"("supplier");

-- CreateIndex
CREATE INDEX "Journey_advisor_idx" ON "Journey"("advisor");

-- CreateIndex
CREATE INDEX "JourneyDeparture_journey_idx" ON "JourneyDeparture"("journey");

-- CreateIndex
CREATE UNIQUE INDEX "Subscriber_email_key" ON "Subscriber"("email");

-- CreateIndex
CREATE INDEX "Trip_departure_idx" ON "Trip"("departure");

-- AddForeignKey
ALTER TABLE "Trip" ADD CONSTRAINT "Trip_departure_fkey" FOREIGN KEY ("departure") REFERENCES "JourneyDeparture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_destination_fkey" FOREIGN KEY ("destination") REFERENCES "Destination"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_supplier_fkey" FOREIGN KEY ("supplier") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_advisor_fkey" FOREIGN KEY ("advisor") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourneyDeparture" ADD CONSTRAINT "JourneyDeparture_journey_fkey" FOREIGN KEY ("journey") REFERENCES "Journey"("id") ON DELETE SET NULL ON UPDATE CASCADE;
