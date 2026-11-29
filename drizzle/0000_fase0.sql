CREATE TABLE "empresas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "metricas_dia" (
	"empresa_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"visitas" integer DEFAULT 0 NOT NULL,
	"cliques" integer DEFAULT 0 NOT NULL,
	"visitas_por_origem" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cliques_por_origem" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"cliques_por_local" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "metricas_dia_empresa_id_dia_pk" PRIMARY KEY("empresa_id","dia")
);
--> statement-breakpoint
CREATE TABLE "midias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"tipo" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer,
	"largura" integer,
	"altura" integer,
	"duracao_segundos" integer,
	"estado" text DEFAULT 'pendente' NOT NULL,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "midias_chave_unique" UNIQUE("chave")
);
--> statement-breakpoint
CREATE TABLE "passkeys" (
	"id" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"chave_publica" text NOT NULL,
	"contador" integer DEFAULT 0 NOT NULL,
	"transportes" text[],
	"aparelho" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_uso" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "post_midias" (
	"post_id" uuid NOT NULL,
	"midia_id" uuid NOT NULL,
	"ordem" integer NOT NULL,
	CONSTRAINT "post_midias_post_id_ordem_pk" PRIMARY KEY("post_id","ordem")
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"formato" text NOT NULL,
	"agendado_para" timestamp with time zone,
	"legenda" text DEFAULT '' NOT NULL,
	"marcacoes" text[] DEFAULT '{}'::text[] NOT NULL,
	"collab" boolean DEFAULT false NOT NULL,
	"motivo" text,
	"feedback" text,
	"capa_midia_id" uuid,
	"aprovado_em" timestamp with time zone,
	"publicado_em" timestamp with time zone,
	"permalink" text,
	"instagram_media_id" text,
	"erro" text,
	"enviado_em" timestamp with time zone,
	"container_id" text,
	"itens_carrossel" text[],
	"notificado_em" timestamp with time zone,
	"lembrado_em" timestamp with time zone,
	"ajuste_notificado_em" timestamp with time zone,
	"versao" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_inscricoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"usuario_id" uuid,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"equipe" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "push_inscricoes_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"usuario_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"confirmado_em" timestamp with time zone,
	"aparelho" text
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"email" text NOT NULL,
	"nome" text NOT NULL,
	"papel" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_acesso" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "metricas_dia" ADD CONSTRAINT "metricas_dia_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passkeys" ADD CONSTRAINT "passkeys_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_midias" ADD CONSTRAINT "post_midias_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_midias" ADD CONSTRAINT "post_midias_midia_id_midias_id_fk" FOREIGN KEY ("midia_id") REFERENCES "public"."midias"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_capa_midia_id_midias_id_fk" FOREIGN KEY ("capa_midia_id") REFERENCES "public"."midias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_inscricoes" ADD CONSTRAINT "push_inscricoes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_inscricoes" ADD CONSTRAINT "push_inscricoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "midias_empresa" ON "midias" USING btree ("empresa_id","criado_em");--> statement-breakpoint
CREATE INDEX "passkeys_usuario" ON "passkeys" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "posts_fila" ON "posts" USING btree ("empresa_id","status","agendado_para");--> statement-breakpoint
CREATE INDEX "sessoes_usuario" ON "sessoes" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email_unico" ON "usuarios" USING btree (lower("email"));