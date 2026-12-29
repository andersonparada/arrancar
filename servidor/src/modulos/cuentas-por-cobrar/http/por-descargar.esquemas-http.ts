import { z } from 'zod';
import { decimalObligatorio, idObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { camposDeLoteVencido } from './lotes-vencidos.esquemas-http.js';
import { ESTADOS_POR_DESCARGAR } from '../aplicacion/dto/por-descargar.dto.js';

const MAXIMO_DE_LINEAS_POR_PETICION = 200;
const MAXIMO_DE_LOTES_POR_LINEA = 30;

export const esquemaConsultaPorDescargar = z.object({ estado: z.enum(ESTADOS_POR_DESCARGAR).default('pendiente') });

export const esquemaDescargarPendientes = z.object({
  lineas: z
    .array(
      z.object({
        lineaId: idObligatorio(),
        lotes: z
          .array(z.object({ loteId: idObligatorio(), cantidad: decimalObligatorio(4) }))
          .max(MAXIMO_DE_LOTES_POR_LINEA)
          .default([]),
        ...camposDeLoteVencido,
      }),
    )
    .min(1, 'Elija al menos una línea.')
    .max(MAXIMO_DE_LINEAS_POR_PETICION),
});

export const esquemaParamsLinea = z.object({ lineaId: z.uuid() });
export const esquemaOtroIngrediente = z.object({
  renglonId: idObligatorio(),
  de: idObligatorio(),
  a: idObligatorio(),
});

export type ParamsLinea = z.infer<typeof esquemaParamsLinea>;
export type OtroIngredienteSolicitado = z.infer<typeof esquemaOtroIngrediente>;
export type ConsultaPorDescargar = z.infer<typeof esquemaConsultaPorDescargar>;
export type DescargarPendientesSolicitado = z.infer<typeof esquemaDescargarPendientes>;
