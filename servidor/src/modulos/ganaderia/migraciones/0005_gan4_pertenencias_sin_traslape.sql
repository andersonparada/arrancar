-- GAN-4: lo que drizzle-kit no sabe escribir.
-- 1) Un animal está en un solo lote a la vez: dos pertenencias del mismo animal no pueden traslaparse (`hasta` nulo es
--    «sin fin»; los extremos cuentan, `[]`).
-- 2) La auditoría de los traslados no se depura mientras exista la empresa: es el soporte de la deducción de pérdidas y
--    del informe de inventarios a la SAT (Código Tributario arts. 112 "A" y 47).
ALTER TABLE "ganaderia"."animales_en_lotes" ADD CONSTRAINT "animales_en_lotes_sin_traslape" EXCLUDE USING gist ("animal_id" WITH =, daterange("desde", "hasta", '[]') WITH &&);--> statement-breakpoint
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.traslados', 'Soporte de la deducción de pérdidas y del informe de inventarios de ganado (Código Tributario arts. 112 "A" y 47)')
ON CONFLICT DO NOTHING;
