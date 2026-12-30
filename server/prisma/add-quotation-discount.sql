-- Run in the Supabase SQL Editor before deploying the updated API.
ALTER TABLE "Quotation"
  ADD COLUMN IF NOT EXISTS "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
  ADD COLUMN IF NOT EXISTS "discountValue" DOUBLE PRECISION NOT NULL DEFAULT 0;
