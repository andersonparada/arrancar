/** Una aplicación o retención de un cobro que sabe si nació con él. */
export interface AplicacionConOrigen {
  id: string;
  vigente: boolean;
  trasladadaDeId?: string | null;
  /** Se creó en la misma transacción que el cobro; sin el dato, se toma como del recibo. */
  alEmitirse?: boolean;
}

/**
 * Lo que salió en el recibo (§24.8-I: el recibo entregado no se reescribe): lo que nació con él, aunque después se haya
 * quitado, cruzado, trasladado o anulado. Lo aplicado más tarde no aparece. Las fichas, los saldos y los reportes usan
 * las vigentes.
 */
export function aplicacionesComoSeEmitieron<Aplicacion extends AplicacionConOrigen>(
  aplicaciones: readonly Aplicacion[],
): Aplicacion[] {
  return aplicaciones
    .filter(({ trasladadaDeId, alEmitirse }) => !trasladadaDeId && alEmitirse !== false)
    .map((aplicacion) => ({ ...aplicacion, vigente: true }));
}
