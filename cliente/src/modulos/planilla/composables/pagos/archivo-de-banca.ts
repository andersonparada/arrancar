import type { ArchivoDeBanca } from '../../servicios/pagos.tipos';

/** Una celda de CSV: entre comillas si lleva coma, comillas o saltos de línea. */
const celda = (valor: string): string => (/[",\n\r]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor);

/** La lista para la banca en línea como CSV (fase 1: sin el formato propio de cada banco). */
export function archivoDeBancaCsv(archivo: ArchivoDeBanca): string {
  const filas = archivo.renglones.map((r) =>
    [r.nombre, r.banco, r.tipoDeCuenta ?? '', r.numeroDeCuenta, r.monto].map(celda).join(','),
  );
  const encabezado = ['Nombre', 'Banco', 'Tipo de cuenta', 'Número de cuenta', 'Monto'].join(',');
  return [encabezado, ...filas, `Registros,${archivo.registros}`, `Total,${archivo.total}`].join('\r\n');
}

/** El nombre del archivo que se descarga. */
export const nombreDelArchivoDeBanca = (archivo: ArchivoDeBanca): string =>
  `pago-de-planilla-${archivo.numeroDelPago}.csv`;
