CREATE TABLE "launch_premium" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "launch_premium_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"creator_id" uuid,
	"until" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "launch_premium_creator_id_unique" UNIQUE("creator_id")
);
--> statement-breakpoint
ALTER TABLE "launch_premium" ADD CONSTRAINT "launch_premium_creator_id_creator_profile_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."creator_profile"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Creators who joined before the offer are among the first 100.
INSERT INTO "launch_premium" ("creator_id", "until") SELECT "id", now() + interval '3 months' FROM "creator_profile" WHERE "handle" NOT LIKE 'deleted-%' ORDER BY "created_at" LIMIT 100;--> statement-breakpoint
UPDATE "creator_profile" SET "premium_until" = greatest("premium_until", l."until") FROM "launch_premium" l WHERE l."creator_id" = "creator_profile"."id";
