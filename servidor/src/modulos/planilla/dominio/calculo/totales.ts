import { devengadoDe, devengadoEnDineroDe } from './bases.js';
import { sumaDeLineas } from './lineas.js';
import type { LineaCalculada } from './salida.js';

const delTipo = (lineas: readonly LineaCalculada[], tipo: LineaCalculada['tipo']): number =>
  sumaDeLineas(lineas, (linea) => linea.tipo === tipo);

/**
 * Los totales de un recibo a partir de sus líneas, en centavos: `neto = devengado − especie − descuentos` (la especie
 * ya la recibió la persona y no se paga en dinero, B1).
 */
export interface TotalesDelRecibo {
  devengado: number;
  /** Lo devengado en especie (alimentos y ventajas): cuenta en las bases, no en el neto. */
  especie: number;
  descuentos: number;
  neto: number;
  aportes: number;
  provisiones: number;
}

export function totalesDe(lineas: readonly LineaCalculada[]): TotalesDelRecibo {
  const devengado = devengadoDe(lineas);
  const descuentos = delTipo(lineas, 'descuento');
  return {
    devengado,
    especie: devengado - devengadoEnDineroDe(lineas),
    descuentos,
    neto: devengado - (devengado - devengadoEnDineroDe(lineas)) - descuentos,
    aportes: delTipo(lineas, 'aporte_patronal'),
    provisiones: delTipo(lineas, 'provision'),
  };
}
