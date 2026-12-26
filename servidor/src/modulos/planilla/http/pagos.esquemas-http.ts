import { z } from 'zod';
import {
  decimalObligatorio,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CONSTANCIAS } from '../dominio/pagos/datos-de-pago.js';

const reciboIds = z.array(idObligatorio()).min(1).max(500);
const constancia = z.enum(CONSTANCIAS, 'Indique si la persona firmó o puso su huella.');
const motivo = textoObligatorio(300);
/** Para que un reintento de red o un doble envío no repita el pago: el cliente manda un UUID por intento (§11). */
const claveDeIdempotencia = z.uuid().optional();

/** Los montos de un pago nunca viajan en la solicitud: el servidor los calcula de los recibos (S16). */
export const esquemaTransferencia = z.object({
  reciboIds,
  cuentaBancariaId: idObligatorio(),
  fecha: fechaOpcional(),
  referencia: textoOpcional(100),
  claveDeIdempotencia,
});

export const esquemaCheques = z.object({
  cheques: z
    .array(z.object({ reciboId: idObligatorio(), chequeraId: idObligatorio(), chequeId: idOpcional() }))
    .min(1)
    .max(100),
  fecha: fechaOpcional(),
  claveDeIdempotencia,
});

export const esquemaPagoSinBanco = z.object({
  recibos: z
    .array(z.object({ reciboId: idObligatorio(), constancia }))
    .min(1)
    .max(500),
  pagador: textoObligatorio(150),
  fecha: fechaOpcional(),
  delDineroGuardado: z.boolean().optional(),
  /** El día en que de verdad se entregó, si no es el de los libros. */
  fechaDeEntrega: fechaOpcional(),
  claveDeIdempotencia,
});

export const esquemaCorreccionDePago = z.object({
  motivo,
  fechaDeEntrega: z.iso.date('Escriba qué día se entregó el dinero.'),
  pagador: textoObligatorio(150),
  constancias: z
    .array(z.object({ reciboId: idObligatorio(), constancia }))
    .max(500)
    .optional(),
  claveDeIdempotencia,
});

export const esquemaAnulacionDePago = z.object({ motivo, fecha: fechaOpcional() });

const base = {
  monto: decimalObligatorio(2),
  fecha: fechaOpcional(),
  custodio: textoOpcional(150),
  custodioUsuarioId: idOpcional(),
  claveDeIdempotencia,
};

export const esquemaRetiro = z.discriminatedUnion('forma', [
  z.object({ ...base, forma: z.literal('cheque'), chequeraId: idObligatorio(), chequeId: idOpcional() }),
  z.object({
    ...base,
    forma: z.literal('nota_de_debito'),
    cuentaBancariaId: idObligatorio(),
    referencia: textoOpcional(100),
  }),
]);

export const esquemaReparto = z.object({ reciboIds, fecha: fechaOpcional(), claveDeIdempotencia });

export const esquemaEntregas = z.object({
  entregas: z
    .array(z.object({ reciboId: idObligatorio(), constancia }))
    .min(1)
    .max(500),
});

export const esquemaDeshacerEntrega = z.object({ reciboId: idObligatorio(), motivo });

export const esquemaLiquidacion = z.object({
  devuelto: decimalObligatorio(2),
  cuentaBancariaId: idOpcional(),
  referencia: textoOpcional(100),
  faltante: decimalObligatorio(2),
  motivoDeFaltante: textoOpcional(300),
  /** Obligatorio con faltante (lo exige el dominio y responde por campo). */
  destinoDelFaltante: z
    .enum(['cuenta_por_cobrar_al_custodio', 'perdida'], { error: 'Escoja a dónde va el faltante.' })
    .nullable()
    .optional(),
  /** El tercero del custodio: obligatorio si el faltante se le cobra (Contabilidad lo lleva como cuenta por cobrar). */
  custodioTerceroId: idOpcional(),
  fecha: fechaOpcional(),
});

export const esquemaAnulacionDeRetiro = z.object({ motivo, fecha: fechaOpcional() });

export const esquemaParamsPago = z.object({ pagoId: z.uuid() });
export const esquemaParamsRetiro = z.object({ retiroId: z.uuid() });

export const esquemaConsultaDePagos = z.object({
  planillaId: z.uuid().optional(),
  retiroId: z.uuid().optional(),
  estado: z.enum(['vigente', 'anulado']).optional(),
});

export const esquemaConsultaDeRetiros = z.object({ estado: z.enum(['abierto', 'liquidado', 'anulado']).optional() });

export type TransferenciaSolicitada = z.infer<typeof esquemaTransferencia>;
export type ChequesSolicitados = z.infer<typeof esquemaCheques>;
export type PagoSinBancoSolicitado = z.infer<typeof esquemaPagoSinBanco>;
export type CorreccionDePagoSolicitada = z.infer<typeof esquemaCorreccionDePago>;
export type AnulacionDePagoSolicitada = z.infer<typeof esquemaAnulacionDePago>;
export type RetiroSolicitado = z.infer<typeof esquemaRetiro>;
export type RepartoSolicitado = z.infer<typeof esquemaReparto>;
export type EntregasSolicitadas = z.infer<typeof esquemaEntregas>;
export type EntregaPorDeshacer = z.infer<typeof esquemaDeshacerEntrega>;
export type LiquidacionSolicitada = z.infer<typeof esquemaLiquidacion>;
export type AnulacionDeRetiroSolicitada = z.infer<typeof esquemaAnulacionDeRetiro>;
export type ParamsPago = z.infer<typeof esquemaParamsPago>;
export type ParamsRetiro = z.infer<typeof esquemaParamsRetiro>;
export type ConsultaDePagos = z.infer<typeof esquemaConsultaDePagos>;
export type ConsultaDeRetiros = z.infer<typeof esquemaConsultaDeRetiros>;
