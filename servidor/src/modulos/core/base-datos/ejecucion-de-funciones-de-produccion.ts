/** Las de Producción que ejecuta `arrancar_app` (ver `ejecucion-de-funciones.ts`). */
export const DE_LA_APLICACION_DE_PRODUCCION: readonly string[] = [
  // PRO-5: cuenta empresas de la cuenta de la transacción, para no apagar Producción con costos por poner al día.
  'produccion.empresas_con_costos_por_poner_al_dia(uuid)',
  // PRO-5: quien registra la compra puede no ver las bodegas del lote; el monto solo va al evento de Contabilidad.
  'produccion.registrar_diferencias_de_costo(uuid[],uuid[],uuid)',
];

/** Las que solo llaman las anteriores. */
export const INTERNAS_DE_PRODUCCION: readonly string[] = ['produccion.diferencia_por_registrar(uuid,uuid)'];
