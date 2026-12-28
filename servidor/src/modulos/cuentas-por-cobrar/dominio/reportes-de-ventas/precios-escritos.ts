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

/**
 * Sin referencia no hay con qué comparar: no es rebaja ni alza, y se suma aparte. Con el precio pactado, cobrar sobre
 * el menor tampoco es alza.
 */
const tieneNormal = (l: LineaEscrita) => l.precioEscrito.precioNormalCentavos > 0;
const sinNormal = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) => (tieneNormal(l) ? 0 : l.precioEscrito.diferenciaCentavos));

/** Lo que se rebajó (en positivo) o lo que se subió. */
const rebajas = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) => Math.max(0, -l.precioEscrito.diferenciaCentavos));
const alzas = (lineas: readonly LineaEscrita[]) =>
  suma(lineas, (l) =>
    tieneNormal(l) && !l.precioEscrito.pactado ? Math.max(0, l.precioEscrito.diferenciaCentavos) : 0,
  );

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('cliente', 'Cliente'),
  texto('producto', 'Producto'),
  texto('cantidad', 'Cantidad'),
  dinero('precioNormal', 'Precio de comparación'),
  dinero('precioEscrito', 'Precio escrito'),
  dinero('diferencia', 'Diferencia'),
  texto('comparacion', 'Comparado con'),
  texto('vendedor', 'Vendedor'),
  texto('autorizadaPor', 'Autorizó la rebaja'),
];

const comparadoCon = (l: LineaEscrita): string => {
  if (!tieneNormal(l)) return 'Sin precio de comparación';
  return l.precioEscrito.pactado ? 'Menor precio sin autorización' : 'Precio normal';
};

function filaDe(linea: LineaEscrita) {
  const { precioEscrito: p, ...l } = linea;
  const comparable = tieneNormal(linea);
  return {
    fecha: l.fecha,
    numero: l.numero,
    cliente: p.cliente,
    producto: l.producto,
    // Llega como `numeric(14,4)`: «2.5000» se lee «2.5», y «1.0000», «1».
    cantidad: String(Number(p.cantidad)),
    precioNormal: comparable ? deCentavos(p.precioNormalCentavos) : null,
    precioEscrito: deCentavos(p.precioCentavos),
    diferencia: comparable ? deCentavos(p.diferenciaCentavos) : null,
    comparacion: comparadoCon(linea),
    vendedor: l.vendedor,
    autorizadaPor: p.autorizadaPor,
  };
}

const detalle = (lineas: readonly LineaEscrita[]): SeccionDeReporte => ({
  clave: 'precios-escritos',
  titulo: 'Precios escritos al vender',
  columnas: COLUMNAS,
  filas: lineas.map(filaDe),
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
        : [totalDinero('sinPrecioNormal', 'Vendido sin precio de comparación', sinNormal(todas))]),
    ],
    secciones: [detalle(listables(todas, verControl)), porVendedor(todas)],
  };
}
