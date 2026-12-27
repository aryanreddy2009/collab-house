CREATE TABLE "creator_insight" (
	"creator_id" uuid PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "portfolio_item" ADD COLUMN "brand_name" text;--> statement-breakpoint
ALTER TABLE "portfolio_item" ADD COLUMN "collab_type" text;--> statement-breakpoint
ALTER TABLE "portfolio_item" ADD COLUMN "views" integer;--> statement-breakpoint
ALTER TABLE "portfolio_item" ADD COLUMN "likes" integer;--> statement-breakpoint
ALTER TABLE "creator_insight" ADD CONSTRAINT "creator_insight_creator_id_creator_profile_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creator_profile"("id") ON DELETE cascade ON UPDATE no action;