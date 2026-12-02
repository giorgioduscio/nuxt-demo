ALTER TABLE "Sheet" DROP CONSTRAINT "Sheet_docId_unique";--> statement-breakpoint
ALTER TABLE "Sheet" DROP CONSTRAINT "Sheet_pkey";--> statement-breakpoint
ALTER TABLE "Sheet" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "Sheet" RENAME COLUMN "docId" TO "id";--> statement-breakpoint
ALTER TABLE "Sheet" ADD CONSTRAINT "Sheet_pkey" PRIMARY KEY ("id");
