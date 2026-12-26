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
const lineas = z.array(idObligatorio()).max(5000).default([]);

const pago = z.object({
  /** De estas se paga la parte sin disputa. */
  lineaIds: lineas,
  /** Y de estas, lo liberado. */
  lineaIdsLiberadas: lineas,
  /** Lo que pasó a una misma orden; se paga aparte. */
  reasignaciones: lineas,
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

export const esquemaPagoDeRetencion = pago
  .refine(
    ({ lineaIds, lineaIdsLiberadas, reasignaciones }) =>
      lineaIds.length + lineaIdsLiberadas.length + reasignaciones.length > 0,
    { message: 'Elija qué va a pagar.', path: ['lineaIds'] },
  )
  .refine(
    ({ lineaIds, lineaIdsLiberadas, reasignaciones }) =>
      reasignaciones.length === 0 || lineaIds.length + lineaIdsLiberadas.length === 0,
    { message: 'Lo que pasó de otra orden se paga aparte.', path: ['reasignaciones'] },
  );

export const esquemaComprobante = comprobante;
export const esquemaAnulacionDePagoDeRetencion = z.object({ motivo: textoObligatorio(300), fecha: fechaOpcional() });
export const esquemaParamsDePagoDeRetencion = z.object({ pagoId: z.uuid() });

export const esquemaConsultaDeDestino = z.object({ descuentoId: z.uuid() });
export type ConsultaDeDestino = z.infer<typeof esquemaConsultaDeDestino>;
export const esquemaFiltroDePagos = z.object({ descuentoId: z.uuid().optional() });
export type FiltroDePagosSolicitado = z.infer<typeof esquemaFiltroDePagos>;

export type PagoDeRetencionSolicitado = z.infer<typeof esquemaPagoDeRetencion>;
export type AnulacionDeRetencionSolicitada = z.infer<typeof esquemaAnulacionDePagoDeRetencion>;
export type ComprobanteSolicitado = z.infer<typeof esquemaComprobante>;
export type ParamsDePagoDeRetencion = z.infer<typeof esquemaParamsDePagoDeRetencion>;
