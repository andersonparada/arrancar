import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { MAXIMO_DE_ANIMALES_POR_SOLICITUD } from './lotes.esquemas-http.js';

/**
 * Lo que llega al trasladar: animales sueltos (hasta 1,000) o un lote completo, no los dos. Un lote mayor se traslada
 * por `loteId`, que no manda la lista. Las demás reglas las revisa el dominio.
 */
export const esquemaTraslado = z
  .object({
    fecha: fechaObligatoria(),
    animalIds: z
      .array(z.uuid())
      .min(1)
      .max(MAXIMO_DE_ANIMALES_POR_SOLICITUD)
      .nullish()
      .transform((ids) => ids ?? null),
    loteId: idOpcional(),
    localidadDeDestinoId: idObligatorio(),
    parcelaDeDestinoId: idOpcional(),
    guiaDeMovilizacion: textoOpcional(40),
    fechaDeLaGuia: fechaOpcional(),
    transportista: textoOpcional(120),
    placa: textoOpcional(15),
    observaciones: textoOpcional(300),
    lineas: z
      .array(
        z.object({ categoria: textoObligatorio(40), cabezas: z.number().int().min(1).max(MAXIMO_DE_CABEZAS) }).strict(),
      )
      .min(1)
      .max(20)
      .optional(),
    loteDeDestinoId: z.uuid().optional(),
    claveDeCaptura: z.uuid().optional(),
  })
  .strict()
  .refine((datos) => (datos.animalIds === null) !== (datos.loteId === null), {
    message: 'Elija los animales o el lote que se traslada, no los dos ni ninguno.',
    path: ['animalIds'],
  });

export const esquemaAnulacionDeTraslado = z.object({ motivo: textoObligatorio(300) }).strict();

export const esquemaParamsTraslado = z.object({ trasladoId: z.uuid() });

export const esquemaFiltroDeTraslados = z.object({
  localidadId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type TrasladoSolicitado = z.infer<typeof esquemaTraslado>;
export type AnulacionDeTrasladoSolicitada = z.infer<typeof esquemaAnulacionDeTraslado>;
export type ParamsTraslado = z.infer<typeof esquemaParamsTraslado>;
export type FiltroDeTrasladosSolicitado = z.infer<typeof esquemaFiltroDeTraslados>;
