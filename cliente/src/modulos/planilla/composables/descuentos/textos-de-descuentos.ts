import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  ClaseDeDescuento,
  Descuento,
  EstadoDeDescuento,
  FormaDeDescuento,
  FormaDePagoDeAnticipo,
} from '../../servicios/descuentos.tipos';
import { NOMBRES_DE_CONSTANCIA, NOMBRES_DE_SUBTIPO } from './constancia-de-descuento';
import { detallesDelTercero } from './detalles-del-embargo';
import { planillasDelAnticipo } from './edicion-de-anticipo';
import { NOMBRES_DE_FORMA } from './nombres-de-forma';
import { NOMBRES_DE_MEDIDA } from './edicion-en-la-liquidacion';
import { NOMBRE_DE_LO_GUARDADO } from '../pagos/nombre-de-lo-guardado';
import type { FormaDeEntrega } from './edicion-de-anticipo';

type Tono = 'campo' | 'trigo' | 'tierra' | 'rojo';

export const NOMBRES_DE_CLASE: Record<ClaseDeDescuento, string> = {
  anticipo: 'Anticipo de salario',
  deuda_con_el_patrono: 'Deuda con el patrono',
  embargo_alimentos: 'Embargo por alimentos',
  embargo_comun: 'Embargo común',
  prestamo_de_tercero: 'Préstamo de un tercero',
  cuota_sindical: 'Cuota sindical',
  otro_voluntario: 'Otro descuento voluntario',
};

export { NOMBRES_DE_FORMA };

export const NOMBRES_DE_ESTADO: Record<EstadoDeDescuento, string> = {
  vigente: 'Vigente',
  por_pagar: 'Por pagar',
  terminado: 'Terminado',
  anulado: 'Anulado',
};

export const TONOS_DE_ESTADO: Record<EstadoDeDescuento, Tono> = {
  vigente: 'campo',
  por_pagar: 'trigo',
  terminado: 'tierra',
  anulado: 'rojo',
};

export const NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO: Record<FormaDePagoDeAnticipo, string> = {
  transferencia: 'Transferencia',
  cheque: 'Cheque',
  efectivo_sin_banco: 'Efectivo sin banco',
};

/** Lo que se ofrece en la ventana: además de las formas del servidor, el dinero guardado. */
export const NOMBRES_DE_FORMA_DE_ENTREGA: Record<FormaDeEntrega, string> = {
  ...NOMBRES_DE_FORMA_DE_PAGO_DE_ANTICIPO,
  dinero_guardado: NOMBRE_DE_LO_GUARDADO,
};

/** Lo que explica cada clase al elegirla, para que el operador sepa qué está registrando y qué documento necesita. */
export const AYUDA_DE_CLASE: Record<ClaseDeDescuento, string> = {
  anticipo:
    'Un anticipo que la persona ya recibió antes de usar Arrancar. Para entregar uno nuevo use «Registrar y pagar anticipo»: se paga en el mismo paso; también puede dejarlo registrado para que otra persona lo pague. Se descuenta en el mínimo de períodos que fija la empresa (cinco o más), salvo que la persona haya pedido menos por escrito.',
  deuda_con_el_patrono:
    'Cada préstamo, vale de la tienda o comisariato o daño es un descuento propio, con su monto y su documento (vale, pagaré o aceptación). No se puede obligar a nadie a comprar en la tienda o comisariato de la empresa (CT art. 62 a): solo se descuenta un saldo firmado, con su total. Un daño solo se descuenta con la aceptación escrita de la persona o con sentencia (Código de Trabajo, art. 61).',
  embargo_alimentos:
    'Orden de un juzgado por pensión de alimentos. Se descuenta antes que los demás embargos y la planilla respeta el límite de la ley según la configuración de embargos de la empresa. Escriba el juzgado, el expediente y la fecha en que la empresa recibió la orden.',
  embargo_comun:
    'Orden de un juzgado por una deuda. La planilla retiene dentro del límite de la ley según la configuración de embargos de la empresa. Escriba el juzgado, el expediente y la fecha en que la empresa recibió la orden.',
  prestamo_de_tercero:
    'Un préstamo con una financiera o cooperativa que la persona pidió descontar de su pago. Necesita la autorización escrita de la persona.',
  cuota_sindical:
    'La cuota del sindicato o de la cooperativa, pedida por la persona o por la organización. Anote a quién se entrega lo retenido: hace falta para pagarlo.',
  otro_voluntario:
    'Cualquier otro descuento que la persona autorizó por escrito. Si lo retenido es para un tercero, anote a quién se entrega: hace falta para pagarlo.',
};

