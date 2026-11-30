import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../../core/impresion/pdf/monto-del-pdf.js';
import type { ColumnaImpresa, FilaImpresa } from '../../../dominio/impresion/documento-impreso.js';

/** Un monto en texto de la API (`"1234.5"`) como se lee en un libro: `1,234.50`. */
export const monto = (texto: string): string => montoParaElPdf(aCentavos(texto));

/** Igual que `monto`, pero un cero queda en blanco (columnas de Debe y Haber). */
export const montoOVacio = (texto: string): string => (aCentavos(texto) === 0 ? '' : monto(texto));

/** `2026-03-05` → `05/03/2026`. */
export const fechaCorta = (fecha: string): string => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;

export const columna = (titulo: string, peso: number, alinear: ColumnaImpresa['alinear'] = 'left'): ColumnaImpresa => ({
  titulo,
  peso,
  alinear,
});

export const fila = (celdas: string[], estilo: FilaImpresa['estilo'] = 'normal'): FilaImpresa => ({ celdas, estilo });

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** El nombre del mes de contabilidad (1 a 13; el 13 es el cierre del ejercicio). */
export const nombreDelMes = (mes: number): string =>
  mes === 13 ? 'cierre del ejercicio' : (MESES[mes - 1] ?? String(mes));

/** «enero a marzo de 2026» o «junio de 2026». */
export function descripcionDelRango(datos: { ejercicio: number; desdeMes: number; hastaMes: number }): string {
  const { ejercicio, desdeMes, hastaMes } = datos;
  const meses =
    desdeMes === hastaMes ? nombreDelMes(desdeMes) : `${nombreDelMes(desdeMes)} a ${nombreDelMes(hastaMes)}`;
  return `${meses} de ${ejercicio}`;
}
