/**
 * De qué lotes sale una línea y cuánto de cada uno, sin Vue. Se propone primero el lote que se vendió y luego los que
 * vencen antes (los que no vencen, al final); un lote vencido nunca se propone. El servidor revisa todo de nuevo.
 */
import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';
import { estaVencido, lotesVigentes } from '../lotes-vencidos';

/** Lo escrito en cada lote: id del lote y cantidad en la unidad de inventario. */
export type Reparto = Record<string, string>;

/** La cantidad en diezmilésimas, para sumar sin errores de coma flotante; `null` si lo escrito no es una cantidad. */
export function enDiezmilesimas(texto: string): number | null {
  const limpio = texto.trim();
  if (limpio === '') return 0;
  return /^\d+(\.\d{1,4})?$/.test(limpio) ? Math.round(Number(limpio) * 10000) : null;
}

export const comoTexto = (diezmilesimas: number): string => String(diezmilesimas / 10000);

/** Los lotes sin vencer, en el orden en que se proponen. */
function enOrdenDePropuesta({ lotes, lotesVendidos, fechaDeDescarga }: LineaPorDescargar) {
  const vendidos = new Set(lotesVendidos.map((toma) => toma.loteId));
  const orden = (lote: (typeof lotes)[number]) =>
    `${vendidos.has(lote.id) ? 0 : 1}${lote.fechaDeVencimiento ?? '9999'}`;
  return lotesVigentes(lotes, fechaDeDescarga).sort((a, b) => orden(a).localeCompare(orden(b)));
}

/** Primero lo mismo que se vendió de cada lote; lo que falte, en el orden de la propuesta. */
export function repartoPropuesto(linea: LineaPorDescargar): Reparto {
  let falta = enDiezmilesimas(linea.cantidad) ?? 0;
  const tomas = new Map<string, number>();
  const tomar = (loteId: string, tope: number) => {
    const toma = Math.min(falta, tope - (tomas.get(loteId) ?? 0));
    if (toma > 0) tomas.set(loteId, (tomas.get(loteId) ?? 0) + toma);
    falta -= Math.max(toma, 0);
  };
  const lotes = enOrdenDePropuesta(linea);
  const disponibleDe = (loteId: string) => enDiezmilesimas(lotes.find((l) => l.id === loteId)?.disponible ?? '') ?? 0;
  for (const { loteId, cantidad } of linea.lotesVendidos) {
    tomar(loteId, Math.min(enDiezmilesimas(cantidad) ?? 0, disponibleDe(loteId)));
  }
  lotes.forEach((lote) => tomar(lote.id, disponibleDe(lote.id)));
  return Object.fromEntries([...tomas].map(([loteId, toma]) => [loteId, comoTexto(toma)]));
}

/** Los lotes de los que se toma algo. */
export const tomasDe = (reparto: Reparto) =>
  Object.entries(reparto).flatMap(([loteId, texto]) => {
    const cantidad = enDiezmilesimas(texto);
    return cantidad ? [{ loteId, cantidad: comoTexto(cantidad) }] : [];
  });

export const vencidosDe = (linea: LineaPorDescargar, reparto: Reparto) => {
  const usados = new Set(tomasDe(reparto).map((toma) => toma.loteId));
  return linea.lotes.filter((lote) => usados.has(lote.id) && estaVencido(lote, linea.fechaDeDescarga));
};

const conUnidad = (linea: LineaPorDescargar, cantidad: string) =>
  formatearCantidadDeInventario(cantidad, linea.unidad ?? undefined);

/** Qué hay que corregir en el reparto; `null` si suma exactamente lo vendido. */
export function problemaDelReparto(linea: LineaPorDescargar, reparto: Reparto): string | null {
  const cantidades = Object.values(reparto).map(enDiezmilesimas);
  if (cantidades.some((cantidad) => cantidad === null)) return 'Escriba cantidades válidas en los lotes.';
  const tomas = tomasDe(reparto);
  if (tomas.length === 0) return 'Elija de qué lotes sale.';
  const corto = linea.lotes.find((lote) =>
    tomas.some((toma) => toma.loteId === lote.id && Number(toma.cantidad) > Number(lote.disponible)),
  );
  if (corto) return `Del lote ${corto.codigo} solo hay ${conUnidad(linea, corto.disponible)}.`;
  const suma = tomas.reduce((total, toma) => total + enDiezmilesimas(toma.cantidad)!, 0);
  if (suma === enDiezmilesimas(linea.cantidad)) return null;
  return `Reparta exactamente ${conUnidad(linea, linea.cantidad)}: lleva ${conUnidad(linea, comoTexto(suma))}.`;
}
