-- GAN-6: lo que drizzle-kit no sabe escribir.
-- 1) Dos lactancias de la misma hembra no pueden traslaparse (`hasta` nulo es «abierta»; los extremos cuentan, `[]`).
-- 2) La auditoría de la reproducción no se depura mientras exista la empresa: anular un parto elimina crías, que son
--    existencias de ganado (soporte del informe de inventarios a la SAT, Código Tributario arts. 112 "A" y 47).
ALTER TABLE "ganaderia"."lactancias" ADD CONSTRAINT "lactancias_sin_traslape" EXCLUDE USING gist ("hembra_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.reproduccion', 'Anular un parto elimina crías, que son existencias de ganado (Código Tributario arts. 112 "A" y 47)')
ON CONFLICT DO NOTHING;
