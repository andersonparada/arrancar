import { deCentavos } from '../liga-con-factura.js';
import type { CeldaDeReporte, ColumnaDeReporte } from './reporte.js';

export interface DocumentoSinOrden {
  fecha: string;
  tipo: string;
  numero: string;
  proveedor: string;
  /** Centavos de quetzal. */
  total: bigint;
  ligado: bigint;
}

const TIPOS: Record<string, string> = { recibo: 'Recibo', factura_especial: 'Factura especial' };

const COLUMNAS: ColumnaDeReporte[] = [
  { titulo: 'Proveedor', tipo: 'texto' },
  { titulo: 'Documento', tipo: 'texto' },
  { titulo: 'Fecha', tipo: 'fecha' },
  { titulo: 'Cómo está', tipo: 'texto' },
];

const DE_PRECIOS: ColumnaDeReporte[] = [
  { titulo: 'Total (Q)', tipo: 'monto' },
  { titulo: 'Sin orden (Q)', tipo: 'monto' },
];

function fila({ fecha, tipo, numero, proveedor, total, ligado }: DocumentoSinOrden, conPrecios: boolean) {
  const base: CeldaDeReporte[] = [
    proveedor,
    `${TIPOS[tipo] ?? 'Factura'} ${numero}`,
    fecha,
    ligado > 0n ? 'Solo una parte tiene orden' : 'Sin orden',
  ];
  return conPrecios ? [...base, deCentavos(total), deCentavos(total - ligado)] : base;
}

/** «Compras sin orden»: lo facturado que no pasó por una orden, entero o en parte. */
export function reporteSinOrden(documentos: readonly DocumentoSinOrden[], conPrecios: boolean) {
  return {
    columnas: conPrecios ? [...COLUMNAS, ...DE_PRECIOS] : COLUMNAS,
    filas: documentos.filter((d) => d.total > d.ligado).map((d) => fila(d, conPrecios)),
  };
}
