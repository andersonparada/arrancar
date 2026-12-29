import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { HojaSimple } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  ReporteDeProduccion,
} from '../../../dominio/reportes/reporte.js';

const NUMERICAS = new Set(['cantidad', 'porcentaje']);

/** Excel recibe el dinero y las cantidades como número, y el resto como texto (nunca una fórmula, CWE-1236). */
function celdaDeExcel(celda: CeldaDeReporte | undefined, { tipo }: ColumnaDeReporte): unknown {
  if (celda === null || celda === undefined) return '';
  if (tipo === 'dinero') return aCentavos(String(celda)) / 100;
  return NUMERICAS.has(tipo) ? Number(celda) : celda;
}

interface Parte {
  columnas: ColumnaDeReporte[];
  filas: FilaDeReporte[];
  totales: FilaDeReporte | null;
}

function hoja(nombre: string, { columnas, filas, totales }: Parte): HojaSimple {
  const de = (fila: FilaDeReporte) => columnas.map((columna) => celdaDeExcel(fila[columna.clave], columna));
  return {
    nombre: nombre.slice(0, 31),
    encabezados: columnas.map((columna) => columna.titulo),
    filas: [...filas.map(de), ...(totales ? [['Totales', ...de(totales).slice(1)]] : [])],
  };
}

const datosDelReporte = ({ titulo, empresa, desde, hasta, notas }: ReporteDeProduccion): HojaSimple => ({
  nombre: 'Datos',
  encabezados: ['Dato', 'Valor'],
  filas: [
    ['Reporte', titulo],
    ['Empresa', empresa.nombre],
    ['NIT', empresa.nit ?? ''],
    ['Desde', desde],
    ['Hasta', hasta],
    ...notas.map((nota) => ['Nota', nota]),
  ],
});

/** El cuerpo con sus totales, una hoja por sección y los datos de la empresa. */
export const hojasDeReporte = (reporte: ReporteDeProduccion): HojaSimple[] => [
  hoja('Reporte', reporte),
  ...reporte.secciones.map((seccion) => hoja(seccion.titulo, seccion)),
  datosDelReporte(reporte),
];
