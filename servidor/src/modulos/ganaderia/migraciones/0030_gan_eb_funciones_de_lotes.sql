-- GAN-E b1: lo que Drizzle no expresa de los lotes por cabezas (`planes-2026-12-26/GAN-E.md`).

-- Última defensa del saldo: ningún día puede quedar negativo. El caso de uso lo revisa antes (con la fila del lote
-- bloqueada) y da el mensaje claro; en un mismo día las entradas van primero, así que basta el cierre de cada día.
CREATE OR REPLACE FUNCTION ganaderia.exigir_saldo_de_lote()
RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  PERFORM 1 FROM ganaderia.lotes l WHERE l.id = NEW.lote_id FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM (
      SELECT sum(CASE WHEN m.tipo IN ('alta_inicial', 'nacimiento', 'recibido_de_tercero', 'otra_alta', 'compra',
                                      'paso_entrada', 'traslado_entrada') THEN m.cabezas ELSE -m.cabezas END)
             OVER (ORDER BY m.fecha RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS saldo
        FROM ganaderia.movimientos_de_lote m
       WHERE m.lote_id = NEW.lote_id AND m.categoria = NEW.categoria AND m.estado = 'vigente'
    ) dias
    WHERE dias.saldo < 0
  ) THEN
    RAISE EXCEPTION 'El saldo de cabezas del lote quedaría negativo'
      USING ERRCODE = '23514', CONSTRAINT = 'movimientos_de_lote_saldo_no_negativo';
  END IF;
  RETURN NULL;
END
$$;--> statement-breakpoint
CREATE CONSTRAINT TRIGGER movimientos_de_lote_saldo_no_negativo
  AFTER INSERT OR UPDATE OF estado ON ganaderia.movimientos_de_lote
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION ganaderia.exigir_saldo_de_lote();--> statement-breakpoint

-- Las cabezas de los lotes al final de `p_fecha`, por la finca en que estaban ese día. Como las de GAN-11, corre como el
-- dueño y la empresa sale de `app.empresa_id`; **no limita por finca**: quien la llama deja las que el operador ve.
CREATE OR REPLACE FUNCTION ganaderia.cabezas_de_lotes_en_fecha(p_fecha date)
RETURNS TABLE (
  localidad_id uuid, lote_id uuid, especie text, categoria text, finalidad text, propiedad text,
  porcentaje_propio numeric, cabezas integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT m.localidad_id, m.lote_id, l.especie, m.categoria, l.finalidad, l.propiedad, l.porcentaje_propio,
         sum(CASE WHEN m.tipo IN ('alta_inicial', 'nacimiento', 'recibido_de_tercero', 'otra_alta', 'compra',
                                  'paso_entrada', 'traslado_entrada') THEN m.cabezas ELSE -m.cabezas END)::int
    FROM ganaderia.movimientos_de_lote m
    JOIN ganaderia.lotes l ON l.id = m.lote_id AND l.empresa_id = m.empresa_id
   WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND m.estado = 'vigente' AND m.fecha <= p_fecha
   GROUP BY 1, 2, 3, 4, 5, 6, 7
  HAVING sum(CASE WHEN m.tipo IN ('alta_inicial', 'nacimiento', 'recibido_de_tercero', 'otra_alta', 'compra',
                                  'paso_entrada', 'traslado_entrada') THEN m.cabezas ELSE -m.cabezas END) <> 0
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.cabezas_de_lotes_en_fecha(date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.cabezas_de_lotes_en_fecha(date) TO arrancar_app;--> statement-breakpoint

-- Los movimientos de los lotes entre las dos fechas (incluidas). Una línea de baja sale con el tipo y la causa de su baja
-- (venta, muerte, robo…). Tampoco limita por finca.
CREATE OR REPLACE FUNCTION ganaderia.movimientos_de_lotes(p_desde date, p_hasta date)
RETURNS TABLE (
  tipo text, fecha date, localidad_id uuid, lote_id uuid, especie text, categoria text, propiedad text, causa text,
  cabezas integer
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(b.tipo, m.tipo), m.fecha, m.localidad_id, m.lote_id, l.especie, m.categoria, l.propiedad, b.causa,
         m.cabezas
    FROM ganaderia.movimientos_de_lote m
    JOIN ganaderia.lotes l ON l.id = m.lote_id AND l.empresa_id = m.empresa_id
    LEFT JOIN ganaderia.bajas b ON b.id = m.baja_id AND b.empresa_id = m.empresa_id
   WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
     AND m.estado = 'vigente' AND m.fecha BETWEEN p_desde AND p_hasta
$$;--> statement-breakpoint
REVOKE ALL ON FUNCTION ganaderia.movimientos_de_lotes(date, date) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION ganaderia.movimientos_de_lotes(date, date) TO arrancar_app;--> statement-breakpoint

-- La revisión del cierre de la carga cuenta también las cabezas de lote que entraron al inventario inicial sin peso.
CREATE OR REPLACE FUNCTION ganaderia.cabezas_sin_peso_al_alta(p_corte date)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (
    SELECT count(*)::int
      FROM ganaderia.animales a
      LEFT JOIN ganaderia.bajas b ON b.animal_id = a.id AND b.empresa_id = a.empresa_id AND b.estado = 'vigente'
     WHERE a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND a.fecha_de_alta <= p_corte AND (b.id IS NULL OR b.fecha > p_corte)
       AND NOT EXISTS (
         SELECT 1 FROM ganaderia.pesajes p
          WHERE p.animal_id = a.id AND p.empresa_id = a.empresa_id AND p.fecha = a.fecha_de_alta
       )
  ) + (
    SELECT coalesce(sum(m.cabezas), 0)::int
      FROM ganaderia.movimientos_de_lote m
     WHERE m.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       AND m.tipo = 'alta_inicial' AND m.estado = 'vigente' AND m.fecha <= p_corte AND m.peso_total_kg IS NULL
  )
$$;--> statement-breakpoint

-- El libro de los lotes y el cambio de los topes de mortalidad sin causa no se depuran.
INSERT INTO "core"."recursos_de_auditoria_permanente" ("recurso", "motivo")
VALUES
  ('ganaderia.lotes', 'Anular una entrada, una muerte o un paso de cabezas cambia las existencias'),
  ('ganaderia.configuracion', 'Subir el tope de muertes sin causa debilita el control contra ventas anotadas como muertes')
ON CONFLICT DO NOTHING;
