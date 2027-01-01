import { z } from 'zod';
import {
  MAXIMO_DE_VENTAS_DEL_DIA,
  MAXIMO_DE_VENTAS_POR_LIGA,
} from '../../contratos/cuentas-por-cobrar-factura-del-dia.contratos.js';
import { textoOpcional } from './esquemas-comunes.js';

/** Las ventas ya anotadas que cubre una factura, y lo propio de la del día (D1-i). Lo usan el libro y Ventas. */
export const camposDeLasVentasCubiertas = {
  ventasAnotadas: z.array(z.uuid()).min(1).max(MAXIMO_DE_VENTAS_DEL_DIA).nullish(),
  /** Las ventas anotadas son las pequeñas del día. */
  facturaDelDia: z.boolean().optional(),
  /** Por qué cubre varios días o no cuadra con las ventas. */
  motivoDeLaFacturaDelDia: textoOpcional(300),
};

/** Más de cincuenta ventas solo caben en la factura del día, y ella dice cuáles son. */
export function exigirVentasDeLaLiga(
  factura: { ventasAnotadas?: string[] | null | undefined; facturaDelDia?: boolean | undefined },
  contexto: z.RefinementCtx,
): void {
  const cuantas = factura.ventasAnotadas?.length ?? 0;
  const [message, mal] = factura.facturaDelDia
    ? ['Diga qué ventas cubre la factura del día.', cuantas === 0]
    : [`Una factura junta hasta ${MAXIMO_DE_VENTAS_POR_LIGA} ventas.`, cuantas > MAXIMO_DE_VENTAS_POR_LIGA];
  if (mal) contexto.addIssue({ code: 'custom', path: ['ventasAnotadas'], message });
}