/** Lo que la fecha «Se descuenta desde» necesita explicar según la clase. */
export const AYUDA_DE_LA_FECHA_DE_INICIO: Partial<Record<ClaseDeDescuento, string>> = {
  anticipo: 'Un pago en exceso de una relación que ya terminó se registra con la fecha de ese pago, no con la de hoy.',
};

/** El mismo texto del aviso del servidor: manda la fecha de inicio de la orden, pero conviene confirmarla. */
const AYUDA_DE_NOTIFICACION_ANTERIOR =
  'La empresa recibió la orden antes de la fecha de inicio. Confirme que el juzgado fijó ese inicio; si no, use la fecha en que la recibió.';

export const AYUDA_DE_ALIMENTOS_ATRASADOS =
  'Desde cuándo se debe lo atrasado, según el oficio. Lo de más de seis meses se registra en otra orden; lo más reciente va con la pensión del mes.';

/** La ayuda de la fecha de inicio: en un embargo notificado antes de ella, pide confirmarla; si no, la de la clase. */
export function ayudaDeLaFechaDeInicio(orden: {
  clase: ClaseDeDescuento;
  fechaDeInicio: string;
  fechaDeNotificacion: string;
  /** Con la orden que continúa o su tope de fecha, la recepción es la de la primera: no se pide confirmar. */
  continuaAId?: string | null;
  oficioHasta?: string;
}): string | undefined {
  const { clase, fechaDeInicio, continuaAId, oficioHasta } = orden;
  const fechaDeNotificacion = continuaAId || oficioHasta ? '' : orden.fechaDeNotificacion;
  const esEmbargo = clase === 'embargo_alimentos' || clase === 'embargo_comun';
  if (esEmbargo && fechaDeNotificacion !== '' && fechaDeNotificacion < fechaDeInicio)
    return AYUDA_DE_NOTIFICACION_ANTERIOR;
  return AYUDA_DE_LA_FECHA_DE_INICIO[clase];
}

export const AYUDA_DE_FORMA: Record<FormaDeDescuento, string> = {
  cuota: 'Se descuenta este monto en cada planilla, hasta cubrir el monto total.',
  porcentaje: 'Se descuenta este porcentaje de lo embargable de cada planilla.',
  monto_mensual: 'Se descuenta hasta este monto por mes calendario, repartido entre las planillas del mes.',
  vale_del_periodo:
    'Se descuenta completo en la planilla de la fecha «Se descuenta desde»; lo que no quepa, en las siguientes.',
};

/** Qué dice la tarjeta de un descuento; el dinero sale solo para quien ve montos (llega en `null` si no). */
export function detallesDeDescuento(descuento: Descuento, nombreDePersona: string | null): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (nombreDePersona) detalles.push({ etiqueta: 'Persona', valor: nombreDePersona });
  detalles.push({ etiqueta: 'Desde', valor: formatearFecha(descuento.fechaDeInicio) });
  const cobro = textoDelCobro(descuento);
  if (cobro) detalles.push({ etiqueta: 'Cobro', valor: cobro });
  if (descuento.montoTotal !== null) detalles.push(...detallesDeSaldo(descuento));
  detalles.push(...detallesDeLaDeuda(descuento));
  if (descuento.juzgado) detalles.push({ etiqueta: 'Juzgado', valor: descuento.juzgado, largo: true });
  if (descuento.expediente) detalles.push({ etiqueta: 'Expediente', valor: descuento.expediente });
  detalles.push(...detallesDelTercero(descuento));
  detalles.push(...detallesDelFiniquito(descuento));
  detalles.push(...detallesDeLaSituacion(descuento));
  if (descuento.motivo) detalles.push({ etiqueta: 'Motivo', valor: descuento.motivo, largo: true });
  return detalles;
}

/** Lo que conviene ver de un vistazo: anulado por error y lo que la empresa aún debe devolver. */
function detallesDeLaSituacion({ anuladoPorError, reintegradoPorPagar }: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (anuladoPorError) detalles.push({ etiqueta: 'Anulación', valor: 'Se registró por error', largo: true });
  if (Number(reintegradoPorPagar ?? 0) > 0)
    detalles.push({ etiqueta: 'Reintegro por pagar', valor: formatearMonto(reintegradoPorPagar) });
  return detalles;
}

