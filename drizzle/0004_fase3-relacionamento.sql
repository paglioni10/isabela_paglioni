CREATE TABLE "ajustes_mensagens" (
	"empresa_id" uuid PRIMARY KEY NOT NULL,
	"link_avaliacao" text,
	"avisado_em" date
);
--> statement-breakpoint
CREATE TABLE "contatos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"referencia" text NOT NULL,
	"resultado" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modelos_mensagem" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"empresa_id" uuid NOT NULL,
	"chave" text NOT NULL,
	"texto" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"dias_depois" integer,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ajustes_mensagens" ADD CONSTRAINT "ajustes_mensagens_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contatos" ADD CONSTRAINT "contatos_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contatos" ADD CONSTRAINT "contatos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modelos_mensagem" ADD CONSTRAINT "modelos_mensagem_empresa_id_empresas_id_fk" FOREIGN KEY ("empresa_id") REFERENCES "public"."empresas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contatos_ocasiao" ON "contatos" USING btree ("empresa_id","cliente_id","chave","referencia");--> statement-breakpoint
CREATE INDEX "contatos_cliente" ON "contatos" USING btree ("cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "modelos_mensagem_chave" ON "modelos_mensagem" USING btree ("empresa_id","chave");--> statement-breakpoint
-- Ajustes de mensagens (o link de avaliação do Google é preenchido no painel)
INSERT INTO "ajustes_mensagens" ("empresa_id") SELECT id FROM "empresas";
--> statement-breakpoint
-- Textos iniciais (a Isa muda no painel). {nome} = primeiro nome da cliente.
INSERT INTO "modelos_mensagem" ("empresa_id", "chave", "texto", "dias_depois")
SELECT e.id, m.chave, m.texto, m.dias
FROM "empresas" e
CROSS JOIN (VALUES
  ('aniversario', 'Feliz aniversário, {nome}! 🎉 Que seu novo ano seja leve, organizado e cheio de coisas boas. Um abraço, Isa', NULL),
  ('natal', 'Oi, {nome}! Passando para desejar um Feliz Natal para você e sua família. Obrigada pela confiança! 🎄 Um abraço, Isa', NULL),
  ('ano_novo', 'Feliz Ano Novo, {nome}! Que {ano} venha leve e com espaço para tudo o que importa. ✨ Um abraço, Isa', NULL),
  ('dia_maes', 'Feliz Dia das Mães, {nome}! Que hoje você seja muito cuidada, do jeitinho que cuida de todos. 💐 Um abraço, Isa', NULL),
  ('dia_mulher', 'Feliz Dia da Mulher, {nome}! Que seu dia seja leve e cheio de carinho. 🌷 Um abraço, Isa', NULL),
  ('pos_avaliacao', E'Oi, {nome}! Como está sendo o dia a dia com a casa organizada? 💕\nSe puder, deixe uma avaliação do meu trabalho no Google, me ajuda muito: {link_avaliacao}\nE se quiser me contar em poucas palavras como foi a experiência, posso usar como depoimento? Obrigada! Isa', 3),
  ('pos_casa_nova', 'Oi, {nome}! Já faz um mês da mudança. Como está a casa nova? Está tudo funcionando bem no dia a dia? Se precisar de algo, é só me chamar. Um abraço, Isa', 30),
  ('reativar', 'Oi, {nome}! Tudo bem? Faz um tempinho desde a nossa última organização. Que tal marcarmos uma manutenção para deixar tudo em ordem de novo? Tenho algumas datas livres. Um abraço, Isa', NULL)
) AS m(chave, texto, dias);
