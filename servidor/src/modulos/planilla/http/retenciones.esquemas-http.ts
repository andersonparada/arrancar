import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const comprobante = z.object({ numero: textoObligatorio(60), fecha: fechaObligatoria() });

/** El monto y el receptor nunca viajan: los pone el servidor de las líneas elegidas (§43.6). */
export const esquemaPagoDeRetencion = z.object({
  lineaIds: z.array(idObligatorio()).min(1).max(5000),
  forma: z.enum(['transferencia', 'sin_banco']),
  cuentaBancariaId: idOpcional(),
  medioReal: z.enum(['efectivo', 'cheque', 'transferencia']).nullable().default(null),
  pagador: textoOpcional(150),
  referenciaDelMedio: textoOpcional(100),
  fecha: fechaOpcional(),
  motivoDeSeparacion: z.string().trim().min(10, 'Explique el motivo.').max(300).nullable().default(null),
  comprobante: comprobante.nullable().default(null),
  claveDeIdempotencia: z.uuid().optional(),
});

export const esquemaComprobante = comprobante;
export const esquemaAnulacionDePagoDeRetencion = z.object({ motivo: textoObligatorio(300), fecha: fechaOpcional() });
export const esquemaParamsDePagoDeRetencion = z.object({ pagoId: z.uuid() });

export type PagoDeRetencionSolicitado = z.infer<typeof esquemaPagoDeRetencion>;
export type AnulacionDeRetencionSolicitada = z.infer<typeof esquemaAnulacionDePagoDeRetencion>;
export type ComprobanteSolicitado = z.infer<typeof esquemaComprobante>;
export type ParamsDePagoDeRetencion = z.infer<typeof esquemaParamsDePagoDeRetencion>;
