CREATE TABLE "todo_tasks" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"due" date NOT NULL,
	"done" date,
	"created_at" timestamp DEFAULT now() NOT NULL
);
