-- Dos períodos de uso de la misma parcela no pueden traslaparse (drizzle-kit no sabe escribir restricciones de exclusión).
-- `hasta` nulo significa «sin fin»; los extremos cuentan (`[]`).
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "parcelas"."usos" ADD CONSTRAINT "usos_sin_traslape" EXCLUDE USING gist ("parcela_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);
