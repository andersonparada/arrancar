import { cantidadDe, diasEntre, sinFacturaDe, valorDe, type LineaDeReporte } from './linea-de-reporte.js';
import type { CeldaDeReporte, ColumnaDeReporte } from './reporte.js';

const COLUMNAS: ColumnaDeReporte[] = [
  { titulo: 'Proveedor', tipo: 'texto' },
  { titulo: 'Orden', tipo: 'texto' },
  { titulo: 'Qué', tipo: 'texto' },
  { titulo: 'Unidad', tipo: 'texto' },
  { titulo: 'Recibido desde', tipo: 'fecha' },
  { titulo: 'Días', tipo: 'numero' },
  { titulo: 'Recibido', tipo: 'numero' },
  { titulo: 'Facturado', tipo: 'numero' },
  { titulo: 'Sin factura', tipo: 'numero' },
];

const DE_PRECIOS: ColumnaDeReporte[] = [
  { titulo: 'Moneda', tipo: 'texto' },
  { titulo: 'Valor según la orden', tipo: 'monto' },
];

function fila(linea: LineaDeReporte, hoy: string, conPrecios: boolean): CeldaDeReporte[] {
  const resto = sinFacturaDe(linea);
  const dias = linea.recibidaDesde === null ? null : String(diasEntre(linea.recibidaDesde, hoy));
  const base = [
    ...[linea.proveedor, linea.orden, linea.descripcion, linea.unidad],
    ...[linea.recibidaDesde, dias, linea.recibida, linea.facturada, cantidadDe(resto)],
  ];
  return conPrecios ? [...base, linea.moneda, valorDe(linea, resto)] : base;
}

/** Lo que llegó y nadie ha facturado de lo que no entra a bodega (lo de bodega lo dice Inventarios). */
export function reporteSinFactura(
  lineas: readonly LineaDeReporte[],
  { hoy, conPrecios }: { hoy: string; conPrecios: boolean },
) {
  const elegidas = lineas
    .filter((linea) => !linea.entraABodega && sinFacturaDe(linea) > 0n)
    .sort((a, b) => (a.recibidaDesde ?? hoy).localeCompare(b.recibidaDesde ?? hoy));
  return {
    columnas: conPrecios ? [...COLUMNAS, ...DE_PRECIOS] : COLUMNAS,
    filas: elegidas.map((linea) => fila(linea, hoy, conPrecios)),
  };
}
