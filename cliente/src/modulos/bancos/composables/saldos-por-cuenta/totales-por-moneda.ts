import type { TotalDeSaldos, TotalesDeUnaMoneda } from '../../servicios/saldos-por-cuenta.api';

export interface GrupoDeTotales {
  titulo: string;
  total: TotalDeSaldos;
  /** Un grupo de tarjetas no tiene cheques posfechados: muestra el saldo por pagar y el disponible de crédito. */
  tarjetas?: boolean;
  porPagar?: boolean;
}

/**
 * Los grupos de totales de una moneda: Bancos y Sobregiros siempre (aunque estén en cero), y las tarjetas solo si hay
 * cuentas de ese tipo.
 */
export function gruposDeUnaMoneda(totales: TotalesDeUnaMoneda): GrupoDeTotales[] {
  const grupos: GrupoDeTotales[] = [
    { titulo: 'Bancos', total: totales.bancos },
    { titulo: 'Sobregiros bancarios', total: totales.sobregiros },
  ];
  if (totales.tarjetas.cantidadDeCuentas) {
    grupos.push({ titulo: 'Tarjetas de crédito', total: totales.tarjetas, tarjetas: true, porPagar: true });
  }
  if (totales.tarjetasConSaldoAFavor.cantidadDeCuentas) {
    grupos.push({ titulo: 'Tarjetas con saldo a favor', total: totales.tarjetasConSaldoAFavor, tarjetas: true });
  }
  return grupos;
}

const tieneCuentas = (totales: TotalesDeUnaMoneda): boolean =>
  [totales.bancos, totales.sobregiros, totales.tarjetas, totales.tarjetasConSaldoAFavor].some(
    (total) => total.cantidadDeCuentas > 0,
  );

/**
 * Los totales de cada moneda que tiene cuentas, en el orden del servidor (quetzales primero). Si ninguna tiene cuentas
 * queda la primera, para que el reporte siga mostrando sus ceros.
 */
export function gruposDeTotales(porMoneda: TotalesDeUnaMoneda[]): { moneda: string; grupos: GrupoDeTotales[] }[] {
  const conCuentas = porMoneda.filter(tieneCuentas);
  const elegidas = conCuentas.length ? conCuentas : porMoneda.slice(0, 1);
  return elegidas.map((totales) => ({ moneda: totales.moneda, grupos: gruposDeUnaMoneda(totales) }));
}
