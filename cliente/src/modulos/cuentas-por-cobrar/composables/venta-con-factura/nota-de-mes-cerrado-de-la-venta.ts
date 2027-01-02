import { notaDeMesCerrado } from '@/modulos/core/utilidades/mes-cerrado';
import type { Venta } from '../../servicios/ventas.api';

/** La de su factura, propia o ligada, si se registró con el mes ya cerrado; `null` si no. */
export function notaDeMesCerradoDeLaVenta({ factura, facturaLigada }: Venta): string | null {
  if (factura) return notaDeMesCerrado({ fechaEmision: factura.fechaDeEmision, partidaEn: factura.partidaEn });
  if (!facturaLigada) return null;
  return notaDeMesCerrado({ fechaEmision: facturaLigada.fecha, partidaEn: facturaLigada.partidaEn });
}
