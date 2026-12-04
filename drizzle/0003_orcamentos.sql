CREATE TABLE "ajustes_orcamento" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"hora_base_centavos" integer DEFAULT 10000 NOT NULL,
	"diaria_assistente_centavos" integer,
	"km_carro_centavos" integer DEFAULT 100 NOT NULL,
	"km_uber_centavos" integer DEFAULT 250 NOT NULL,
	"cep_saida" text,
	"lat_saida" text,
	"lon_saida" text,
	"sinal_pct" integer DEFAULT 50 NOT NULL,
	"formas_pagamento" text DEFAULT 'À vista, cartão ou Pix' NOT NULL,
	"texto_consignado" text,
	"assinatura" text DEFAULT 'At.te, Isa Paglioni' NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modelos_orcamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"tipo_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"etapas" text DEFAULT '' NOT NULL,
	"escopo" text DEFAULT '' NOT NULL,
	"observacoes" text,
	"dias" integer DEFAULT 1 NOT NULL,
	"horas_por_dia" integer DEFAULT 8 NOT NULL,
	"pessoas" integer DEFAULT 2 NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "modelos_orcamento_tipoId_unique" UNIQUE("tipo_id")
);
--> statement-breakpoint
CREATE TABLE "orcamentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"ano" integer NOT NULL,
	"numero" integer NOT NULL,
	"cliente_id" uuid NOT NULL,
	"tipo_id" uuid,
	"titulo" text NOT NULL,
	"etapas" text DEFAULT '' NOT NULL,
	"escopo" text DEFAULT '' NOT NULL,
	"observacoes" text,
	"valor_centavos" integer NOT NULL,
	"sinal_pct" integer NOT NULL,
	"formas_pagamento" text NOT NULL,
	"texto_consignado" text,
	"calculo" jsonb,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"servico_id" uuid,
	"enviado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ajustes_orcamento" ADD CONSTRAINT "ajustes_orcamento_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_orcamento" ADD CONSTRAINT "modelos_orcamento_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_orcamento" ADD CONSTRAINT "modelos_orcamento_tipo_id_tipos_servico_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_servico"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_tipo_id_tipos_servico_id_fk" FOREIGN KEY ("tipo_id") REFERENCES "public"."tipos_servico"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_servico_id_servicos_id_fk" FOREIGN KEY ("servico_id") REFERENCES "public"."servicos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "orcamentos_numero" ON "orcamentos" USING btree ("empresa_id","ano","numero");--> statement-breakpoint
CREATE INDEX "orcamentos_cliente" ON "orcamentos" USING btree ("cliente_id");--> statement-breakpoint
-- Ajustes iniciais do orçamento (o endereço de saída é preenchido no painel, não aqui)
INSERT INTO "ajustes_orcamento" ("empresa_id", "texto_consignado")
SELECT id, 'Os organizadores serão levados em consignado e usados com autorização da cliente, que depois fará o pagamento direto com a loja.'
FROM "empresas";
--> statement-breakpoint
-- Modelos iniciais por tipo de serviço (rascunhos para a Isa ajustar no painel)
INSERT INTO "modelos_orcamento" ("empresa_id", "tipo_id", "titulo", "etapas", "escopo", "dias", "horas_por_dia", "pessoas")
SELECT t.empresa_id, t.id, m.titulo, m.etapas, m.escopo, m.dias, m.horas, m.pessoas
FROM "tipos_servico" t
JOIN (VALUES
  ('Mudança', 'Organização de mudança',
   E'Planejamento da mudança: o que vai, o que fica e o que doa\nEmbalagem por cômodo, com as caixas identificadas\nHigienização dos armários na casa nova\nAbertura das caixas\nOrganização de todos os pertences no local\nCamas postas\nVerificação da necessidade de uso de organizadores',
   '2 dias de trabalho com uma equipe de 2 personal organizers', 2, 8, 2),
  ('Organização residencial', 'Organização residencial',
   E'Conversa sobre a rotina da casa\nRetirada e triagem dos itens: o que fica, o que doa e o que descarta\nHigienização dos armários\nOrganização por categoria e frequência de uso\nVerificação da necessidade de uso de organizadores',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2),
  ('Closet', 'Organização de closet',
   E'Retirada de todas as peças\nTriagem: o que fica, o que doa e o que descarta\nHigienização do closet\nOrganização por categoria, cor e frequência de uso\nVerificação da necessidade de uso de organizadores',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2),
  ('Cozinha e despensa', 'Organização de cozinha e despensa',
   E'Retirada de todos os itens\nDescarte de vencidos e do que não é usado\nHigienização dos armários\nOrganização por categoria e frequência de uso\nVerificação da necessidade de uso de organizadores',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2),
  ('Organização baby', 'Organização do quarto do bebê',
   E'Higienização do quarto e dos móveis\nSeparação do enxoval por tamanho\nOrganização das roupas, fraldas e acessórios\nCantinho de troca prático para o dia a dia\nVerificação da necessidade de uso de organizadores',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2),
  ('Consultoria online', 'Consultoria online de organização',
   E'Conversa por vídeo sobre a casa e a rotina\nPlano de organização por ambiente\nIndicação de organizadores\nAcompanhamento pelo WhatsApp',
   'Encontro por vídeo e plano por escrito', 1, 2, 1),
  ('Organização inclusiva', 'Organização inclusiva',
   E'Conversa sobre as necessidades de quem vai usar o espaço\nOrganização pensada para facilitar o acesso\nIdentificação visual com etiquetas e cores\nOrganização dos ambientes combinados',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2),
  ('Recém-casados', 'Organização para recém-casados',
   E'Conversa sobre a rotina do casal\nOrganização dos presentes e do enxoval\nHigienização dos armários\nOrganização da casa nova por ambiente\nVerificação da necessidade de uso de organizadores',
   '1 dia de trabalho com uma equipe de 2 personal organizers', 1, 8, 2)
) AS m(tipo, titulo, etapas, escopo, dias, horas, pessoas) ON m.tipo = t.nome;
