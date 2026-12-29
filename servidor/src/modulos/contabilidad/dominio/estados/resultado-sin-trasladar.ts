import type { CuentaDeEstado } from './estado.js';

export interface ResultadoSeparado {
  /** Los saldos, con las cuentas de «Resultado del ejercicio» reducidas a lo que es del año del corte. */
  saldos: ReadonlyMap<string, number>;
  /** Lo demás que tienen esas cuentas, con signo de presentación (la utilidad es positiva): son resultados acumulados. */
  sinTrasladarCentavos: number;
}

/**
 * Cierre anual §6.1: de la cuenta «Resultado del ejercicio» solo es del ejercicio lo que le llevaron este año la partida
 * de cierre y una apertura posterior al 1 de enero; lo demás es de años anteriores, esté o no hecho su traslado.
 */
export function separarResultadoSinTrasladar(datos: {
  cuentas: readonly CuentaDeEstado[];
  saldos: ReadonlyMap<string, number>;
  /** Debe − Haber de lo que es del año. */
  delAnio: ReadonlyMap<string, number>;
}): ResultadoSeparado {
  const saldos = new Map(datos.saldos);
  let sinTrasladar = 0;
  for (const { id, rubro, esDeDetalle } of datos.cuentas) {
    if (rubro !== 'resultado_del_ejercicio' || !esDeDetalle) continue;
    const propio = datos.delAnio.get(id) ?? 0;
    sinTrasladar += propio - (saldos.get(id) ?? 0);
    saldos.set(id, propio);
  }
  return { saldos, sinTrasladarCentavos: sinTrasladar };
}
