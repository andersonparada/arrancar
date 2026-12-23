import { sql } from 'drizzle-orm';
import { check, type AnyPgColumn } from 'drizzle-orm/pg-core';

/** Las tres columnas de la configuración de cosechas que el ciclo copia en su primera cosecha (CU-7f). */
interface ColumnasDeConfiguracion {
  coproductoAparte: AnyPgColumn;
  subproductoAparte: AnyPgColumn;
  sinProduccionEsperada: AnyPgColumn;
  baseDeLaCosecha: AnyPgColumn;
}

/** Las tres columnas se llenan juntas y solo con valores de la configuración. */
export const reglasDeConfiguracionDeCosechas = (t: ColumnasDeConfiguracion) => [
  check(
    'ciclos_configuracion_de_cosechas_completa',
    sql`(${t.coproductoAparte} is null) = (${t.subproductoAparte} is null) and (${t.subproductoAparte} is null) = (${t.sinProduccionEsperada} is null)`,
  ),
  check(
    'ciclos_configuracion_de_cosechas_valida',
    sql`(${t.coproductoAparte} is null or ${t.coproductoAparte} in ('equivalente_por_valor', 'valor_neto', 'rechazar'))
      and (${t.subproductoAparte} is null or ${t.subproductoAparte} in ('valor_neto_con_tope', 'sin_valor', 'rechazar'))
      and (${t.sinProduccionEsperada} is null or ${t.sinProduccionEsperada} in ('avisar', 'bloquear'))`,
  ),
  check(
    'ciclos_base_de_la_cosecha_valida',
    sql`${t.baseDeLaCosecha} is null or ${t.baseDeLaCosecha} in ('parcela_anotada', 'area_sembrada')`,
  ),
];
