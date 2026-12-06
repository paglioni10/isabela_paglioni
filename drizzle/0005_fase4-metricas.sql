CREATE TABLE "google_dia" (
	"empresa_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"cliques" integer DEFAULT 0 NOT NULL,
	"impressoes" integer DEFAULT 0 NOT NULL,
	"posicao" real,
	"buscas" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"paginas" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "google_dia_empresa_id_dia_pk" PRIMARY KEY("empresa_id","dia")
);
--> statement-breakpoint
CREATE TABLE "instagram_dia" (
	"empresa_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"seguidores" integer,
	"novos_seguidores" integer,
	"alcance" integer,
	"visualizacoes" integer,
	"visitas_perfil" integer,
	"cliques_site" integer,
	"interacoes" integer,
	"cidades" jsonb,
	"coletado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "instagram_dia_empresa_id_dia_pk" PRIMARY KEY("empresa_id","dia")
);
--> statement-breakpoint
CREATE TABLE "instagram_posts" (
	"id" text PRIMARY KEY NOT NULL,
	"empresa_id" uuid NOT NULL,
	"formato" text NOT NULL,
	"publicado_em" timestamp with time zone NOT NULL,
	"legenda" text DEFAULT '' NOT NULL,
	"link" text,
	"miniatura" text,
	"alcance" integer,
	"visualizacoes" integer,
	"curtidas" integer,
	"comentarios" integer,
	"salvos" integer,
	"compartilhamentos" integer,
	"interacoes" integer,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "google_dia" ADD CONSTRAINT "google_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instagram_dia" ADD CONSTRAINT "instagram_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instagram_posts" ADD CONSTRAINT "instagram_posts_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "instagram_posts_data" ON "instagram_posts" USING btree ("empresa_id","publicado_em");