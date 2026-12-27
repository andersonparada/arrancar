import type { DestinoDelDineroDeUnCobro } from '../../core/contratos/cuentas-por-cobrar.contratos.js';
/** Primero baja lo que se debe de esa misma venta; solo el sobrante se entrega o queda a favor. */
export function repartirEntreDeudaYSobrante(totalCentavos: number, saldoDeLaVentaCentavos: number) {
  const aLaDeuda = Math.min(totalCentavos, Math.max(saldoDeLaVentaCentavos, 0));
  return { aLaDeuda, sobrante: totalCentavos - aLaDeuda };
}

export type DestinoDelSobrante = 'entregar' | 'a_favor';

export interface PosiblesDestinos {
  entregar: boolean;
  aFavor: boolean;
}

/** Sin sobrante no hay destino; con una sola salida posible, esa; con dos, se elige. */
export function destinoDelSobrante(
  sobrante: number,
  pedido: DestinoDelSobrante | null,
  posibles: PosiblesDestinos,
): DestinoDelSobrante | null | 'falta' | 'no_posible' {
  if (sobrante === 0) return null;
  const disponibles: DestinoDelSobrante[] = [
    ...(posibles.entregar ? (['entregar'] as const) : []),
    ...(posibles.aFavor ? (['a_favor'] as const) : []),
  ];
  if (pedido) return disponibles.includes(pedido) ? pedido : 'no_posible';
  return disponibles.length === 1 ? disponibles[0]! : disponibles.length ? 'falta' : 'no_posible';
}

export interface RevisionDeSegundaPersona {
  /** Lo devuelto de esa venta contando esta devolución (así no se evade en partes). */
  acumuladoCentavos: number;
  umbralCentavos: number;
  diasParaAceptar: number | null;
  fechaDeLaVenta: string;
  hoy: string;
  /** Se entrega por un medio distinto de los que se usaron para pagar. */
  otroMedio: boolean;
}

export function plazoVencido({ diasParaAceptar, fechaDeLaVenta, hoy }: RevisionDeSegundaPersona): boolean {
  if (diasParaAceptar === null) return false;
  const limite = new Date(`${fechaDeLaVenta}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + diasParaAceptar);
  return hoy > limite.toISOString().slice(0, 10);
}

/** Con el umbral en cero siempre se pide; el plazo vencido no rechaza: pide a otra persona. */
export const pideSegundaPersona = (revision: RevisionDeSegundaPersona): boolean =>
  revision.acumuladoCentavos > revision.umbralCentavos || plazoVencido(revision) || revision.otroMedio;

export interface DineroEntregado {
  /** La clase del medio con que se entregó. */
  medio: string;
  /** Salió del turno abierto de la caja. */
  conTurno: boolean;
  porBancos: boolean;
}

/** De dónde salió el dinero entregado, para que Contabilidad elija la cuenta. */
export function destinoDeLoEntregado({ medio, conTurno, porBancos }: DineroEntregado): DestinoDelDineroDeUnCobro {
  if (porBancos) return 'banco';
  if (medio === 'tarjeta') return 'tarjeta_por_liquidar';
  if (medio !== 'efectivo' && medio !== 'cheque') return 'banco';
  return conTurno ? 'caja' : 'valores_por_depositar';
}

/**
 * Un saldo a favor devuelto fuera del turno: el efectivo sale del dinero guardado; lo demás (cheque propio, nota o
 * transferencia) del banco.
 */
export function destinoDeUnSaldoDevuelto(medio: string): DestinoDelDineroDeUnCobro {
  if (medio === 'efectivo') return 'valores_por_depositar';
  return medio === 'tarjeta' ? 'tarjeta_por_liquidar' : 'banco';
}
