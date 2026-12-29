import { z } from 'zod';
import { textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { LIBROS, MODOS_DE_IMPRESION } from '../dominio/impresion/libros.js';

const mes = z.coerce.number().int().min(1).max(13);

/** Qué libro, de qué ejercicio, desde qué mes hasta cuál (1 a 13) y en qué modo (el resumido solo en el Diario). */
export const esquemaSolicitudDeLibro = z.object({
  libro: z.enum(LIBROS),
  ejercicio: z.coerce.number().int().min(2000).max(2999),
  desdeMes: mes,
  hastaMes: mes,
  modo: z.enum(MODOS_DE_IMPRESION).default('detallado'),
});

/** Imprimir en definitivo: además, la confirmación expresa del Diario sin el año anterior cerrado. */
export const esquemaImpresionEnDefinitivo = esquemaSolicitudDeLibro.extend({
  confirmaDiarioAntesDelCierre: z.boolean().default(false),
});

export const esquemaParamsDeImpresion = z.object({ impresionId: z.uuid() });
export const esquemaParamsDeLibro = z.object({ libro: z.enum(LIBROS) });

export const esquemaAnulacionDeImpresion = z.object({ motivo: textoObligatorio(500) });

const folio = z.number().int().min(1).max(1_000_000);

/** La habilitación vigente de un libro (`null` la quita) y, si hace falta, el último folio usado. */
export const esquemaHabilitacionDeFolios = z.object({
  habilitacion: z.object({ resolucion: textoObligatorio(60), folioDesde: folio, folioHasta: folio }).nullable(),
  ultimoFolio: z.number().int().min(0).max(1_000_000).optional(),
});

export type SolicitudDeLibroHttp = z.output<typeof esquemaSolicitudDeLibro>;
export type ImpresionEnDefinitivoSolicitada = z.output<typeof esquemaImpresionEnDefinitivo>;
export type ParamsDeImpresion = z.output<typeof esquemaParamsDeImpresion>;
export type ParamsDeLibro = z.output<typeof esquemaParamsDeLibro>;
export type AnulacionDeImpresionSolicitada = z.output<typeof esquemaAnulacionDeImpresion>;
export type HabilitacionDeFoliosSolicitada = z.output<typeof esquemaHabilitacionDeFolios>;
