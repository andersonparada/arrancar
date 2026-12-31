/** Por dónde se devuelve de una venta que certificó el certificador (§8.5). Sin base ni red. */
import { createHash } from 'node:crypto';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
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
  if (conFicha && (claseDeReceptor !== 'cf' || notasAConsumidorFinal)) return 'nota_del_certificador';
  return anulableEnLinea ? 'anular_y_facturar' : 'extemporanea';
}

/** La factura de pequeño contribuyente se rebaja con nota de abono; las demás, con nota de crédito. */
export const tipoDeNotaDe = (tipoDteDeLaFactura: string): 'NCRE' | 'NABN' =>
  tipoDteDeLaFactura === 'FPEQ' || tipoDteDeLaFactura === 'FCAP' ? 'NABN' : 'NCRE';

export class DevolucionSeHaceAnulando extends ReglaDeNegocioInfringida {
  readonly codigo = 'devolucion_a_consumidor_final_en_plazo';

  constructor() {
    super(
      'Esta factura no admite nota de crédito y todavía se puede anular: anúlela y facture de nuevo solo lo que ' +
        'el cliente se lleva.',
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
    super('Hay una devolución de esta venta pendiente con la nota de crédito: termínela antes de seguir.');
  }
}

export class LineasDistintasDeLaNota extends ReglaDeNegocioInfringida {
  readonly codigo = 'lineas_distintas_de_la_nota';

  constructor() {
    super('La nota de crédito ya está emitida: devuelva exactamente los mismos productos y cantidades.');
  }
}

export class ClienteDelSaldoRequerido extends DatoInvalido {
  readonly codigo = 'cliente_del_saldo_requerido';

  constructor() {
    super(
      'Para dejar saldo a favor escoja la ficha de la persona que devuelve, con su nombre: no sirve «Consumidor final».',
    );
  }
}

export class SaldoAOtroNombreConDeuda extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_a_otro_nombre_con_deuda';

  constructor() {
    super(
      'La venta todavía se debe a nombre de una ficha sin nombre: cóbrela antes de dejar saldo a favor de otra persona.',
    );
  }
}

export class SaldoEnFichaGenerica extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_en_ficha_generica';

  constructor() {
    super(
      'Una ficha sin nombre no puede guardar saldo a favor: entregue el dinero, o no rebaje más de lo que se debe.',
    );
  }
}

export class FichaDelSaldoSinIdentificacion extends ReglaDeNegocioInfringida {
  readonly codigo = 'ficha_del_saldo_sin_identificacion';

  constructor() {
    super(
      'La ficha a cuyo nombre quedaría el saldo no tiene NIT ni DPI y la empresa lo exige: anótelo en la ficha del ' +
        'cliente y repita.',
    );
  }
}

export class SaldoDeLaNotaUsado extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_de_la_nota_usado';

  constructor() {
    super(
      'El saldo de la nota de crédito ya se aplicó a otra deuda del cliente: anule esa aplicación y vuelva a intentar.',
    );
  }
}

export class DineroFueraDePlazoSinPermiso extends ReglaDeNegocioInfringida {
  readonly codigo = 'dinero_fuera_de_plazo_sin_permiso';

  constructor() {
    super(
      'La factura ya no se puede anular ni rebajar: deje el valor como saldo a favor para un cambio, o pida el ' +
        'dinero a quien tenga el permiso de devolverlo fuera de plazo.',
    );
  }
}

export class NotaDelCertificadorNoSeAnula extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_del_certificador_no_se_anula';

  constructor() {
    super('La nota de crédito la emitió el certificador y existe en la SAT: esta devolución no se puede anular.');
  }
}

export interface LoQueSeVaAHacer {
  totalCentavos: number;
  aLaDeudaCentavos: number;
  entregadoCentavos: number;
  aFavorCentavos: number;
  medioId: string | null;
  turnoId: string | null;
}

/** Lo autorizado al pedir la nota: si al certificarse ya no es lo mismo, hay que autorizar otra vez (§8.4-3). */
export function huellaDeLoQueSeVaAHacer(hacer: LoQueSeVaAHacer): string {
  const { totalCentavos, aLaDeudaCentavos, entregadoCentavos, aFavorCentavos, medioId, turnoId } = hacer;
  const datos = [totalCentavos, aLaDeudaCentavos, entregadoCentavos, aFavorCentavos, medioId, turnoId];
  return createHash('sha256').update(JSON.stringify(datos)).digest('hex');
}
