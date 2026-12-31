import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResultadoDeLiga } from '../../servicios/por-facturar.api';
import type { Cubrible } from './edicion-de-liga';

type Renglon = ResultadoDeLiga['renglones'][number];

/** El precio de cada unidad como quedó anotado y como lo deja la factura, solo si cambia. */
function precioQueResulta(renglon: Renglon, cubrible: Cubrible | undefined): string | null {
  if (!cubrible || renglon.costoRecibido === renglon.costoFacturado) return null;
  const porUnidad = (costo: string) => formatearMonto((Number(costo) / Number(renglon.cantidad)).toFixed(2));
  return (
    `${cubrible.articuloNombre}: se anotó a ${porUnidad(renglon.costoRecibido)} por ${cubrible.unidadNombre} ` +
    `y la factura lo deja en ${porUnidad(renglon.costoFacturado)}.`
  );
}

function diferenciaDe({ enBodega, yaSalido }: ResultadoDeLiga['ajuste']): string | null {
  const partes = [
    Number(enBodega) !== 0 && `${formatearMonto(enBodega)} cambian el costo de lo que sigue en bodega`,
    Number(yaSalido) !== 0 && `${formatearMonto(yaSalido)} van a lo que ya salió`,
  ].filter(Boolean);
  return partes.length ? `De la diferencia, ${partes.join(' y ')}.` : null;
}

/** Lo que va a pasar al ligar: cuánto cubre, el precio que resulta, a dónde va la diferencia y los avisos. */
export function resumenDeLiga(ensayo: ResultadoDeLiga, cubribles: Cubrible[] = []): string {
  const { renglones, ajuste, fecha, avisos } = ensayo;
  const cuantas = renglones.length === 1 ? 'una entrada' : `${renglones.length} entradas`;
  const precios = renglones.map((r) =>
    precioQueResulta(
      r,
      cubribles.find((c) => c.movimientoId === r.movimientoId),
    ),
  );
  const conFecha = fecha ? ` con fecha ${formatearFecha(fecha)}` : '';
  return [`La factura cubre ${cuantas}${conFecha}.`, ...precios, diferenciaDe(ajuste), ...avisos]
    .filter(Boolean)
    .join(' ');
}
