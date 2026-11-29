CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"nome_busca" text NOT NULL,
	"telefone" text,
	"email" text,
	"aniversario_dia" integer,
	"aniversario_mes" integer,
	"ano_nascimento" integer,
	"eh_mae" boolean DEFAULT false NOT NULL,
	"endereco" text,
	"bairro" text,
	"cidade" text,
	"origem" text,
	"origem_detalhe" text,
	"instagram" text,
	"autoriza_imagem" boolean DEFAULT false NOT NULL,
	"autoriza_marcacao" boolean DEFAULT false NOT NULL,
	"observacoes" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "servicos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tipo_id" uuid,
	"inicio" timestamp with time zone NOT NULL,
	"fim" timestamp with time zone,
	"endereco" text,
	"status" text DEFAULT 'marcado' NOT NULL,
	"valor_centavos" integer,
	"assistentes" text,
	"observacoes" text,
	"finalizado_em" timestamp with time zone,
	"cancelado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tipos_servico" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"retorno_dias" integer,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "midias" ADD COLUMN "servico_id" uuid;--> statement-breakpoint
ALTER TABLE "midias" ADD COLUMN "cliente_id" uuid;--> statement-breakpoint
ALTER TABLE "midias" ADD COLUMN "momento" text;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "servicos" ADD CONSTRAINT "servicos_tipo_id_tipos_servico_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_servico"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tipos_servico" ADD CONSTRAINT "tipos_servico_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_busca" ON "clientes" USING btree ("empresa_id","nome_busca");--> statement-breakpoint
CREATE INDEX "clientes_telefone" ON "clientes" USING btree ("empresa_id","telefone");--> statement-breakpoint
CREATE INDEX "servicos_agenda" ON "servicos" USING btree ("empresa_id","inicio");--> statement-breakpoint
CREATE INDEX "servicos_cliente" ON "servicos" USING btree ("cliente_id");--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_servico_id_servicos_id_fk" FOREIGN KEY ("servico_id") REFERENCES "public"."servicos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "midias" ADD CONSTRAINT "midias_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "midias_servico" ON "midias" USING btree ("servico_id");--> statement-breakpoint
-- Tipos de serviço iniciais (editáveis no painel). Retorno: sugestão de quando oferecer manutenção.
INSERT INTO "tipos_servico" ("empresa_id", "nome", "ordem", "retorno_dias")
SELECT e.id, t.nome, t.ordem, t.retorno
FROM "empresas" e
CROSS JOIN (VALUES
  ('Mudança', 1, NULL),
  ('Organização residencial', 2, 180),
  ('Closet', 3, 180),
  ('Cozinha e despensa', 4, 180),
  ('Organização baby', 5, NULL),
  ('Consultoria online', 6, NULL),
  ('Organização inclusiva', 7, 180),
  ('Recém-casados', 8, NULL)
) AS t(nome, ordem, retorno);
