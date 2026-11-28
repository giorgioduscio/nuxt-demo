CREATE TABLE "Document" (
	"id" serial PRIMARY KEY NOT NULL,
	"docId" text NOT NULL,
	"title" text NOT NULL,
	"sections" text NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL,
	"updatedAt" timestamp (3) NOT NULL,
	CONSTRAINT "Document_docId_unique" UNIQUE("docId")
);
--> statement-breakpoint
CREATE TABLE "Todo" (
	"id" serial PRIMARY KEY NOT NULL,
	"text" text NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp (3) DEFAULT now() NOT NULL
);
