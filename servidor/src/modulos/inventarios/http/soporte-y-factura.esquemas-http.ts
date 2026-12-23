import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idOpcional,
  textoOpcional,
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

export const esquemaDebitoFiscal = z.object({ fecha: fechaObligatoria() });

export type SoportePosteriorSolicitado = z.infer<typeof esquemaSoportePosterior>;
export type SoportePosteriorEnCuerpo = z.infer<typeof esquemaSoportePosteriorEnCuerpo>;
export type DebitoFiscalSolicitado = z.infer<typeof esquemaDebitoFiscal>;
