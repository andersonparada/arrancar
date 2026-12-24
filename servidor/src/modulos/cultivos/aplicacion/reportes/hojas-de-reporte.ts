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
      ...(reporte.ciclo ? [['Ciclo', reporte.ciclo.nombre]] : []),
      ['Desde', reporte.desde],
      ['Hasta', reporte.hasta],
      ...reporte.notas.map((nota) => ['Nota', nota]),
    ],
  };
}

/** La fila de totales, con su rótulo en la primera columna; ninguna si no hay totales. */
const pieDe = (totales: FilaDeReporte | null, columnas: ColumnaDeReporte[], rotulo = 'Totales'): unknown[][] =>
  totales ? [[rotulo, ...filaDeExcel(totales, columnas).slice(1)]] : [];

/** Las filas de una sección con cada subtotal después de la última fila de su grupo. */
function filasConSubtotales({ filas, subtotales }: SeccionDeReporte): FilaDeReporte[] {
  if (!subtotales) return filas;
  const { por } = subtotales;
  return filas.flatMap((fila, i) => {
    const cierraGrupo = filas[i + 1]?.[por] !== fila[por];
    return cierraGrupo ? [fila, ...subtotales.filas.filter((subtotal) => subtotal[por] === fila[por])] : [fila];
  });
}

/** Una sección aparte va en su hoja, con sus subtotales, su fila de totales y sus notas al pie. */
function hojaDeUnaSeccion(seccion: SeccionDeReporte): HojaSimple {
  const { titulo, columnas, notas, totales, rotuloDeTotales } = seccion;
  return {
    nombre: titulo.slice(0, 31),
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [
      ...filasConSubtotales(seccion).map((fila) => filaDeExcel(fila, columnas)),
      ...pieDe(totales, columnas, rotuloDeTotales),
      ...notas.map((nota) => [`Nota: ${nota}`]),
    ],
  };
}

/** Las hojas del Excel de un reporte: el cuerpo con sus totales, una hoja por sección y los datos de la empresa. */
export function hojasDeReporte(reporte: ReporteTabular): HojaSimple[] {
  const { columnas, filas, totales } = reporte;
  const cuerpo = filas.map((fila) => filaDeExcel(fila, columnas));
  const pie = pieDe(totales, columnas);
  return [
    { nombre: 'Reporte', encabezados: columnas.map((columna) => columna.titulo), filas: [...cuerpo, ...pie] },
    ...reporte.secciones.map(hojaDeUnaSeccion),
    hojaDeLosDatos(reporte),
  ];
}
