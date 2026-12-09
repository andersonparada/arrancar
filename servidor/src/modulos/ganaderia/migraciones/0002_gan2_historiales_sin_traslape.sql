-- GAN-2: lo que drizzle-kit no sabe escribir.
-- 1) Dos períodos de la misma categoría, ubicación o propiedad de un animal no pueden traslaparse (`hasta` nulo es
--    «sin fin»; los extremos cuentan, `[]`).
-- 2) Búsqueda del hato por arete, DIIO y nombre (trigramas; pg_trgm es una extensión «trusted» desde PostgreSQL 13).
-- 3) La auditoría de los animales no se depura mientras exista la empresa: el informe de existencias y la deducción de
--    pérdidas a la SAT se apoyan en ella (Código Tributario arts. 112 «A» y 47). Los demás recursos permanentes de
--    Ganadería (bajas, compras, ventas…) los agrega el paso de cada uno.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
ALTER TABLE "ganaderia"."categorias_de_animales" ADD CONSTRAINT "categorias_de_animales_sin_traslape" EXCLUDE USING gist ("animal_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);--> statement-breakpoint
ALTER TABLE "ganaderia"."ubicaciones" ADD CONSTRAINT "ubicaciones_sin_traslape" EXCLUDE USING gist ("animal_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);--> statement-breakpoint
ALTER TABLE "ganaderia"."propiedades_de_animales" ADD CONSTRAINT "propiedades_de_animales_sin_traslape" EXCLUDE USING gist ("animal_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "animales_arete_trgm_idx" ON "ganaderia"."animales" USING gin ("arete" gin_trgm_ops);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "animales_nombre_trgm_idx" ON "ganaderia"."animales" USING gin ("nombre" gin_trgm_ops);--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.animales', 'Soporte de las existencias de ganado y de la deducción de pérdidas (Código Tributario arts. 112 "A" y 47)')
ON CONFLICT DO NOTHING;
