import type { TextoDeAviso } from './avisos-de-embargos';

/** Los avisos del recibo de un goce de vacaciones y los de quien sale de vacaciones sin que se le haya pagado. */
export const TEXTOS_DE_VACACIONES: Record<string, TextoDeAviso> = {
  vacaciones_sin_pagar: {
    texto:
      'Sale de vacaciones y su pago no está aprobado: las vacaciones se pagan antes de salir. Calcule y apruebe su planilla de vacaciones.',
    gravedad: 'revisar',
  },
  vacaciones_sin_pago_anticipado: {
    texto: 'La fecha de pago no es anterior al primer día: las vacaciones se pagan antes de salir.',
    gravedad: 'revisar',
  },
  goce_cruza_de_mes: {
    texto:
      'El goce pasa de un mes a otro: el IGSS se declara en el mes del pago y el mes siguiente puede quedar bajo la cuota mínima.',
    gravedad: 'informativo',
  },
  diario_sin_historial: {
    texto: 'No hay planillas anteriores para promediar: se pagó con su salario vigente. Revíselo.',
    gravedad: 'revisar',
  },
  diario_menor_que_vigente: {
    texto:
      'El promedio es menor que su salario de hoy repartido por día (descansos incluidos). Revise cuál corresponde.',
    gravedad: 'revisar',
  },
  complemento_revise_isr: {
    texto:
      'El complemento de las vacaciones sube lo que esta persona gana en el año: revise su retención de ISR. Aquí no se retiene.',
    gravedad: 'revisar',
  },
  complemento_en_finiquito: {
    texto:
      'Incluye el complemento de unas vacaciones que se gozaron «con su sueldo» y no se habían completado. Revise también su retención de ISR.',
    gravedad: 'informativo',
  },
  diario_subido_al_minimo: {
    texto: 'El promedio no llegaba al salario mínimo: se pagó el mínimo.',
    gravedad: 'informativo',
  },
};
