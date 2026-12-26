import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import type { HojaSimple } from '../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ReporteDePlanilla, SumasDelReporte } from '../dto/impresion.dto.js';
import { ddmmaaaaConBarras, nitConGuion } from './marcas-del-impreso.js';

/** Excel recibe el dinero como número con dos decimales; los centavos son enteros, así que no hay error de suma. */
const quetzales = (monto: string | undefined): number => aCentavos(monto ?? '0') / 100;

const ENCABEZADOS_FIJOS = ['Recibo', 'Código', 'Trabajador', 'Días pagados'];
const ENCABEZADOS_DE_TOTALES = ['Devengado', 'Descuentos', 'Neto', 'Aportes patronales', 'Provisiones'];

const totalesDe = (sumas: SumasDelReporte): number[] =>
  [sumas.devengado, sumas.descuentos, sumas.neto, sumas.aportes, sumas.provisiones].map(quetzales);

function hojaDeLaPlanilla(reporte: ReporteDePlanilla): HojaSimple {
  const { columnas, filas, totales } = reporte;
  const conceptos = (sumas: SumasDelReporte) => columnas.map((c) => quetzales(sumas.montos[c.conceptoId]));
  return {
    nombre: 'Planilla',
    encabezados: [...ENCABEZADOS_FIJOS, ...columnas.map((c) => c.nombre), ...ENCABEZADOS_DE_TOTALES],
    filas: [
      ...filas.map((fila) => [
        fila.numero,
        fila.codigoDelTrabajador,
        fila.nombreDelTrabajador,
        fila.diasPagados,
        ...conceptos(fila),
        ...totalesDe(fila),
      ]),
      ['', '', 'Totales', '', ...conceptos(totales), ...totalesDe(totales)],
    ],
  };
}

const filaDeLaEntrega = (entrega: ReporteDePlanilla['planilla']['entrega']): string[][] =>
  entrega ? [[entrega.varias ? 'Última entrega' : 'Pagada el', ddmmaaaaConBarras(entrega.fecha)]] : [];

function hojaDeLosDatos({ empresa, planilla }: ReporteDePlanilla): HojaSimple {
  return {
    nombre: 'Datos',
    encabezados: ['Dato', 'Valor'],
    filas: [
      ['Empresa', empresa.nombre],
      ['NIT', empresa.nit === null ? '' : nitConGuion(empresa.nit)],
      ['Planilla', numeroConAnio(planilla.numero, planilla.anio)],
      ['Grupo de pago', planilla.grupo],
      ['Desde', ddmmaaaaConBarras(planilla.desde)],
      ['Hasta', ddmmaaaaConBarras(planilla.hasta)],
      ['Pago previsto', ddmmaaaaConBarras(planilla.fechaDePago)],
      ...filaDeLaEntrega(planilla.entrega),
      ['Estado', planilla.estado],
    ],
  };
}

/** Las hojas del Excel del reporte. */
export const hojasDelReporte = (reporte: ReporteDePlanilla): HojaSimple[] => [
  hojaDeLaPlanilla(reporte),
  hojaDeLosDatos(reporte),
];
