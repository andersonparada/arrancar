import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { Recibo } from '../../servicios/planillas.api';

/** Quita tildes y mayúsculas para que «jose» encuentre a «José». */
const sinTildes = (texto: string): string => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Los recibos que esperan su pago, por nombre; los pagados y los que no se pagan (neto cero) no se ofrecen. */
export function recibosPorPagar(recibos: readonly Recibo[]): Recibo[] {
  return recibos
    .filter((recibo) => recibo.estadoDePago === 'pendiente')
    .sort((a, b) => a.nombreDelTrabajador.localeCompare(b.nombreDelTrabajador, 'es'));
}

/** Los recibos cuyo nombre contiene lo escrito; sin texto, todos. */
export function buscarPorNombre(recibos: readonly Recibo[], texto: string): Recibo[] {
  const buscado = sinTildes(texto.trim());
  return recibos.filter((recibo) => !buscado || sinTildes(recibo.nombreDelTrabajador).includes(buscado));
}

/** Lo que suman los netos de los recibos elegidos, en centavos; `null` si quien mira no ve montos. */
export function totalDeLosElegidos(recibos: readonly Recibo[], elegidos: readonly string[]): number | null {
  const ids = new Set(elegidos);
  const delPago = recibos.filter((recibo) => ids.has(recibo.id));
  if (delPago.some((recibo) => recibo.neto === null)) return null;
  return delPago.reduce((suma, recibo) => suma + (aCentavos(recibo.neto ?? '0') ?? 0), 0);
}

/** Marca o desmarca un recibo sin tocar el resto. */
export function alternarRecibo(elegidos: readonly string[], id: string): string[] {
  return elegidos.includes(id) ? elegidos.filter((otro) => otro !== id) : [...elegidos, id];
}

/** Cuántos recibos faltan por pagar y cuántos ya tienen pago, para decirlo en la ficha. */
export function conteoDePagos(recibos: readonly Recibo[]): { porPagar: number; pagados: number } {
  return {
    porPagar: recibos.filter((r) => r.estadoDePago === 'pendiente').length,
    pagados: recibos.filter((r) => r.estadoDePago === 'pagado').length,
  };
}
