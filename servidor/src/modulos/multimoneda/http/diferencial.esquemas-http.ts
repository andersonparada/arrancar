import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';
import { codigoDeMoneda } from '../../core/monedas/http/monedas.esquemas-http.js';

const DIAS_MAXIMOS_DE_LA_LISTA = 366;
const MS_POR_DIA = 86_400_000;

/** El reporte del diferencial: un mes `AAAA-MM` y, si se quiere, una sola moneda. */
export const esquemaFiltroDelDiferencial = z.object({
  mes: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Escriba el mes como aaaa-mm.'),
  moneda: codigoDeMoneda().optional(),
});

/** La lista por revisar: un rango de fechas de hasta un año. */
export const esquemaRangoPorRevisar = z
  .object({ desde: fechaObligatoria(), hasta: fechaObligatoria() })
  .refine(({ desde, hasta }) => desde <= hasta, { message: 'La fecha inicial no puede ser posterior a la final.' })
  .refine(({ desde, hasta }) => (Date.parse(hasta) - Date.parse(desde)) / MS_POR_DIA < DIAS_MAXIMOS_DE_LA_LISTA, {
    message: `El rango no puede pasar de ${DIAS_MAXIMOS_DE_LA_LISTA} días.`,
  });

export type FiltroDelDiferencialSolicitado = z.infer<typeof esquemaFiltroDelDiferencial>;
export type RangoPorRevisarSolicitado = z.infer<typeof esquemaRangoPorRevisar>;
