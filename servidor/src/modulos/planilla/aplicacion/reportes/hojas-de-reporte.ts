import type { HojaSimple } from '../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  ReporteTabular,
  SeccionDeReporte,
} from '../dto/reporte.dto.js';

/** Excel recibe el dinero como número con dos decimales; los centavos son enteros, así que no hay error de suma. */
function celdaDeExcel(celda: CeldaDeReporte | undefined, columna: ColumnaDeReporte): unknown {
  if (celda === null || celda === undefined) return '';
  return columna.tipo === 'dinero' ? aCentavos(String(celda)) / 100 : celda;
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
  const pie = notas.map((nota) => [`Nota: ${nota}`]);
  return {
    nombre: titulo.slice(0, 31),
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [...filas.map((fila) => filaDeExcel(fila, columnas)), ...pie],
  };
}

/** Las hojas del Excel de un reporte: el cuerpo con su fila de totales, una hoja por sección aparte y los datos de la empresa y del período. */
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
