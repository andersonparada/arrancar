import { z } from 'zod';
import { CAUSAS_DE_AJUSTE, MAXIMO_DE_LINEAS_DE_AJUSTE } from '../dominio/ajuste.js';
import {
  decimalOpcional,
  opcionObligatoria,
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

const lineasDeLaRespuesta = z
  .array(z.uuid())
  .min(1, 'Elija al menos una línea.')
  .max(MAXIMO_DE_LINEAS_DE_AJUSTE)
  .refine((lineas) => new Set(lineas).size === lineas.length, 'No repita líneas.');

export const esquemaSinFactura = z.object({ lineas: lineasDeLaRespuesta, motivo: textoObligatorio(300) });

export const esquemaFactura = z.object({
  lineas: lineasDeLaRespuesta,
  serieFel: textoOpcional(60),
  numeroFel: textoOpcional(60),
  autorizacionFel: textoOpcional(60),
  motivo: textoOpcional(300),
});

/** Lo que quien aprueba cambia en una línea de un ajuste de conteo. */
export const esquemaCorreccionDeLinea = z.object({
  causa: opcionObligatoria(CAUSAS_DE_AJUSTE),
  soporteNumero: textoOpcional(60),
  soporteFecha: fechaOpcional().optional(),
  soporteArchivoId: idOpcional().optional(),
  costoTotal: decimalOpcional(2),
});

/** El número y la fecha mientras el ajuste espera; los dos admiten nulo. */
export const esquemaSoportePorAprobar = z.object({ soporteNumero: textoOpcional(60), soporteFecha: fechaOpcional() });

export const esquemaDebitoFiscal = z.object({ fecha: fechaObligatoria() });

export type SoportePosteriorSolicitado = z.infer<typeof esquemaSoportePosterior>;
export type SoportePosteriorEnCuerpo = z.infer<typeof esquemaSoportePosteriorEnCuerpo>;
export type DebitoFiscalSolicitado = z.infer<typeof esquemaDebitoFiscal>;
export type DejarSinSoporteSolicitado = z.infer<typeof esquemaDejarSinSoporte>;
export type CorregirSoporteSolicitado = z.infer<typeof esquemaCorregirSoporte>;
export type SinFacturaSolicitada = z.infer<typeof esquemaSinFactura>;
export type FacturaSolicitada = z.infer<typeof esquemaFactura>;
export type CorreccionDeLineaSolicitada = z.infer<typeof esquemaCorreccionDeLinea>;
export type SoportePorAprobarSolicitado = z.infer<typeof esquemaSoportePorAprobar>;
