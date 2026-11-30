CREATE TABLE "categorias_gasto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gastos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"servico_id" uuid,
	"categoria_id" uuid,
	"valor_centavos" integer NOT NULL,
	"dia" date NOT NULL,
	"descricao" text,
	"comprovante_midia_id" uuid,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "servicos" ADD COLUMN "recebido_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "servicos" ADD COLUMN "forma_pagamento" text;--> statement-breakpoint
ALTER TABLE "categorias_gasto" ADD CONSTRAINT "categorias_gasto_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_servico_id_servicos_id_fk" FOREIGN KEY ("servico_id") REFERENCES "public"."servicos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_categoria_id_categorias_gasto_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias_gasto"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_comprovante_midia_id_midias_id_fk" FOREIGN KEY ("comprovante_midia_id") REFERENCES "public"."midias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_criado_por_usuarios_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gastos_mes" ON "gastos" USING btree ("empresa_id","dia");--> statement-breakpoint
CREATE INDEX "gastos_servico" ON "gastos" USING btree ("servico_id");--> statement-breakpoint
-- Categorias de gasto iniciais (editáveis no painel)
INSERT INTO "categorias_gasto" ("empresa_id", "nome", "ordem")
SELECT e.id, c.nome, c.ordem
FROM "empresas" e
CROSS JOIN (VALUES
  ('Deslocamento', 1),
  ('Assistente', 2),
  ('Etiquetas', 3),
  ('Propés', 4),
  ('Materiais', 5),
  ('Outros', 6)
) AS c(nome, ordem);
