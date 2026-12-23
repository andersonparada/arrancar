import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ReporteDeVentasDto, SeccionDeReporte } from '../dominio/reportes-de-ventas/reporte.js';
import { excelDeReporte, type HojaDeReporte } from './excel-de-reporte-de-cartera.js';

/** Excel no admite nombres de hoja de más de 31 caracteres ni con `/`. */
const nombreDeHoja = (titulo: string) => titulo.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);

const columnasDe = ({ columnas }: SeccionDeReporte) => columnas.map((columna) => ({ ...columna, requerido: false }));

function notasDe({ desde, hasta, filtros, notas, totales }: ReporteDeVentasDto): string[] {
  return [
    desde ? `Del ${desde} al ${hasta}.` : `Al ${hasta}.`,
    ...(filtros ? [`${filtros}.`] : []),
    ...totales.map(({ etiqueta, valor }) => `${etiqueta}: ${valor}`),
    ...notas,
  ];
}

/** La primera sección va en la hoja principal y las demás en hojas aparte; los totales y filtros, en «Notas». */
function hojaDe(reporte: ReporteDeVentasDto): HojaDeReporte {
  const [principal, ...resto] = reporte.secciones;
  return {
    columnas: columnasDe(principal!),
    filas: principal!.filas,
    notas: notasDe(reporte),
    hojasAdicionales: resto.map((seccion) => ({
      nombre: nombreDeHoja(seccion.titulo),
      columnas: columnasDe(seccion),
      filas: seccion.filas,
    })),
  };
}

export const excelDeReporteDeVentas = <Filtro>(
  titulo: string,
  consultar: (operador: Operador, filtro: Filtro) => Promise<ReporteDeVentasDto>,
) =>
  excelDeReporte<Filtro>(nombreDeHoja(titulo), async (operador, filtro) => hojaDe(await consultar(operador, filtro)));
