import { z } from 'zod';
import { ESTADOS_DE_HECHO } from '../dominio/hechos/estado-de-hecho.js';

const TAMANO_POR_OMISION = 50;
const TAMANO_MAXIMO = 200;

/** Filtros y página de la bandeja de hechos; `pagina` empieza en 1 y `limite` es de 50 por omisión (máximo 200). */
export const esquemaFiltroDeHechos = z.object({
  estado: z.enum(ESTADOS_DE_HECHO).optional(),
  nombre: z.string().trim().min(1).max(100).optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(TAMANO_MAXIMO).default(TAMANO_POR_OMISION),
});

export type FiltroDeHechosSolicitado = z.output<typeof esquemaFiltroDeHechos>;

export const esquemaParametrosDeHecho = z.object({ eventoId: z.uuid() });
export const esquemaResolucion = z.object({
  motivo: z.string().trim().min(10).max(300),
  partida: z.string().trim().max(30).optional(),
});
export type ParametrosDeHecho = z.infer<typeof esquemaParametrosDeHecho>;
export type ResolucionSolicitada = z.infer<typeof esquemaResolucion>;
