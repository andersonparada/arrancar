import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESPECIES } from '../dominio/especies.js';
import { FINALIDADES_DE_LOTE } from '../dominio/finalidades-de-lote.js';

/** El máximo de animales por solicitud (CWE-770): un lote mayor se mueve en varias, o por `loteId`. */
export const MAXIMO_DE_ANIMALES_POR_SOLICITUD = 1000;

/** Lo que se corrige de un lote; las reglas de negocio las revisa el dominio. */
export const esquemaEdicionDeLote = z
  .object({
    codigo: textoObligatorio(20),
    nombre: textoObligatorio(120),
    finalidad: opcionObligatoria(FINALIDADES_DE_LOTE),
    fechaDeInicio: fechaObligatoria(),
    pesoMetaKg: decimalOpcional(2),
    gdpMetaKg: decimalOpcional(3),
    fechaObjetivo: fechaOpcional(),
    observaciones: textoOpcional(500),
  })
  .strict();

/** Lo que llega al registrar un lote: lo mismo y, además, su finca y su especie, que ya no cambian. */
export const esquemaLote = esquemaEdicionDeLote.extend({
  localidadId: idObligatorio(),
  especie: opcionObligatoria(ESPECIES),
});

export const esquemaParamsLote = z.object({ loteId: z.uuid() });

export const esquemaFiltroDeLotes = z.object({
  localidadId: z.uuid().optional(),
  estado: z.enum(['abierto', 'cerrado']).optional(),
});

export const esquemaAnimalesEnLote = z
  .object({
    animalIds: z.array(z.uuid()).min(1).max(MAXIMO_DE_ANIMALES_POR_SOLICITUD),
    fecha: fechaObligatoria(),
  })
  .strict();

export const esquemaCierreDeLote = z.object({ fecha: fechaObligatoria() }).strict();

export type LoteSolicitado = z.infer<typeof esquemaLote>;
export type EdicionDeLoteSolicitada = z.infer<typeof esquemaEdicionDeLote>;
export type ParamsLote = z.infer<typeof esquemaParamsLote>;
export type FiltroDeLotesSolicitado = z.infer<typeof esquemaFiltroDeLotes>;
export type AnimalesEnLoteSolicitados = z.infer<typeof esquemaAnimalesEnLote>;
export type CierreDeLoteSolicitado = z.infer<typeof esquemaCierreDeLote>;
