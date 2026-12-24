import { z } from 'zod';
import { MAXIMO_DE_MOVIMIENTOS_A_RECLASIFICAR } from '../dominio/errores-de-conceptos.js';

/** Decir de quién es el dinero de hasta 200 movimientos, cada uno el suyo y sin repetirlos (todo o nada). */
export const esquemaAsignacionDeTercero = z.object({
  asignaciones: z
    .array(z.object({ movimientoId: z.uuid(), terceroId: z.uuid().nullable() }))
    .min(1)
    .max(MAXIMO_DE_MOVIMIENTOS_A_RECLASIFICAR)
    .refine((lista) => new Set(lista.map((a) => a.movimientoId)).size === lista.length, 'Hay movimientos repetidos.'),
});

export type AsignacionDeTerceroSolicitada = z.infer<typeof esquemaAsignacionDeTercero>;
