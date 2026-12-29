-- CreateEnum
CREATE TYPE "SignatureMethod" AS ENUM ('OTP', 'UPLOAD');

-- AlterTable
ALTER TABLE "Agreement" ADD COLUMN     "signatureMethod" "SignatureMethod";
