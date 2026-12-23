import type { VencidoLeido } from './filas-leidas.js';
import { fecha, texto, type SeccionDeReporte } from './reporte.js';

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Venta'),
  texto('caja', 'Caja'),
  texto('producto', 'Producto'),
  texto('lote', 'Lote'),
  texto('cantidad', 'Cantidad'),
  texto('motivo', 'Para qué salió'),
  texto('vendedor', 'Vendió'),
  texto('autorizadoPor', 'Autorizó'),
];

/** «Lotes vencidos autorizados»: lo vencido que salió y quién respondió por ello (VCJ-6, punto 13). */
export const seccionDeVencidos = (vencidos: readonly VencidoLeido[]): SeccionDeReporte => ({
  clave: 'lotes-vencidos',
  titulo: 'Lotes vencidos autorizados',
  columnas: COLUMNAS,
  filas: vencidos.map(({ clase: _clase, unidad, cantidad, ...v }) => ({
    ...v,
    cantidad: `${cantidad} ${unidad}`.trim(),
  })),
});
