-- Cada linea aprobada sabe cual es su movimiento (CT-INV-b). Los de antes se emparejan por orden y secuencia, solo si
-- hay tantas lineas como movimientos y articulo, lote y cantidad coinciden; lo que no calce queda nulo.
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "movimiento_id" uuid;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD COLUMN "soporte_completado_el" date;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_movimiento_fk" FOREIGN KEY ("movimiento_id","empresa_id") REFERENCES "inventarios"."movimientos"("id","empresa_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "lineas_de_ajuste_movimiento_unico" ON "inventarios"."lineas_de_ajuste" USING btree ("movimiento_id") WHERE "inventarios"."lineas_de_ajuste"."movimiento_id" is not null;--> statement-breakpoint
ALTER TABLE "inventarios"."lineas_de_ajuste" ADD CONSTRAINT "lineas_de_ajuste_soporte_completado" CHECK ("inventarios"."lineas_de_ajuste"."soporte_completado_el" is null or "inventarios"."lineas_de_ajuste"."con_soporte" is true);--> statement-breakpoint
WITH lineas AS (
  SELECT l.id, l.empresa_id, d.id AS documento_id, l.articulo_id, l.lote_id, l.cantidad,
         row_number() OVER (PARTITION BY d.id ORDER BY l.orden) AS lugar,
         count(*) OVER (PARTITION BY d.id) AS total
    FROM inventarios.lineas_de_ajuste l
    JOIN inventarios.documentos d ON d.ajuste_id = l.ajuste_id AND d.empresa_id = l.empresa_id
), movimientos_del_ajuste AS (
  SELECT m.id, m.documento_id, m.articulo_id, m.lote_id, m.cantidad,
         row_number() OVER (PARTITION BY m.documento_id ORDER BY m.secuencia) AS lugar,
         count(*) OVER (PARTITION BY m.documento_id) AS total
    FROM inventarios.movimientos m
    JOIN inventarios.documentos d ON d.id = m.documento_id AND d.clase = 'ajuste'
)
UPDATE inventarios.lineas_de_ajuste l SET movimiento_id = m.id
  FROM lineas x
  JOIN movimientos_del_ajuste m ON m.documento_id = x.documento_id AND m.lugar = x.lugar AND m.total = x.total
 WHERE l.id = x.id AND m.articulo_id = x.articulo_id AND m.lote_id IS NOT DISTINCT FROM x.lote_id
   AND m.cantidad = x.cantidad;
--> statement-breakpoint
CREATE TRIGGER lineas_de_ajuste_soporte_firme BEFORE UPDATE ON "inventarios"."lineas_de_ajuste"
FOR EACH ROW WHEN (old.con_soporte IS TRUE)
EXECUTE FUNCTION core.proteger_columnas('con_soporte', 'soporte_numero', 'soporte_archivo_id', 'soporte_completado_el');
--> statement-breakpoint
CREATE TRIGGER lineas_de_ajuste_movimiento_fijo BEFORE UPDATE ON "inventarios"."lineas_de_ajuste"
FOR EACH ROW WHEN (old.movimiento_id IS NOT NULL) EXECUTE FUNCTION core.proteger_columnas('movimiento_id');