/** Cómo se retiene un embargo en el finiquito, y si su planilla lo terminó al acabar la relación laboral. */
function detallesDelFiniquito(descuento: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (descuento.enLaLiquidacion) {
    const monto =
      descuento.enLaLiquidacion === 'monto_ordenado' && descuento.montoEnLaLiquidacion !== null
        ? `: ${formatearMonto(descuento.montoEnLaLiquidacion)}`
        : '';
    const indemnizacion = descuento.alcanzaIndemnizacion ? ' (alcanza la indemnización)' : '';
    detalles.push({
      etiqueta: 'En el finiquito',
      valor: `${NOMBRES_DE_MEDIDA[descuento.enLaLiquidacion]}${monto}${indemnizacion}`,
      largo: true,
    });
  }
  if (descuento.terminadoPor === 'fin_de_la_relacion') {
    detalles.push({
      etiqueta: 'Cómo terminó',
      valor:
        'Se terminó al acabar la relación laboral. Confirme con el juzgado que levantó la orden: terminarlo aquí no libera al patrono.',
      largo: true,
    });
  }
  return detalles;
}

/** Un porcentaje con el formato de la empresa: dos decimales, o cuatro si trae más (`12.3456`). */
export function formatearPorcentaje(valor: string | number): string {
  const decimales = String(valor).split('.')[1]?.replace(/0+$/, '').length ?? 0;
  return `${formatearCantidad(valor, undefined, decimales > 2 ? 4 : 2)} %`;
}

/** «Q 250.00 por planilla» o «10 % de lo embargable»; vacío si no se ven montos. */
export function textoDelCobro(descuento: Pick<Descuento, 'forma' | 'cuota' | 'porcentaje'>): string {
  if (descuento.forma === 'porcentaje') {
    return descuento.porcentaje === null ? '' : `${formatearPorcentaje(descuento.porcentaje)} de lo embargable`;
  }
  if (descuento.forma === 'vale_del_periodo') return 'Completo en la planilla de su período';
  if (descuento.cuota === null) return '';
  const monto = formatearMonto(descuento.cuota);
  return descuento.forma === 'cuota' ? `${monto} por planilla` : `Hasta ${monto} por mes`;
}

/** De qué es la deuda con el patrono y el documento que la respalda. */
function detallesDeLaDeuda(descuento: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (descuento.subtipoDeDeuda)
    detalles.push({ etiqueta: 'La deuda es de', valor: NOMBRES_DE_SUBTIPO[descuento.subtipoDeDeuda] });
  if (descuento.constanciaTipo) {
    const numero = descuento.constanciaNumero ? ` · ${descuento.constanciaNumero}` : '';
    const fecha = descuento.constanciaFecha ? ` · ${formatearFecha(descuento.constanciaFecha)}` : '';
    detalles.push({
      etiqueta: 'Documento',
      valor: `${NOMBRES_DE_CONSTANCIA[descuento.constanciaTipo]}${numero}${fecha}`,
      largo: true,
    });
  }
  return detalles;
}

function detallesDeSaldo(descuento: Descuento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [{ etiqueta: 'Monto total', valor: formatearMonto(descuento.montoTotal) }];
  if (descuento.descontado !== null)
    detalles.push({ etiqueta: 'Descontado', valor: formatearMonto(descuento.descontado) });
  if (descuento.abonado !== null && Number(descuento.abonado) > 0)
    detalles.push({ etiqueta: 'Abonado', valor: formatearMonto(descuento.abonado) });
  if (Number(descuento.reintegrado ?? 0) > 0)
    detalles.push({ etiqueta: 'Reintegrado', valor: formatearMonto(descuento.reintegrado) });
  if (descuento.saldo !== null) detalles.push({ etiqueta: 'Saldo', valor: formatearMonto(descuento.saldo) });
  return detalles;
}

/** El resultado de registrar un anticipo, en una frase para el aviso de éxito. */
export function textoDeAnticipoRegistrado(descuento: {
  estado: EstadoDeDescuento;
  cuota: string | null;
  montoTotal: string | null;
}): string {
  const base =
    descuento.estado === 'por_pagar'
      ? 'Anticipo registrado: quedó por pagar. Otra persona con permiso debe pagarlo para que salga el dinero.'
      : 'Anticipo registrado y pagado.';
  const planillas =
    descuento.cuota && descuento.montoTotal ? planillasDelAnticipo(descuento.montoTotal, descuento.cuota) : null;
  if (planillas === null) return base;
  return `${base} Se descuenta en ${planillas} ${planillas === 1 ? 'planilla' : 'planillas'}, a ${formatearMonto(descuento.cuota!)} cada una.`;
}
