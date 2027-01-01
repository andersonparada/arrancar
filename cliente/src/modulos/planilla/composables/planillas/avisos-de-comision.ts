import { formatearFecha, formatearMes } from '@/modulos/core/utilidades/formato';
import type { TextoDeAviso } from './avisos-de-embargos';

/** Los avisos de las comisiones del recibo; ninguno lleva cifras. */
export const TEXTOS_DE_AVISOS_DE_COMISION: Record<string, TextoDeAviso> = {
  comision_sin_descanso: {
    texto: 'Esta comisión no paga el día de descanso, por configuración de la empresa.',
    gravedad: 'revisar',
  },
  sueldo_bajo_el_minimo_sin_comision: {
    texto:
      'El sueldo o jornal fijo está bajo el mínimo y solo la comisión lo alcanza: en un período sin comisión habrá que completarlo.',
    gravedad: 'revisar',
  },
  comision_sin_asueto: {
    texto:
      'Hay un asueto en este período y no se calculó aparte la parte de la comisión que le toca. Consúltelo con su contador y, si corresponde, anótela como un monto o encienda su pago en la configuración de Planilla y vuelva a calcular.',
    gravedad: 'revisar',
  },
  comision_asueto_semana_anterior: {
    texto:
      'No hay comisión aprobada de la semana anterior a un asueto: apruebe antes esa planilla o confirme que no hubo.',
    gravedad: 'revisar',
  },
  comision_asueto_sin_dias: {
    texto:
      'No hay días anotados del tiempo en que se ganó la comisión. Escriba cuántos trabajó para pagar el asueto de la comisión.',
    gravedad: 'revisar',
  },
  comision_asueto_pocos_dias: {
    texto: 'La comisión se repartió entre pocos días. Confirme que no falten días por anotar.',
    gravedad: 'revisar',
  },
  comision_asueto_de_mas: {
    texto: 'Un asueto de la comisión ya se pagó por un monto mayor. No se descuenta.',
    gravedad: 'revisar',
  },
  comision_asueto_mes_abierto: {
    texto: 'El mes en que se ganó la comisión no ha terminado: el asueto se completa con la siguiente comisión.',
    gravedad: 'informativo',
  },
  comision_asueto_a_mano: {
    texto: 'Si ya sumó el asueto dentro de la comisión, quítelo.',
    gravedad: 'revisar',
  },
  comision_asueto_pendiente: {
    texto: 'Hay asuetos de comisiones anteriores sin pagar. Revíselos: no se suman solos.',
    gravedad: 'revisar',
  },
  comision_cambia_isr: {
    texto: 'La comisión cambia la renta del año. Revise la retención de ISR.',
    gravedad: 'informativo',
  },
  comision_sin_minimo: {
    texto:
      'No hay un salario mínimo con qué comparar: no se revisó si la comisión llega al mínimo. Revise los datos patronales antes de aprobar.',
    gravedad: 'revisar',
  },
  comision_en_finiquito: {
    texto:
      'Las comisiones anotadas en este finiquito llevan su día de descanso y entran en los promedios de aguinaldo, Bono 14 y vacaciones. Una comisión que se gane después se liquida en otro finiquito.',
    gravedad: 'informativo',
  },
  comision_historia_parcial: {
    texto:
      'No hay pagos de todos los meses que se promedian: se usaron solo los que hay y el promedio es provisional. Agregue lo que ganó antes, con comisiones y su día de descanso, en sus saldos iniciales.',
    gravedad: 'revisar',
  },
  comision_sin_historia: {
    texto:
      'No hay comisiones anteriores para promediar. Escriba su promedio antes de pagar. Si ingresó hace poco y no tiene ninguna planilla aprobada, también puede aprobar antes su planilla ordinaria y volver a calcular.',
    gravedad: 'revisar',
  },
  comision_sin_historia_con_sueldo: {
    texto:
      'Faltan las comisiones de los meses anteriores: el promedio está incompleto. Si ingresó hace poco y no tiene ninguna planilla aprobada, puede aprobar antes su planilla ordinaria y volver a calcular.',
    gravedad: 'revisar',
  },
  comision_meses_sin_comision: {
    texto: 'Hay meses que se promedian y no tienen comisión anotada. Confirme si no hubo.',
    gravedad: 'revisar',
  },
  comision_saldo_inicial: {
    texto: 'Las cifras del saldo inicial, ¿incluyen las comisiones y su día de descanso? Confírmelo.',
    gravedad: 'revisar',
  },
  vacaciones_sin_historia_de_su_anio: {
    texto:
      'Falta la historia de un año de vacaciones pendientes: sus días van con el promedio de la fecha de fin. Revíselo.',
    gravedad: 'revisar',
  },
  indemnizacion_con_comisiones: {
    texto:
      'La indemnización se calcula con los últimos seis meses, incluidas las comisiones y su día de descanso. Si faltan meses en el sistema, súmelos al calcularla.',
    gravedad: 'revisar',
  },
};

/** Los que dicen con el detalle del aviso de qué días, cuántos o cuáles se trata. */
const CON_DETALLE: Record<string, (detalle: string) => string> = {
  comision_asueto_semana_anterior: (fecha) =>
    `No hay comisión aprobada de la semana anterior al asueto del ${formatearFecha(fecha)}: apruebe antes esa planilla o confirme que no hubo.`,
  comision_asueto_sin_dias: (detalle) => {
    const [desde, hasta] = detalle.split('/').map(formatearFecha);
    return `No hay días anotados del ${desde} al ${hasta}. Escriba cuántos trabajó para pagar el asueto de la comisión.`;
  },
  comision_asueto_pocos_dias: (dias) =>
    `La comisión se repartió entre ${Number(dias)} días. Confirme que no falten días por anotar.`,
  comision_asueto_de_mas: (fecha) =>
    `El asueto del ${formatearFecha(fecha)} ya se pagó por un monto mayor. No se descuenta.`,
  comision_asueto_mes_abierto: (mes) =>
    `${formatearMes(mes)} no ha terminado: el asueto se completa con la siguiente comisión.`,
  comision_asueto_pendiente: (fechas) =>
    `Hay asuetos de comisiones anteriores sin pagar: ${fechas.split(',').map(formatearFecha).join(', ')}.`,
};

/** El texto con lo que trae el aviso; `null` si rige el general. */
export const textoDeLaComision = (codigo: string, detalle: string | null | undefined): string | null =>
  detalle ? (CON_DETALLE[codigo]?.(detalle) ?? null) : null;
