import type { ReporteDelDineroSinDepositarDto } from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import { columnas, dinero, fecha, texto } from './columnas-de-efectivo.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';
import { TRAMOS } from './nombres-del-efectivo.js';

const COLUMNAS_DE_PENDIENTE = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numeroImpreso', 'Recibo'], ['clienteNombre', 'Cliente'], ['registradoPor', 'Cobró']),
  ...columnas('entero', ['dias', 'Días sin depositar']),
  ...texto(['tramo', 'Antigüedad']),
  ...dinero(['monto', 'Monto']),
];

/** «Efectivo sin depositar», con su total por antigüedad en «Notas». */
export function hojaDePendientes(reporte: ReporteDelDineroSinDepositarDto): HojaDeReporte {
  const { hoy, recibos, total, porTramo, ventasYOtros, sinSalirEn30Dias } = reporte;
  const estimada = Object.entries(reporte.ventasYOtrosPorTramo).map(([tramo, monto]) => `${TRAMOS[tramo]}: Q ${monto}`);
  const tramos = Object.entries(porTramo).map(([tramo, t]) => `${TRAMOS[tramo]}: ${t.cantidad} por Q ${t.total}`);
  const notas = [
    ...[`Al ${hoy}.`, `Total de recibos: ${total}`, ...tramos],
    `Ventas de contado y otros movimientos: ${ventasYOtros}`,
    `Antigüedad estimada de ese monto: ${estimada.join('; ')}; sin antigüedad: Q ${reporte.ventasYOtrosSinTramo}`,
    `Lo que no ha salido en los últimos 30 días: ${sinSalirEn30Dias}`,
  ];
  const filas = recibos.map((recibo) => ({ ...recibo, tramo: TRAMOS[recibo.tramo] }));
  return { columnas: COLUMNAS_DE_PENDIENTE, filas, notas };
}
