import type { ImpuestoRetenido } from '../../servicios/pagos.api';

/** Lo que las preguntas del pago dicen de la factura. Los montos, en quetzales. */
export interface DatosDeLaFactura {
  /** Lo que falta por pagar, ya sin lo retenido. */
  neto: number;
  retenciones: { impuesto: ImpuestoRetenido; monto: number }[];
  moneda: string;
  fechaEmision: string;
  /** «A-123», para el paso del dinero guardado. */
  numero: string;
  proveedor: string;
}

/** Las retenciones sumadas por impuesto. */
export function retencionesPorImpuesto(
  retenciones: readonly { impuesto: ImpuestoRetenido; monto: string }[],
): DatosDeLaFactura['retenciones'] {
  const suma = new Map<ImpuestoRetenido, number>();
  for (const { impuesto, monto } of retenciones) {
    suma.set(impuesto, Math.round(((suma.get(impuesto) ?? 0) + Number(monto)) * 100) / 100);
  }
  return [...suma].filter(([, monto]) => monto > 0).map(([impuesto, monto]) => ({ impuesto, monto }));
}

export const numeroDeFactura = (serie: string | null | undefined, numero: string): string =>
  serie ? `${serie}-${numero}` : numero;
