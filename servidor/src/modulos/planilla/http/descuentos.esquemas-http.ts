import { CAUSAS_DE_ANULACION } from '../aplicacion/casos-uso/descuentos/anulacion-por-error.js';
import { z } from 'zod';
import { RESPUESTAS_SOBRE_LA_CAJA } from '../aplicacion/casos-uso/descuentos/anticipo-por-error.js';
import { CONSTANCIAS } from '../dominio/pagos/datos-de-pago.js';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import {
  CLASES_DE_DESCUENTO,
  ESTADOS_DE_DESCUENTO,
  FORMAS_DE_DESCUENTO,
  FORMAS_DE_PAGO_DIRECTO,
  MEDIDAS_EN_LA_LIQUIDACION,
  SUBTIPOS_DE_DEUDA,
  TIPOS_DE_CONSTANCIA,
} from '../dominio/datos-de-descuento.js';
import {
  ALCANCES_DE_LO_RETENIDO,
  ATRASOS_DEL_OFICIO,
  ENTREGAS_ORDENADAS,
  INICIOS_SEGUN_EL_OFICIO,
  ORIGENES_DE_LA_HORA,
  RESPUESTAS_SOBRE_EL_EXPEDIENTE,
} from '../dominio/embargos/datos-de-orden.js';

/** Los datos del oficio de un embargo; el dominio exige los que correspondan a la clase. */
export const camposDelOficio = {
  oficioNumero: textoOpcional(60),
  oficioSinNumero: z.boolean().default(false),
  oficioFecha: fechaOpcional(),
  recibidaPor: textoOpcional(150),
  recibidaALas: textoOpcional(8),
  origenDeLaHora: opcionOpcional(ORIGENES_DE_LA_HORA),
  entregaOrdenada: opcionOpcional(ENTREGAS_ORDENADAS),
  receptorOrdenado: textoOpcional(150),
  cuentaDeEntrega: textoOpcional(60),
  continuaAId: z.uuid().nullish(),
  queTraeElOficio: opcionOpcional(RESPUESTAS_SOBRE_EL_EXPEDIENTE),
  inicioSegunElOficio: opcionOpcional(INICIOS_SEGUN_EL_OFICIO),
  rigeDesde: fechaOpcional(),
  traeAtrasos: opcionOpcional(ATRASOS_DEL_OFICIO),
  montoDeAtrasos: decimalOpcional(2),
  alcanzaLoRetenido: opcionOpcional(ALCANCES_DE_LO_RETENIDO),
};

/** Forma de un descuento programado; las reglas (cuota, embargo, autorización) las revisa el dominio. */
export const esquemaDescuento = z.object({
  trabajadorId: idObligatorio(),
  conceptoId: idOpcional(),
  clase: opcionObligatoria(CLASES_DE_DESCUENTO),
  forma: opcionObligatoria(FORMAS_DE_DESCUENTO),
  cuota: decimalOpcional(2),
  porcentaje: decimalOpcional(4),
  montoTotal: decimalOpcional(2),
  fechaDeInicio: fechaObligatoria(),
  juzgado: textoOpcional(120),
  expediente: textoOpcional(60),
  fechaDeNotificacion: fechaOpcional(),
  beneficiarioTerceroId: idOpcional(),
  autorizacionEscrita: z.boolean().default(false),
  alcanzaAguinaldoYBono14: z.boolean().default(false),
  incluyeBonificacion: z.boolean().default(false),
  alimentosAtrasadosDesde: fechaOpcional(),
  /** Sin valor propuesto: quien registra el embargo lo lee de la orden (el dominio lo exige en los embargos). */
  enLaLiquidacion: opcionOpcional(MEDIDAS_EN_LA_LIQUIDACION),
  montoEnLaLiquidacion: decimalOpcional(2),
  alcanzaIndemnizacion: z.boolean().default(false),
  subtipoDeDeuda: opcionOpcional(SUBTIPOS_DE_DEUDA),
  constanciaTipo: opcionOpcional(TIPOS_DE_CONSTANCIA),
  constanciaNumero: textoOpcional(60),
  constanciaFecha: fechaOpcional(),
  ...camposDelOficio,
});

/** Editar lleva además el motivo, obligatorio cuando baja el monto total (es condonar); lo revisa el dominio. */
export const esquemaEdicionDeDescuento = esquemaDescuento.extend({ motivo: textoOpcional(300) });

/** Lo que trae una fila del Excel: el concepto es el de sistema de la clase y el beneficiario se elige por su nombre. */
export const esquemaDescuentoEnExcel = esquemaDescuento.omit({ conceptoId: true }).extend({
  /** Solo los anticipos que se cargan como saldo inicial. */
  fechaDeEntregaAnterior: fechaOpcional(),
  valeDeEntregaAnterior: textoOpcional(60),
});

