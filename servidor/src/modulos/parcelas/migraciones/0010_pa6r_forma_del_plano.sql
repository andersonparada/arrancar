ALTER TABLE "parcelas"."dibujos" ADD COLUMN "geometria_del_plano" jsonb;--> statement-breakpoint
-- Los dibujos ya guardados: de cada anillo, puntos repartidos hasta caber en 210 vértices por figura.
UPDATE "parcelas"."dibujos" d SET "geometria_del_plano" = jsonb_build_object('type', 'MultiPolygon', 'coordinates', (
	SELECT jsonb_agg((
		SELECT jsonb_agg((
			SELECT jsonb_agg(anillo.v -> (i * n.largo / n.cuantos) ORDER BY i) || jsonb_build_array(anillo.v -> 0)
			FROM (SELECT jsonb_array_length(anillo.v) - 1 AS largo,
				least(jsonb_array_length(anillo.v) - 1, 210 / (
					SELECT sum(jsonb_array_length(p))::int FROM jsonb_array_elements(d."geometria" -> 'coordinates') p
				)) AS cuantos) n,
				generate_series(0, n.cuantos - 1) i
			GROUP BY n.largo
		) ORDER BY anillo.orden)
		FROM jsonb_array_elements(parte.v) WITH ORDINALITY anillo(v, orden)
	) ORDER BY parte.orden)
	FROM jsonb_array_elements(d."geometria" -> 'coordinates') WITH ORDINALITY parte(v, orden)
));--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ALTER COLUMN "geometria_del_plano" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ADD CONSTRAINT "dibujos_geometria_del_plano_valida" CHECK ("parcelas"."dibujos"."geometria_del_plano"->>'type' = 'MultiPolygon');--> statement-breakpoint
ALTER TABLE "parcelas"."dibujos" ADD CONSTRAINT "dibujos_geometria_del_plano_de_tamano" CHECK (octet_length("parcelas"."dibujos"."geometria_del_plano"::text) <= 16384);