import { aDiezmilesimas } from '../cantidades.js';
import { diasEntre, valorDe, type LineaDeReporte } from './linea-de-reporte.js';
import type { CeldaDeReporte, ColumnaDeReporte, CualesOrdenes } from './reporte.js';

const COLUMNAS: ColumnaDeReporte[] = [
  { titulo: 'Proveedor', tipo: 'texto' },
  { titulo: 'Orden', tipo: 'texto' },
  { titulo: 'Qué', tipo: 'texto' },
  { titulo: 'Unidad', tipo: 'texto' },
  { titulo: 'Fecha', tipo: 'fecha' },
  { titulo: 'Para cuándo', tipo: 'fecha' },
  { titulo: 'Días de atraso', tipo: 'numero' },
  { titulo: 'Pedido', tipo: 'numero' },
  { titulo: 'Recibido', tipo: 'numero' },
  { titulo: 'Facturado', tipo: 'numero' },
  { titulo: 'Falta por llegar', tipo: 'numero' },
];

const DE_PRECIOS: ColumnaDeReporte[] = [
  { titulo: 'Moneda', tipo: 'texto' },
  { titulo: 'Valor pedido', tipo: 'monto' },
  { titulo: 'Valor de lo que falta', tipo: 'monto' },
];

const porLlegar = (linea: LineaDeReporte) => aDiezmilesimas(linea.pendiente) > 0n;

/** Días pasados desde que se esperaba, si todavía falta algo; nulo si no hay atraso. */
export function atrasoDe(linea: LineaDeReporte, hoy: string): number | null {
  if (!porLlegar(linea) || linea.fechaEsperada === null || linea.fechaEsperada >= hoy) return null;
  return diasEntre(linea.fechaEsperada, hoy);
}

const incluye: Record<CualesOrdenes, (linea: LineaDeReporte, hoy: string) => boolean> = {
  todas: () => true,
  pendientes: porLlegar,
  atrasadas: (linea, hoy) => atrasoDe(linea, hoy) !== null,
};

function fila(linea: LineaDeReporte, hoy: string, conPrecios: boolean): CeldaDeReporte[] {
  const atraso = atrasoDe(linea, hoy);
  const base = [
    ...[linea.proveedor, linea.orden, linea.descripcion, linea.unidad],
    ...[linea.fecha, linea.fechaEsperada, atraso === null ? null : String(atraso)],
    ...[linea.pedida, linea.recibida, linea.facturada, linea.pendiente],
  ];
  if (!conPrecios) return base;
  return [...base, linea.moneda, linea.total, valorDe(linea, aDiezmilesimas(linea.pendiente))];
}

interface Pedido {
  cuales: CualesOrdenes;
  hoy: string;
  conPrecios: boolean;
}

/** «Pedido, recibido y facturado»: una fila por cosa pedida, las más atrasadas primero. */
export function reporteDeOrdenes(lineas: readonly LineaDeReporte[], { cuales, hoy, conPrecios }: Pedido) {
  const elegidas = lineas
    .filter((linea) => incluye[cuales](linea, hoy))
    .sort((a, b) => (atrasoDe(b, hoy) ?? -1) - (atrasoDe(a, hoy) ?? -1));
  return {
    columnas: conPrecios ? [...COLUMNAS, ...DE_PRECIOS] : COLUMNAS,
    filas: elegidas.map((linea) => fila(linea, hoy, conPrecios)),
  };
}
