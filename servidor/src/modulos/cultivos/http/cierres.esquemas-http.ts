import { z } from 'zod';
import {
  decimalObligatorio,
  fechaOpcional,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Cerrar: la fecha (hoy por omisión), la de la última cosecha o la del último movimiento. */
export const esquemaCierre = z.object({
  fecha: fechaOpcional(),
  enLaFechaDeLaUltimaCosecha: z.boolean().optional(),
  enLaFechaDelUltimoMovimiento: z.boolean().optional(),
  preciosEnFinca: z
    .array(z.object({ articuloId: idObligatorio(), precio: decimalObligatorio(6) }))
    .max(50)
    .optional(),
  ajustesDeRenta: z
    .array(
      z.object({
        contratoId: idObligatorio(),
        cantidad: decimalObligatorio(4).optional(),
        valorUnitario: decimalObligatorio(6).optional(),
        motivo: textoOpcional(300),
        confirmarArticuloDistinto: z.boolean().optional(),
      }),
    )
    .max(50)
    .optional(),
});

export const esquemaReaperturaDeCiclo = z.object({ motivo: textoObligatorio(300) });

export type CierreSolicitado = z.infer<typeof esquemaCierre>;
export type ReaperturaSolicitada = z.infer<typeof esquemaReaperturaDeCiclo>;
