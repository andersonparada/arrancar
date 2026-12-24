import type { FuentesDelFiniquito } from './finiquito/fuentes-del-finiquito.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo, EntradaDeCalculo, ReglasDeEmbargo } from './entrada.js';

/**
 * Lo que el cálculo de los embargos y de los descuentos programados necesita saber de un recibo. El recibo ordinario lo
 * cumple con su `ContextoDeCalculo`; el finiquito (PL-8f) arma uno propio, sin tramos ni días: su período es la fecha de fin.
 */
export interface ContextoDeEmbargos {
  entrada: Pick<EntradaDeCalculo, 'periodo' | 'complementaria' | 'minimoDiario' | 'ordenesDeEmbargo'> & {
    descuentos: readonly DescuentoDeCalculo[];
    parametros: Pick<
      EntradaDeCalculo['parametros'],
      | 'embargoAlimentosMaxPct'
      | 'embargoComunMaxPct'
      | 'embargoAdicionalConAlimentosPct'
      | 'embargoTotalMaxConAlimentosPct'
    >;
    configuracion: { embargos: ReglasDeEmbargo };
  };
  conceptoPorId: ReadonlyMap<string, ConceptoDeCalculo>;
  /** Con la lectura `total_con_piso`, el mínimo (centavos) que el embargo no baja; si falta, el mínimo diario × los días del período. */
  pisoFijo?: number;
  /** El recibo es un finiquito: cada embargo se mide con lo que su orden manda retener de la liquidación (PL-8f). */
  enLaLiquidacion?: boolean;
  /** En el finiquito: lo que queda por fuente tras el IGSS y el ISR; cada embargo toma solo de las que su orden alcanza. */
  fuentes?: FuentesDelFiniquito;
}
