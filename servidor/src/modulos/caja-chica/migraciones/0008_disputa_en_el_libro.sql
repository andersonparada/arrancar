-- CC-12: la disputa de la anulación pasa al Libro de compras (`libro_de_compras.disputas_de_anulacion`, migración 0041
-- del libro, que corre antes por `dependeDe`). Primero se copian las disputas abiertas de los comprobantes; si algún
-- documento no está anulado por su emisor, la llave del libro falla y la migración se detiene: es un dato inconsistente
-- que hay que ver a mano. Después «en disputa» vuelve a «por resolver» (ahora se calcula al leer) y se quitan las columnas.
INSERT INTO "libro_de_compras"."disputas_de_anulacion"
  ("empresa_id", "documento_id", "motivo", "prueba_de_pago", "periodo_limite", "origen", "creado_por", "actualizado_por", "creado_en")
SELECT c."empresa_id", c."documento_de_compra_id", c."motivo_de_la_disputa", c."prueba_de_pago",
  (date_trunc('month', d."fecha_emision") + interval '2 months')::date, 'caja-chica', c."actualizado_por", c."actualizado_por", c."actualizado_en"
FROM "caja_chica"."comprobantes" c
JOIN "libro_de_compras"."documentos" d ON d."id" = c."documento_de_compra_id" AND d."empresa_id" = c."empresa_id"
WHERE c."situacion_del_documento" = 'en_disputa';--> statement-breakpoint
UPDATE "caja_chica"."comprobantes" SET "situacion_del_documento" = 'por_resolver' WHERE "situacion_del_documento" = 'en_disputa';--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP CONSTRAINT "comprobantes_disputa_completa";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP CONSTRAINT "comprobantes_motivo_de_la_disputa_rango";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP CONSTRAINT "comprobantes_prueba_de_pago_rango";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP CONSTRAINT "comprobantes_situacion_del_documento_valida";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP COLUMN "motivo_de_la_disputa";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP COLUMN "prueba_de_pago";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" DROP COLUMN "disputa_hasta";--> statement-breakpoint
ALTER TABLE "caja_chica"."comprobantes" ADD CONSTRAINT "comprobantes_situacion_del_documento_valida" CHECK ("caja_chica"."comprobantes"."situacion_del_documento" in ('por_resolver', 'resuelto'));