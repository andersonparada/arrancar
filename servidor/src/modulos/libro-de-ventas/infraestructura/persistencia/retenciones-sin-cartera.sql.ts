/**
 * Qué pasa con las retenciones de un documento que entró a la cartera (§24.10-L1). Las registradas **antes** de su primer
 * ingreso ya bajaron «Clientes sin auxiliar» (el cargo entró por el saldo): la cartera no las vuelve a descontar. Las
 * posteriores son de la cartera y no bajan el saldo sin cartera. `alias` es la tabla o el alias de las retenciones.
 */
const ingresos = (alias: string): string =>
  `select 1 from libro_de_ventas.bajas_sin_cartera b where b.documento_id = ${alias}.documento_id
    and b.clase = 'por_cobrar_sin_cartera' and b.estado = 'vigente'`;

/** La retención baja «Clientes sin auxiliar»: no hubo ningún ingreso antes de ella. */
export const registradaAntesDeIngresar = (alias: string): string =>
  `not exists (${ingresos(alias)} and b.creado_en < ${alias}.creado_en)`;

/** La cartera todavía puede descontarla: no fue parte del saldo que se ingresó. */
export const laPuedeDescontarLaCartera = (alias: string): string =>
  `(not exists (${ingresos(alias)}) or not (${registradaAntesDeIngresar(alias)}))`;
