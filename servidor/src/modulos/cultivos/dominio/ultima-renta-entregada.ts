import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Un registro que entrega (o devuelve) renta de un contrato: un devengo vigente o el ajuste de un cierre vigente. */
export interface EntregaDeRenta {
  cicloId: string | null;
  articuloId: string;
  /** La del devengo, su mes; la del ajuste, la fecha del cierre. */
  fecha: string;
  /** Con signo: el ajuste que revierte es negativo. */
  cantidad: string;
  delCierre: boolean;
  registradaEn: Date;
}

const cantidadDe = (cantidad: string): bigint =>
  cantidad.startsWith('-') ? -cantidadEnDiezmilesimas(cantidad.slice(1)) : cantidadEnDiezmilesimas(cantidad);

const llaveDe = ({ cicloId, articuloId }: EntregaDeRenta): string => `${cicloId}|${articuloId}`;

/** Lo que quedó entregado por ciclo y artículo, con las reversiones de los cierres. */
function netoPorCicloYArticulo(entregas: readonly EntregaDeRenta[]): Map<string, bigint> {
  const neto = new Map<string, bigint>();
  for (const entrega of entregas)
    neto.set(llaveDe(entrega), (neto.get(llaveDe(entrega)) ?? 0n) + cantidadDe(entrega.cantidad));
  return neto;
}

/** La más reciente primero: por mes; en el mismo mes gana el ajuste; entre ajustes, la fecha de cierre posterior. */
function porReciente(a: EntregaDeRenta, b: EntregaDeRenta): number {
  return (
    b.fecha.slice(0, 7).localeCompare(a.fecha.slice(0, 7)) ||
    Number(b.delCierre) - Number(a.delCierre) ||
    b.fecha.localeCompare(a.fecha) ||
    b.registradaEn.getTime() - a.registradaEn.getTime()
  );
}

/**
 * El artículo de la última renta del contrato. Cuentan los ajustes positivos de cierres vigentes y los devengos, salvo
 * los que un cierre dejó en cero; un ajuste en cero o negativo no entrega nada.
 */
export function ultimoArticuloEntregado(entregas: readonly EntregaDeRenta[]): string | null {
  const neto = netoPorCicloYArticulo(entregas);
  const cuentan = entregas.filter(
    (entrega) => cantidadDe(entrega.cantidad) > 0n && (entrega.delCierre || neto.get(llaveDe(entrega))! > 0n),
  );
  return cuentan.sort(porReciente)[0]?.articuloId ?? null;
}
