/** Por dónde se devuelve de una venta que certificó el certificador (§8.5). Sin base ni red. */
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ReceptorDeLaVenta } from './receptor-de-factura.js';

export const CAMINOS_DE_DEVOLUCION = ['nota_del_certificador', 'anular_y_facturar', 'extemporanea'] as const;
export type CaminoDeDevolucion = (typeof CAMINOS_DE_DEVOLUCION)[number];

export interface SituacionParaDevolver {
  claseDeReceptor: ReceptorDeLaVenta['clase'];
  /** La venta tiene ficha de cliente: sin ella el Libro de ventas no anota una nota. */
  conFicha: boolean;
  /** Ajuste de la instalación: la SAT, según lo que se sabe, no admite notas a consumidor final. */
  notasAConsumidorFinal: boolean;
  /** La factura todavía se puede anular en línea. */
  anulableEnLinea: boolean;
}

export function caminoDeLaDevolucion(situacion: SituacionParaDevolver): CaminoDeDevolucion {
  const { claseDeReceptor, conFicha, notasAConsumidorFinal, anulableEnLinea } = situacion;
  if (claseDeReceptor !== 'cf' || (notasAConsumidorFinal && conFicha)) return 'nota_del_certificador';
  return anulableEnLinea ? 'anular_y_facturar' : 'extemporanea';
}

/** La factura de pequeño contribuyente se rebaja con nota de abono; las demás, con nota de crédito. */
export const tipoDeNotaDe = (tipoDteDeLaFactura: string): 'NCRE' | 'NABN' =>
  tipoDteDeLaFactura === 'FPEQ' || tipoDteDeLaFactura === 'FCAP' ? 'NABN' : 'NCRE';

export class DevolucionSeHaceAnulando extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_a_consumidor_final_en_plazo';

  constructor() {
    super(
      'La factura es a consumidor final y todavía se puede anular: anúlela y facture de nuevo solo lo que el ' +
        'cliente se lleva.',
    );
  }
}

export class NotaLaPideElSistema extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_la_pide_el_sistema';

  constructor() {
    super('La factura la emitió el certificador: la nota la pide el sistema, no la escriba.');
  }
}

export class DevolucionYaPedida extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_en_tramite';

  constructor() {
    super('Ya hay una devolución de esta venta esperando la nota de crédito: espere la respuesta del certificador.');
  }
}

export class LineasDistintasDeLaNota extends ReglaDeNegocioInfringida {
  readonly codigo = 'lineas_distintas_de_la_nota';

  constructor() {
    super('La nota de crédito ya está emitida: devuelva exactamente los mismos productos y cantidades.');
  }
}

export class ClienteDelSaldoRequerido extends ReglaDeNegocioInfringida {
  readonly codigo = 'cliente_del_saldo_requerido';

  constructor() {
    super('Para dejar saldo a favor escoja la ficha de la persona que devuelve.');
  }
}
