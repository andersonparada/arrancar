/** Al anular por error un anticipo que salió del dinero guardado, qué pasa con ese efectivo (§20 M-5). */

const DEPOSITO = 'Si después lo lleva al banco, use «Depositar efectivo»; no lo anote aparte.';

export interface RespuestaSobreLoGuardado {
  dinero: string | null;
  /** El correcto es menor que el registrado: la diferencia vuelve. */
  esMenor: boolean;
  bancosActivo: boolean;
}

export function lineasDeLoGuardado({ dinero, esMenor, bancosActivo }: RespuestaSobreLoGuardado): string[] {
  const deposito = bancosActivo ? [DEPOSITO] : [];
  if (dinero === 'no_salio') {
    const vuelve = 'El efectivo vuelve al dinero guardado de las ventas, con fecha de hoy.';
    return [vuelve, ...deposito, 'Si el dinero no está, no use esta respuesta.'];
  }
  if (dinero !== 'a_otra_persona') return [];
  if (!esMenor) return ['El dinero guardado no cambia: la salida queda ligada al anticipo correcto.'];
  return ['La diferencia vuelve al dinero guardado de las ventas: cuente el efectivo.', ...deposito];
}
