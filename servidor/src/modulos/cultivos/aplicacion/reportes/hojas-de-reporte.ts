import type { HojaSimple } from '../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  ReporteTabular,
  SeccionDeReporte,
} from '../dto/reporte.dto.js';

/** Excel recibe el dinero y las cantidades como número, y el resto como texto (nunca una fórmula, CWE-1236). */
function celdaDeExcel(celda: CeldaDeReporte | undefined, columna: ColumnaDeReporte): unknown {
  if (celda === null || celda === undefined) return '';
  if (columna.tipo === 'dinero') return aCentavos(String(celda)) / 100;
  if (columna.tipo === 'cantidad') return Number(celda);
  return celda;
}

const filaDeExcel = (fila: FilaDeReporte, columnas: ColumnaDeReporte[]): unknown[] =>
  columnas.map((columna) => celdaDeExcel(fila[columna.clave], columna));

function hojaDeLosDatos(reporte: ReporteTabular): HojaSimple {
  return {
    nombre: 'Datos',
    encabezados: ['Dato', 'Valor'],
    filas: [
      ['Reporte', reporte.titulo],
      ['Empresa', reporte.empresa.nombre],
      ['NIT', reporte.empresa.nit ?? ''],
      ['Desde', reporte.desde],
      ['Hasta', reporte.hasta],
      ...reporte.notas.map((nota) => ['Nota', nota]),
    ],
  };
}

/** Una sección aparte va en su hoja, con sus notas al pie y sin fila de totales. */
function hojaDeUnaSeccion({ titulo, columnas, filas, notas }: SeccionDeReporte): HojaSimple {
  return {
    nombre: titulo.slice(0, 31),
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [...filas.map((fila) => filaDeExcel(fila, columnas)), ...notas.map((nota) => [`Nota: ${nota}`])],
  };
}

/** Las hojas del Excel de un reporte: el cuerpo con sus totales, una hoja por sección y los datos de la empresa. */
export function hojasDeReporte(reporte: ReporteTabular): HojaSimple[] {
  const { columnas, filas, totales } = reporte;
  const cuerpo = filas.map((fila) => filaDeExcel(fila, columnas));
  const pie = totales ? [filaDeExcel({ ...totales, [columnas[0]!.clave]: 'Totales' }, columnas)] : [];
  return [
    { nombre: 'Reporte', encabezados: columnas.map((columna) => columna.titulo), filas: [...cuerpo, ...pie] },
    ...reporte.secciones.map(hojaDeUnaSeccion),
    hojaDeLosDatos(reporte),
  ];
}
