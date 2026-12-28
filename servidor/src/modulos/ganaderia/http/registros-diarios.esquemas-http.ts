import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { MAXIMO_DE_CABEZAS } from '../dominio/movimiento-de-lote.js';
import { CAUSAS_DE_BAJA } from '../dominio/tipos-de-salida.js';

const cabezasDelDia = z.number().int().min(0).max(MAXIMO_DE_CABEZAS).default(0);

export const esquemaRegistroDiario = z
  .object({
    fecha: fechaObligatoria(),
    huevosBuenos: enteroOpcional(),
    huevosSucios: enteroOpcional(),
    huevosRotos: enteroOpcional(),
    alimentoKg: decimalOpcional(2),
    observaciones: textoOpcional(300),
    muertes: cabezasDelDia,
    descartes: cabezasDelDia,
    categoria: z.string().max(40).nullable().default(null),
    causa: z.enum(CAUSAS_DE_BAJA).nullable().default(null),
    detalleDeCausa: textoOpcional(300),
    claveDeCaptura: z.uuid(),
    corrigeA: z.uuid().nullable().default(null),
  })
  .strict();

export const esquemaParamsRegistroDiario = z.object({ registroId: z.uuid() });

export const esquemaResumenDelDia = z.object({ fecha: fechaObligatoria().optional() });

export const esquemaFiltroDePostura = z.object({
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type RegistroDiarioSolicitado = z.infer<typeof esquemaRegistroDiario>;
export type ParamsRegistroDiario = z.infer<typeof esquemaParamsRegistroDiario>;
export type ResumenDelDiaSolicitado = z.infer<typeof esquemaResumenDelDia>;
export type FiltroDePosturaSolicitado = z.infer<typeof esquemaFiltroDePostura>;
