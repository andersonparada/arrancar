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
      'Hay un asueto en este período y no se calculó aparte la parte de la comisión que le toca. Consúltelo con su contador y, si corresponde, anótela como un monto.',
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
      'El finiquito trae una comisión y no se le calculó la parte del día de descanso. Revísela y, si corresponde, anótela como un monto.',
    gravedad: 'revisar',
  },
};
