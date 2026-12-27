import { z } from 'zod';
import { fechaOpcional, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import {
  CAUSAS_DE_DEVOLUCION,
  DESTINOS_DE_LO_RETENIDO,
  ESTADOS_DE_AUTORIZACION,
  FIRMEZAS,
  TIPOS_DE_RESOLUCION,
} from '../dominio/embargos/datos-de-autorizacion.js';
import { MEDIDAS_EN_LA_LIQUIDACION } from '../dominio/datos-de-descuento.js';
import {
  ALCANCES_DE_LO_RETENIDO,
  ATRASOS_DEL_OFICIO,
  ENTREGAS_ORDENADAS,
  INICIOS_SEGUN_EL_OFICIO,
} from '../dominio/embargos/datos-de-orden.js';
import { camposDelOficio } from './descuentos.esquemas-http.js';

const fecha = () => z.iso.date('Escriba la fecha como AAAA-MM-DD.');
const monto = () => z.string().trim().min(1, 'Campo obligatorio.').max(15);

export const esquemaResolucion = z.object({
  tipo: z.enum(TIPOS_DE_RESOLUCION),
  numero: z.string().trim().min(1).max(60).nullable().default(null),
  fecha: fecha(),
  recibidaEl: fecha(),
  recibidaPor: z.string().trim().min(3, 'Escriba el nombre y el puesto.').max(150),
  dejaDeRetenerDesde: fechaOpcional(),
  destinoDeLoRetenido: z.enum(DESTINOS_DE_LO_RETENIDO).nullable().default(null),
  firmeza: z.enum(FIRMEZAS).nullable().default(null),
  montoAlcanzado: z
    .string()
    .trim()
    .regex(/^\d{1,12}(\.\d{1,2})?$/, 'Escriba un monto válido.')
    .nullable()
    .default(null),
  notas: z.string().trim().max(300).nullable().default(null),
  /** Si favorece a la orden de la ficha; se envía solo cuando nombra otras. */
  favoreceAEsta: z.boolean().nullable().default(null),
  otrasOrdenes: z
    .array(z.object({ descuentoId: z.uuid(), favorecida: z.boolean() }))
    .max(20)
    .default([]),
});

export const esquemaEntrega = z.object({
  entregaOrdenada: z.enum(ENTREGAS_ORDENADAS),
  receptorOrdenado: z.string().trim().max(150).nullable().default(null),
  cuentaDeEntrega: z.string().trim().max(60).nullable().default(null),
  resolucionId: z.uuid().nullable().default(null),
  motivo: textoObligatorio(300),
});
export const esquemaRecepcion = z.object({ fechaDeNotificacion: fecha(), motivo: textoObligatorio(300) });
const escrito = () => z.string().trim().max(15).nullable().default(null);
const deLaCorreccion = { documentoDeRespaldo: textoObligatorio(150), motivo: textoObligatorio(300) };
export const esquemaLoQuePide = z.object({
  forma: z.enum(['cuota', 'porcentaje', 'monto_mensual']),
  cuota: escrito(),
  porcentaje: escrito(),
  montoTotal: escrito(),
  enLaLiquidacion: z.enum(MEDIDAS_EN_LA_LIQUIDACION).nullable().default(null),
  montoEnLaLiquidacion: escrito(),
  alcanzaIndemnizacion: z.boolean().nullable().default(null),
  ...deLaCorreccion,
});
const alimentosDelOficio = z.object({
  inicioSegunElOficio: z.enum(INICIOS_SEGUN_EL_OFICIO),
  rigeDesde: fecha().nullable().default(null),
  alcanzaLoRetenido: z.enum(ALCANCES_DE_LO_RETENIDO),
  traeAtrasos: z.enum(ATRASOS_DEL_OFICIO),
  montoDeAtrasos: escrito(),
  alimentosAtrasadosDesde: fecha().nullable().default(null),
  alcanzaIndemnizacion: z.boolean(),
});
export const esquemaClase = z.object({
  ...deLaCorreccion,
  resolucionId: z.uuid().nullable().default(null),
  alimentos: alimentosDelOficio.nullable().default(null),
});
export const esquemaConsultaDeLaClase = z.object({
  alimentosAtrasadosDesde: fecha().optional(),
  alcanzaIndemnizacion: z.stringbool().optional(),
});
export type ConsultaDeLaClase = z.infer<typeof esquemaConsultaDeLaClase>;
export const esquemaOficio = z.object({
  ...camposDelOficio,
  alimentosAtrasadosDesde: fechaOpcional(),
  motivo: z.string().trim().max(300).nullable().default(null),
});
/** Lo que ordena una resolución, con su monto; o lo retenido de más por una causa, cuyo monto mide el sistema. */
export const esquemaDevolucion = z.union([
  z.strictObject({
    causa: z.enum(CAUSAS_DE_DEVOLUCION),
    resolucionId: z.uuid().nullable().default(null),
    documentoDeRespaldo: textoObligatorio(150),
    motivo: textoObligatorio(300),
  }),
  z.object({ resolucionId: z.uuid(), monto: monto(), motivo: textoObligatorio(300) }),
]);
export const esquemaLiberacion = z.object({
  resolucionId: z.uuid(),
  lineaDeReciboId: z.uuid(),
  monto: monto(),
  motivo: textoObligatorio(300),
});
export const esquemaConsultaDeLoLiberable = z.object({ resolucionId: z.uuid(), lineaDeReciboId: z.uuid() });
export type ConsultaDeLoLiberable = z.infer<typeof esquemaConsultaDeLoLiberable>;
export const esquemaConsultaDeLasQueLiberan = z.object({ lineaDeReciboId: z.uuid() });
export type ConsultaDeLasQueLiberan = z.infer<typeof esquemaConsultaDeLasQueLiberan>;
export const esquemaReasignacion = esquemaLiberacion.extend({ ordenDestinoId: z.uuid() });
export const esquemaConsultaDeLoReasignable = z.object({ lineaDeReciboId: z.uuid() });
export type ConsultaDeLoReasignable = z.infer<typeof esquemaConsultaDeLoReasignable>;
export type ReasignacionSolicitada = z.infer<typeof esquemaReasignacion>;
export const esquemaDecision = z.object({
  decision: z.enum(['autorizar', 'rechazar']),
  motivo: z.string().trim().max(300).optional(),
  revisoElDocumento: z.boolean().optional(),
  huellaDeLoRevisado: z.string().max(64).optional(),
});
export const esquemaMotivoDeAnulacion = z.object({ motivo: textoObligatorio(300) });
export const esquemaFiltroDeAutorizaciones = z.object({ estado: z.enum(ESTADOS_DE_AUTORIZACION).optional() });

export const esquemaConsultaDeContinuables = z.object({
  trabajadorId: z.uuid(),
  clase: z.enum(['embargo_alimentos', 'embargo_comun']),
});
export const esquemaParamsDeOrden = z.object({ descuentoId: z.uuid() });
export const esquemaParamsDeResolucion = z.object({ resolucionId: z.uuid() });
export const esquemaParamsDeAutorizacion = z.object({ autorizacionId: z.uuid() });

export type ConsultaDeContinuables = z.infer<typeof esquemaConsultaDeContinuables>;
export type EntregaSolicitada = z.infer<typeof esquemaEntrega>;
export type RecepcionSolicitada = z.infer<typeof esquemaRecepcion>;
export type OficioSolicitado = z.infer<typeof esquemaOficio>;
export type LoQuePideSolicitado = z.infer<typeof esquemaLoQuePide>;
export type ClaseSolicitada = z.infer<typeof esquemaClase>;
export type ResolucionSolicitada = z.infer<typeof esquemaResolucion>;
export type DevolucionSolicitada = z.infer<typeof esquemaDevolucion>;
export type LiberacionSolicitada = z.infer<typeof esquemaLiberacion>;
export type DecisionSolicitada = z.infer<typeof esquemaDecision>;
export type MotivoSolicitado = z.infer<typeof esquemaMotivoDeAnulacion>;
export type FiltroDeAutorizaciones = z.infer<typeof esquemaFiltroDeAutorizaciones>;
export type ParamsDeOrden = z.infer<typeof esquemaParamsDeOrden>;
export type ParamsDeResolucion = z.infer<typeof esquemaParamsDeResolucion>;
export type ParamsDeAutorizacion = z.infer<typeof esquemaParamsDeAutorizacion>;
