-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "AddressProofType" AS ENUM ('AADHAAR', 'PAN');

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "addressProofType" "AddressProofType",
ADD COLUMN     "addressProofUrl" TEXT,
ADD COLUMN     "gender" "Gender",
ADD COLUMN     "mobileNumber" TEXT,
ADD COLUMN     "profilePhotoUrl" TEXT;
