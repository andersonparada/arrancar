import { z } from 'zod';
import { idObligatorio, idOpcional, textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_POR_DESCARGAR } from '../aplicacion/dto/por-descargar.dto.js';

const MAXIMO_DE_LINEAS_POR_PETICION = 200;

export const esquemaConsultaPorDescargar = z.object({ estado: z.enum(ESTADOS_POR_DESCARGAR).default('pendiente') });

export const esquemaDescargarPendientes = z.object({
  lineas: z
    .array(
      z.object({
        lineaId: idObligatorio(),
        loteId: idOpcional(),
        autorizacionDeLoteVencidoId: idOpcional(),
        motivoDeLoteVencido: textoOpcional(200),
      }),
    )
    .min(1, 'Elija al menos una línea.')
    .max(MAXIMO_DE_LINEAS_POR_PETICION),
});

export type ConsultaPorDescargar = z.infer<typeof esquemaConsultaPorDescargar>;
export type DescargarPendientesSolicitado = z.infer<typeof esquemaDescargarPendientes>;
