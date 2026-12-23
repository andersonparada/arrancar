/** Una aplicación de un cobro que sabe de cuál se trasladó (al regularizar un comprobante con una factura). */
export interface AplicacionConOrigen {
  id: string;
  vigente: boolean;
  trasladadaDeId?: string | null;
}

/**
 * Las aplicaciones tal como salieron en el recibo (§24.8-I: el recibo entregado no se reescribe): de cada vigente se
 * sigue `trasladadaDeId` hasta la primera, la del comprobante que se pagó, y se devuelven en su orden original. Las
 * fichas, los saldos y los reportes usan las vigentes.
 */
export function aplicacionesComoSeEmitieron<Aplicacion extends AplicacionConOrigen>(
  aplicaciones: readonly Aplicacion[],
): Aplicacion[] {
  const porId = new Map(aplicaciones.map((aplicacion) => [aplicacion.id, aplicacion]));
  const originalDe = (aplicacion: Aplicacion): Aplicacion => {
    const anterior = porId.get(aplicacion.trasladadaDeId ?? '');
    return anterior ? originalDe(anterior) : aplicacion;
  };
  const originales = new Set(aplicaciones.filter(({ vigente }) => vigente).map(originalDe));
  return aplicaciones
    .filter((aplicacion) => originales.has(aplicacion))
    .map((aplicacion) => ({ ...aplicacion, vigente: true }));
}
