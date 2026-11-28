DROP TABLE "Document";--> statement-breakpoint
CREATE TABLE "Sheet" (
	"id" serial PRIMARY KEY NOT NULL,
	"docId" text NOT NULL,
	"title" text NOT NULL,
	"sections" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "Sheet_docId_unique" UNIQUE("docId")
);
