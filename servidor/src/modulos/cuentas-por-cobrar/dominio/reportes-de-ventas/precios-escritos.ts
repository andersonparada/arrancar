import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { listables } from './detalle-de-control.js';
import type { LineaLeida, PrecioEscritoLeido } from './filas-leidas.js';
import {
  agrupar,
  dinero,
  fecha,
  suma,
  texto,
  totalDinero,
  type SeccionDeReporte,
  type TotalDeReporte,
} from './reporte.js';

type LineaEscrita = LineaLeida & { precioEscrito: PrecioEscritoLeido };

const escritas = (lineas: readonly LineaLeida[]): LineaEscrita[] =>
  lineas.filter((linea): linea is LineaEscrita => !!linea.precioEscrito);

/** Un producto sin precio no tiene con qué compararse: no es rebaja ni alza, y se suma aparte. */
const tieneNormal = (l: LineaEscrita) => l.precioEscrito.precioNormalCentavos > 0;
const sinNormal = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) => (tieneNormal(l) ? 0 : l.precioEscrito.diferenciaCentavos));

/** Lo que se rebajó (en positivo) o lo que se subió. */
const rebajas = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) => Math.max(0, -l.precioEscrito.diferenciaCentavos));
const alzas = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) => (tieneNormal(l) ? Math.max(0, l.precioEscrito.diferenciaCentavos) : 0));

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('cliente', 'Cliente'),
  texto('producto', 'Producto'),
  texto('cantidad', 'Cantidad'),
  dinero('precioNormal', 'Precio normal'),
  dinero('precioEscrito', 'Precio escrito'),
  dinero('diferencia', 'Diferencia'),
  texto('vendedor', 'Vendedor'),
  texto('autorizadaPor', 'Autorizó la rebaja'),
];

const detalle = (lineas: readonly LineaEscrita[]): SeccionDeReporte => ({
  clave: 'precios-escritos',
  titulo: 'Precios escritos al vender',
  columnas: COLUMNAS,
  filas: lineas.map(({ precioEscrito: p, ...l }) => ({
    fecha: l.fecha,
    numero: l.numero,
    cliente: p.cliente,
    producto: l.producto,
    // Llega como `numeric(14,4)`: «2.5000» se lee «2.5», y «1.0000», «1».
    cantidad: String(Number(l.cantidad)),
    precioNormal: deCentavos(p.precioNormalCentavos),
    precioEscrito: deCentavos(p.precioCentavos),
    diferencia: deCentavos(p.diferenciaCentavos),
    vendedor: l.vendedor,
    autorizadaPor: p.autorizadaPor,
  })),
});

const porVendedor = (lineas: readonly LineaEscrita[]): SeccionDeReporte => ({
  clave: 'precios-por-vendedor',
  titulo: 'Precios escritos: rebajas y alzas por vendedor',
  columnas: [texto('vendedor', 'Vendedor'), dinero('rebajas', 'Rebajas'), dinero('alzas', 'Alzas')],
  filas: agrupar(lineas, (l) => l.vendedor ?? '').map(([vendedor, suyas]) => ({
    vendedor,
    rebajas: deCentavos(rebajas(suyas)),
    alzas: deCentavos(alzas(suyas)),
  })),
});

/**
 * Sin precios escritos en el período no sale nada: la empresa que no los usa ve el reporte de siempre. Los totales suman
 * también las ventas de control que quien mira no ve listadas.
 */
export function preciosEscritos(
  lineas: readonly LineaLeida[],
  verControl: boolean,
): { totales: TotalDeReporte[]; secciones: SeccionDeReporte[] } {
  const todas = escritas(lineas);
  if (todas.length === 0) return { totales: [], secciones: [] };
  return {
    totales: [
      totalDinero('rebajasDePrecio', 'Rebajas de precio', rebajas(todas)),
      totalDinero('alzasDePrecio', 'Alzas de precio', alzas(todas)),
      ...(todas.every(tieneNormal)
        ? []
        : [totalDinero('sinPrecioNormal', 'Vendido sin precio normal', sinNormal(todas))]),
    ],
    secciones: [detalle(listables(todas, verControl)), porVendedor(todas)],
  };
}
