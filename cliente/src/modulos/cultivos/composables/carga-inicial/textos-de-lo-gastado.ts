/** Lo que se le advierte a quien anota lo gastado antes de empezar: en la ventana, el estado vacío y la ayuda. */

import { formatearFecha } from '@/modulos/core/utilidades/formato';

export const RESTE_LO_QUE_YA_SALIO =
  'Si ya cortó, vendió o perdió parte de esta siembra, no ponga todo: reste lo que costó lo que ya salió. Reste la misma parte en cada rubro. Ejemplo: gastó Q60,000 y ya salió la mitad de la cosecha; anote Q30,000, la mitad de cada rubro.';

/** Sin la producción que falta y sin presupuesto, la primera cosecha se lleva todo lo que se anote aquí. */
export function anoteLoQueFaltaPorCosechar(fechaDeInicio: string | null): string {
  const desde = fechaDeInicio === null ? 'que empezó a usar Arrancar' : `el ${formatearFecha(fechaDeInicio)}`;
  return `Anote en el ciclo cuánto falta por cosechar desde ${desde}, sin contar lo que ya cortó, y su presupuesto (con este costo incluido); si no, la primera cosecha se lleva todo este costo.`;
}
