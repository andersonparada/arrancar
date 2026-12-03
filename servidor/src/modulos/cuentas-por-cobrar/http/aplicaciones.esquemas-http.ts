import { z } from 'zod';
import { fechaObligatoria } from '../../core/compartido/http/esquemas-comunes.js';

/** Hasta cuántos cargos se rebajan en una sola aplicación. */
const MAXIMO_DE_CARGOS = 100;

export const esquemaParamsDeAbono = z.object({ abonoId: z.uuid() });
export const esquemaParamsDeAplicacion = z.object({ aplicacionId: z.uuid() });
export const esquemaParamsDeDocumentoDeAplicaciones = z.object({ documentoId: z.uuid() });
export const esquemaParamsDeCliente = z.object({ clienteId: z.uuid() });

const monto = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba el monto con hasta dos decimales.');

/** Lo que el abono rebaja de cada cargo; la fecha es hoy si falta. */
export const esquemaAplicarAbono = z.object({
  fecha: fechaObligatoria().optional(),
  aplicaciones: z
    .array(z.object({ cargoId: z.uuid(), monto }))
    .min(1)
    .max(MAXIMO_DE_CARGOS),
});

export const esquemaQuitarAplicacion = z.object({ motivo: z.string().trim().min(1).max(300) });

/** `corte` (`AAAA-MM-DD`) es hoy si falta. */
export const esquemaCorteDeSaldos = z.object({ corte: fechaObligatoria().optional() });

export type ParamsDeAbono = z.infer<typeof esquemaParamsDeAbono>;
export type ParamsDeAplicacion = z.infer<typeof esquemaParamsDeAplicacion>;
export type ParamsDeDocumentoDeAplicaciones = z.infer<typeof esquemaParamsDeDocumentoDeAplicaciones>;
export type ParamsDeCliente = z.infer<typeof esquemaParamsDeCliente>;
export type AplicarAbonoSolicitado = z.output<typeof esquemaAplicarAbono>;
export type QuitarAplicacionSolicitado = z.output<typeof esquemaQuitarAplicacion>;
export type CorteDeSaldosSolicitado = z.output<typeof esquemaCorteDeSaldos>;
