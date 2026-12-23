import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idOpcional,
  textoOpcional,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';

export const esquemaSoportePosterior = z.object({
  soporteNumero: textoOpcional(60),
  soporteFecha: fechaOpcional().optional(),
});

/** El mismo soporte posterior sin mandar datos en la dirección: el archivo, si cambia, se subió antes. */
export const esquemaSoportePosteriorEnCuerpo = z.object({
  soporteNumero: textoOpcional(60),
  soporteFecha: fechaOpcional(),
  soporteArchivoId: idOpcional(),
});

export const esquemaDejarSinSoporte = z.object({
  motivo: textoObligatorio(300),
  tambienLasQueLoComparten: z.boolean().default(false),
});

export const esquemaCorregirSoporte = esquemaDejarSinSoporte.extend({
  soporteNumero: textoOpcional(60),
  soporteFecha: fechaOpcional(),
  soporteArchivoId: idOpcional(),
});

export const esquemaDebitoFiscal = z.object({ fecha: fechaObligatoria() });

export type SoportePosteriorSolicitado = z.infer<typeof esquemaSoportePosterior>;
export type SoportePosteriorEnCuerpo = z.infer<typeof esquemaSoportePosteriorEnCuerpo>;
export type DebitoFiscalSolicitado = z.infer<typeof esquemaDebitoFiscal>;
export type DejarSinSoporteSolicitado = z.infer<typeof esquemaDejarSinSoporte>;
export type CorregirSoporteSolicitado = z.infer<typeof esquemaCorregirSoporte>;
