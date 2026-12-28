import type { EntradaDeFiniquito } from './tipos.js';

/**
 * Los goces registrados que el cómputo de vacaciones tomó en cuenta, como texto comparable: si al aprobar ya no es el
 * mismo, se registró o anuló un goce después de calcular.
 */
export function huellaDeGoces({ goces, fechaDeFin }: Pick<EntradaDeFiniquito, 'goces' | 'fechaDeFin'>): string {
  return goces
    .filter(({ desde }) => desde !== undefined && desde <= fechaDeFin)
    .map(({ desde, hasta, dias, saleDeLaVentana, noRestaDelDerecho }) =>
      [desde, hasta, Number(dias), saleDeLaVentana === true, noRestaDelDerecho === true].join(' '),
    )
    .sort()
    .join(';');
}