/** Cómo sale el dinero de un anticipo: Bancos pone el resto. */
const camposDelPago = {
  fecha: fechaOpcional(),
  forma: opcionObligatoria(FORMAS_DE_PAGO_DIRECTO),
  cuentaBancariaId: idOpcional(),
  chequeraId: idOpcional(),
  chequeId: idOpcional(),
  referencia: textoOpcional(60),
  pagador: textoOpcional(150),
  /** Con efectivo sin banco: la persona firmó o puso su huella al recibir. */
  constancia: z.enum(CONSTANCIAS).optional(),
  /** El efectivo sale «del dinero guardado de las ventas». */
  delDineroGuardado: z.boolean().optional(),
};

/** Pagar un anticipo que quedó «por pagar». */
export const esquemaPagoDeAnticipo = z.object({ ...camposDelPago, claveDeIdempotencia: z.uuid().optional() });

/** Un anticipo y su pago: Bancos pone el resto. */
export const esquemaAnticipo = z.object({
  ...camposDelPago,
  /** Sin forma de pago, el anticipo queda «por pagar» para que lo entregue otra persona. */
  forma: opcionObligatoria(FORMAS_DE_PAGO_DIRECTO).optional(),
  trabajadorId: idObligatorio(),
  monto: z.string().trim().min(1, 'Campo obligatorio.').max(15),
  cuota: decimalOpcional(2),
  porcentaje: decimalOpcional(4),
  /** Se cobra en la planilla del período; solo con `planilla.anticipos.vales_del_periodo`. */
  valeDelPeriodo: z.boolean().default(false),
  autorizacionEscrita: z.boolean().default(false),
  conceptoId: idOpcional(),
  claveDeIdempotencia: z.uuid().optional(),
  motivo: textoOpcional(300),
});

/** La vista previa del plan de un anticipo: solo lo que lo determina. */
export const esquemaPlanDeAnticipo = esquemaAnticipo.pick({
  monto: true,
  cuota: true,
  porcentaje: true,
  valeDelPeriodo: true,
  autorizacionEscrita: true,
});

/** Terminar o anular lleva su motivo; el dominio revisa el largo. */
export const esquemaMotivoDeDescuento = z.object({ motivo: textoObligatorio(300) });

/** Terminar un embargo que queda por autorizar pide además la resolución que lo ordena. */
export const esquemaTerminacionDeDescuento = esquemaMotivoDeDescuento.extend({
  resolucionId: idOpcional(),
  /** La orden está mal registrada: no lleva resolución y siempre la autoriza otra persona. */
  porErrorDeRegistro: z.boolean().optional(),
});

/** Anular una deuda con el patrono además dice por qué: se registró por error o se perdona (sin valor propuesto). */
export const esquemaAnulacionDeDescuento = esquemaMotivoDeDescuento.extend({
  causa: z.enum(CAUSAS_DE_ANULACION).optional(),
  /** Solo al anular por error un anticipo entregado sin Bancos ni retiro: «¿Salió el dinero de la caja?». */
  dineroDeLaCaja: z.enum(RESPUESTAS_SOBRE_LA_CAJA).optional(),
  correcto: z
    .object({
      trabajadorId: idObligatorio(),
      monto: z.string().trim().min(1, 'Campo obligatorio.').max(15),
      pagador: z.string().trim().min(3).max(150),
      constancia: z.enum(CONSTANCIAS),
      fecha: fechaOpcional(),
      cuota: decimalOpcional(2),
      autorizacionEscrita: z.boolean().default(false),
    })
    .optional(),
});

export const esquemaParamsDescuento = z.object({ descuentoId: z.uuid() });

export const esquemaConsultaDeDescuentos = z.object({
  trabajadorId: z.uuid().optional(),
  clase: z.enum(CLASES_DE_DESCUENTO).optional(),
  estado: z.enum(ESTADOS_DE_DESCUENTO).optional(),
});

export type DescuentoSolicitado = z.infer<typeof esquemaDescuento>;
export type EdicionDeDescuentoSolicitada = z.infer<typeof esquemaEdicionDeDescuento>;
export type PagoDeAnticipoSolicitado = z.infer<typeof esquemaPagoDeAnticipo>;
export type AnticipoSolicitado = z.infer<typeof esquemaAnticipo>;
export type PlanDeAnticipoSolicitado = z.infer<typeof esquemaPlanDeAnticipo>;
export type TerminacionDeDescuentoSolicitada = z.infer<typeof esquemaTerminacionDeDescuento>;
export type MotivoDeDescuentoSolicitado = z.infer<typeof esquemaMotivoDeDescuento>;
export type AnulacionDeDescuentoSolicitada = z.infer<typeof esquemaAnulacionDeDescuento>;
export type ParamsDescuento = z.infer<typeof esquemaParamsDescuento>;
export type ConsultaDeDescuentos = z.infer<typeof esquemaConsultaDeDescuentos>;

export const esquemaParamsDeCondonacion = z.object({ descuentoId: z.uuid(), condonacionId: z.uuid() });
export type ParamsDeCondonacion = z.infer<typeof esquemaParamsDeCondonacion>;
