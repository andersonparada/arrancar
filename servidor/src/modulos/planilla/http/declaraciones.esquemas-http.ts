import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { ESTADOS_DE_DECLARACION } from '../dominio/declaraciones/datos-de-declaracion.js';

/** Para que un reintento de red o un doble envío no repita el pago: el cliente manda un UUID por intento (§11). */
const claveDeIdempotencia = z.uuid().optional();

/** El mes se escribe como su primer día (`2026-03-01`); el dominio lo vuelve a revisar. */
const mes = fechaObligatoria();

/** Las cifras de una declaración nunca viajan en la solicitud: las suma el servidor de las planillas aprobadas. */
export const esquemaPrepararDeclaracion = z.object({ mes });

export const esquemaPresentacion = z.object({
  numeroDePlanillaIgss: textoObligatorio(30),
  fecha: fechaOpcional(),
  observaciones: textoOpcional(300),
});

export const esquemaPagoDeDeclaracion = z.object({
  cuentaBancariaId: idObligatorio(),
  fecha: fechaOpcional(),
  referencia: textoOpcional(100),
  claveDeIdempotencia,
});

export const esquemaAnulacionDeDeclaracion = z.object({ motivo: textoObligatorio(300), fecha: fechaOpcional() });

export const esquemaPagoDeIsr = z.object({
  mes,
  cuentaBancariaId: idObligatorio(),
  fecha: fechaOpcional(),
  referencia: textoOpcional(100),
  claveDeIdempotencia,
});

export const esquemaParamsDeclaracion = z.object({ declaracionId: z.uuid() });
export const esquemaParamsPagoDeIsr = z.object({ pagoId: z.uuid() });
export const esquemaConsultaDeDeclaraciones = z.object({ estado: z.enum(ESTADOS_DE_DECLARACION).optional() });
export const esquemaConsultaDelIsr = z.object({ mes });

export type PrepararDeclaracionSolicitada = z.infer<typeof esquemaPrepararDeclaracion>;
export type PresentacionSolicitada = z.infer<typeof esquemaPresentacion>;
export type PagoDeDeclaracionSolicitado = z.infer<typeof esquemaPagoDeDeclaracion>;
export type AnulacionDeDeclaracionSolicitada = z.infer<typeof esquemaAnulacionDeDeclaracion>;
export type PagoDeIsrSolicitado = z.infer<typeof esquemaPagoDeIsr>;
export type ParamsDeclaracion = z.infer<typeof esquemaParamsDeclaracion>;
export type ParamsPagoDeIsr = z.infer<typeof esquemaParamsPagoDeIsr>;
export type ConsultaDeDeclaraciones = z.infer<typeof esquemaConsultaDeDeclaraciones>;
export type ConsultaDelIsr = z.infer<typeof esquemaConsultaDelIsr>;
