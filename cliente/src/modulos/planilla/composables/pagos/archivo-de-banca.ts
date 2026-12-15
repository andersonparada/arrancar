import type { ArchivoDeBanca } from '../../servicios/pagos.tipos';

/** Un texto que Excel leería como fórmula (`=`, `+`, `-`, `@`, tabulador o retorno) se antecede con `'` (CSV injection). */
const sinFormula = (valor: string): string => (/^[=+\-@\t\r]/.test(valor) ? `'${valor}` : valor);

/** Una celda de CSV: sin fórmulas, y entre comillas si lleva coma, comillas o saltos de línea. */
const celda = (valor: string): string => {
  const limpio = sinFormula(valor);
  return /[",\n\r]/.test(limpio) ? `"${limpio.replace(/"/g, '""')}"` : limpio;
};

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
