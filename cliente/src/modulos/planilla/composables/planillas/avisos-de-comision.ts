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
  comision_asueto_por_periodo: {
    texto:
      'El asueto de la comisión se calcula con los días y asuetos de esta planilla. Si la comisión es de todo el mes o de otro período, puede salir de más o no pagarse: revísela con su contador antes de aprobar.',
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
