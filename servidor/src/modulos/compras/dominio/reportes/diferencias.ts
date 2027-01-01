import type { CeldaDeReporte, ColumnaDeReporte } from './reporte.js';

export interface DiferenciaAceptada<Clase extends string = string> {
  fecha: string;
  orden: string;
  proveedor: string;
  documento: string;
  clase: Clase;
  motivo: string;
  aceptadaPor: string | null;
  /** La aceptó quien creó, corrigió o envió la orden. */
  propia: boolean;
  moneda: string;
  monto: string;
}

const CLASES: Record<string, string> = {
  precio: 'Precio más alto',
  cantidad: 'Cobran de más',
  sin_recibir: 'Cobran lo que no llegó',
};

const COLUMNAS: ColumnaDeReporte[] = [
  { titulo: 'Proveedor', tipo: 'texto' },
  { titulo: 'Orden', tipo: 'texto' },
  { titulo: 'Documento', tipo: 'texto' },
  { titulo: 'Aceptada el', tipo: 'fecha' },
  { titulo: 'Qué diferencia', tipo: 'texto' },
  { titulo: 'Motivo', tipo: 'texto' },
  { titulo: 'La aceptó', tipo: 'texto' },
  { titulo: 'De su propia orden', tipo: 'texto' },
];

const DE_PRECIOS: ColumnaDeReporte[] = [
  { titulo: 'Moneda', tipo: 'texto' },
  { titulo: 'Monto', tipo: 'monto' },
];

function fila(d: DiferenciaAceptada, conPrecios: boolean): CeldaDeReporte[] {
  const base = [
    ...[d.proveedor, d.orden, d.documento, d.fecha, CLASES[d.clase] ?? d.clase],
    ...[d.motivo, d.aceptadaPor, d.propia ? 'Sí' : 'No'],
  ];
  return conPrecios ? [...base, d.moneda, d.monto] : base;
}

export function reporteDeDiferencias(diferencias: readonly DiferenciaAceptada[], conPrecios: boolean) {
  return {
    columnas: conPrecios ? [...COLUMNAS, ...DE_PRECIOS] : COLUMNAS,
    filas: diferencias.map((d) => fila(d, conPrecios)),
  };
}
