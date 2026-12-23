/** Las líneas como estaban al entregar el recibo: vigentes, aunque después se hayan quitado, anulado o trasladado. */
export const comoSeEntregaron = <Linea extends { vigente: boolean }>(lineas: readonly Linea[]): Linea[] =>
  lineas.map((linea) => ({ ...linea, vigente: true }));

/**
 * Las aplicaciones tal como salieron en el recibo (§24.8-I: el recibo entregado no se reescribe): las que se registraron
 * con el cobro. Quitarlas, trasladarlas a una factura o anular el cobro no las borra del papel, y lo que se aplica o se
 * cruza después no le agrega renglones. Las fichas, los saldos y los reportes usan las vigentes.
 */
export const aplicacionesComoSeEmitieron = <Aplicacion extends { vigente: boolean; nacioConElCobro: boolean }>(
  aplicaciones: readonly Aplicacion[],
): Aplicacion[] => comoSeEntregaron(aplicaciones.filter(({ nacioConElCobro }) => nacioConElCobro));
