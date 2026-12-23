-- Until now times were stored as UTC digits read in the server's own time
-- zone, e.g. six hours early on a server set to Asia/Dhaka. Move them to the
-- real instant. On a server that runs in UTC this changes nothing.
DROP INDEX "Appointment_doctorId_activeSlot_key";
DROP INDEX "Appointment_patientId_activeSlot_key";

UPDATE "Appointment" SET
  "startsAt" = ("startsAt" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC',
  "activeSlot" = ("activeSlot" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC',
  "createdAt" = ("createdAt" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC';
UPDATE "Patient" SET
  "createdAt" = ("createdAt" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC';
UPDATE "Doctor" SET
  "createdAt" = ("createdAt" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC';
UPDATE "Payment" SET
  "createdAt" = ("createdAt" AT TIME ZONE current_setting('TimeZone')) AT TIME ZONE 'UTC';

CREATE UNIQUE INDEX "Appointment_doctorId_activeSlot_key" ON "Appointment"("doctorId", "activeSlot");
CREATE UNIQUE INDEX "Appointment_patientId_activeSlot_key" ON "Appointment"("patientId", "activeSlot");

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PATIENT', 'DOCTOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "EmailTokenPurpose" AS ENUM ('VERIFY_EMAIL', 'RESET_PASSWORD');

-- AlterTable
ALTER TABLE "Doctor" ADD COLUMN     "archivedAt" TIMESTAMPTZ(3),
ADD COLUMN     "closesAt" INTEGER NOT NULL DEFAULT 1260,
ADD COLUMN     "opensAt" INTEGER NOT NULL DEFAULT 600,
ADD COLUMN     "workDays" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[];

-- AlterTable
ALTER TABLE "Patient" ADD COLUMN     "verifiedAt" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "refundTries" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "DayOff" (
    "doctorId" UUID NOT NULL,
    "date" DATE NOT NULL,

    CONSTRAINT "DayOff_pkey" PRIMARY KEY ("doctorId","date")
);

-- CreateTable
CREATE TABLE "Session" (
    "tokenHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "patientId" UUID,
    "doctorId" UUID,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "EmailToken" (
    "tokenHash" TEXT NOT NULL,
    "purpose" "EmailTokenPurpose" NOT NULL,
    "patientId" UUID,
    "doctorId" UUID,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EmailToken_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateIndex
CREATE INDEX "Session_patientId_idx" ON "Session"("patientId");

-- CreateIndex
CREATE INDEX "Session_doctorId_idx" ON "Session"("doctorId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "EmailToken_patientId_idx" ON "EmailToken"("patientId");

-- CreateIndex
CREATE INDEX "EmailToken_doctorId_idx" ON "EmailToken"("doctorId");

-- CreateIndex
CREATE INDEX "Payment_status_idx" ON "Payment"("status");

-- AddForeignKey
ALTER TABLE "DayOff" ADD CONSTRAINT "DayOff_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailToken" ADD CONSTRAINT "EmailToken_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
