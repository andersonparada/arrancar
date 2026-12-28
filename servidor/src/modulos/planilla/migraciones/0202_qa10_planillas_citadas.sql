-- Era la 0193 de QA-10; se renumera al unir con GOCE. «if not exists»: una base que ya la aplicó no falla.
ALTER TABLE "planilla"."emisiones_de_constancia" ADD COLUMN IF NOT EXISTS "planillas_citadas" jsonb;
