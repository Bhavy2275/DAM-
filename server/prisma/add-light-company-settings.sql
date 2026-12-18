-- Run against the PostgreSQL database before deploying this version.
ALTER TABLE "CompanySettings"
  ADD COLUMN "lightCompanyName" TEXT NOT NULL DEFAULT 'Lights Gallery',
  ADD COLUMN "lightAddress" TEXT NOT NULL DEFAULT '120/500-8A, Lajpat Nagar, Kanpur (UP) 208005',
  ADD COLUMN "lightPhone" TEXT NOT NULL DEFAULT '8935081100',
  ADD COLUMN "lightEmail" TEXT NOT NULL DEFAULT 'lightsgallerydhruv@gmail.com',
  ADD COLUMN "lightWebsite" TEXT NOT NULL DEFAULT 'https://lightsgallery.in/',
  ADD COLUMN "lightGstNumber" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "lightBankName" TEXT NOT NULL DEFAULT 'State Bank of India, Naveen Market Kanpur',
  ADD COLUMN "lightAccountName" TEXT NOT NULL DEFAULT 'Lights Gallery',
  ADD COLUMN "lightAccountNumber" TEXT NOT NULL DEFAULT '31993317042',
  ADD COLUMN "lightIfscCode" TEXT NOT NULL DEFAULT 'SBIN0005307',
  ADD COLUMN "lightBankAddress" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "lightDefaultTerms" TEXT NOT NULL DEFAULT '';
