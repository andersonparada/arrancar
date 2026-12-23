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

/** La fila de totales, rotulada en la primera columna; sin totales, ninguna. */
const filasDeTotales = (totales: FilaDeReporte | null | undefined, columnas: ColumnaDeReporte[]): unknown[][] =>
  totales ? [filaDeExcel({ ...totales, [columnas[0]!.clave]: 'Totales' }, columnas)] : [];

/** Una sección aparte va en su hoja, con su subtotal si lo tiene y sus notas al pie. */
function hojaDeUnaSeccion({ titulo, columnas, filas, notas, totales }: SeccionDeReporte): HojaSimple {
  const pie = notas.map((nota) => [`Nota: ${nota}`]);
  const cuerpo = filas.map((fila) => filaDeExcel(fila, columnas));
  return {
    nombre: titulo.slice(0, 31),
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [...cuerpo, ...filasDeTotales(totales, columnas), ...pie],
  };
}

/**
 * Las hojas del Excel de un reporte: el cuerpo con su fila de totales, una hoja por sección aparte y los datos de la
 * empresa y del período. Un reporte que es solo secciones (sin columnas propias) no lleva hoja de cuerpo.
 */
export function hojasDeReporte(reporte: ReporteTabular): HojaSimple[] {
  const { columnas, filas, totales } = reporte;
  const cuerpo = filas.map((fila) => filaDeExcel(fila, columnas));
  const principal = {
    nombre: 'Reporte',
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [...cuerpo, ...filasDeTotales(totales, columnas)],
  };
  return [...(columnas.length ? [principal] : []), ...reporte.secciones.map(hojaDeUnaSeccion), hojaDeLosDatos(reporte)];
}
