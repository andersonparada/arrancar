import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { FilaDeReporte, VistaDeReporte } from '../dto/reporte.dto.js';

/** Las columnas que solo dicen algo cuando la empresa registra sus ventas en Arrancar. */
const COLUMNAS_DE_VENTA = ['ingresos', 'costoVendido', 'ajusteVendido', 'margen'];

export const NOTAS_DE_LAS_VENTAS = [
  'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, en quetzales y sin IVA, con la regla de Ventas y cobros (régimen copiado en la venta: con el general se quita el IVA de las líneas gravadas; con el pequeño contribuyente y los demás regímenes cuenta el total; se convierte con el tipo de cambio de la venta). Restan las devoluciones de venta, con su costo, en la fecha de la devolución. Las notas de crédito sin devolución todavía no se restan. La retención de IVA del comprador no rebaja el ingreso.',
  'Margen realizado: ingresos menos el costo de lo vendido (al costo de su salida) y menos el ajuste del cierre sobre lo vendido, en la fecha del ajuste.',
  'Mientras el ciclo está abierto, el costo de lo vendido es provisional. Al cerrarlo, la diferencia con el costo real que toca a lo ya vendido sale en "Ajuste del cierre sobre lo vendido", en la fecha del ajuste. Lo que toca a consumos, retiros y otras salidas no entra en este margen.',
  'El ajuste del cierre se reparte por cantidad entre lo vendido y las demás salidas.',
  'El margen no incluye el deterioro; si la cosecha ya se vendió, parte de él corresponde a lo vendido.',
];

const SIN_VENTAS =
  'Aquí no salen ingresos ni margen porque la empresa no lleva sus ventas en Arrancar. La existencia es una estimación al precio de referencia: lo que ya vendió sigue contado mientras no salga de la bodega.';

const SOLO_LAS_DE_ANTES = 'Solo incluye las ventas registradas mientras Ventas y cobros estuvo activo.';

const conVentas = (fila: FilaDeReporte) =>
  ['ingresos', 'costoVendido', 'ajusteVendido'].some((clave) => aCentavos(String(fila[clave] ?? '0')) !== 0);

/** Cómo salen las ventas en la rentabilidad: con sus columnas y sus notas, o sin ellas. */
export interface VentasDelReporte {
  seMuestran: boolean;
  notas: string[];
}

/**
 * Con Ventas y cobros apagado y sin ventas registradas, los ingresos y el margen en 0.00 se leerían como si la siembra
 * no hubiera dado nada: no salen. Lo registrado cuando estaba activo se sigue viendo. No cambia ningún cálculo.
 */
export function ventasDelReporte(vista: VistaDeReporte, filas: readonly FilaDeReporte[]): VentasDelReporte {
  if (vista.ventas !== 'modulo_apagado') return { seMuestran: true, notas: NOTAS_DE_LAS_VENTAS };
  if (!filas.some(conVentas)) return { seMuestran: false, notas: [SIN_VENTAS] };
  return { seMuestran: true, notas: [SOLO_LAS_DE_ANTES, ...NOTAS_DE_LAS_VENTAS] };
}

/** Las columnas del reporte que corresponden: sin ventas, quedan fuera las de ingreso y margen. */
export const columnasSegunVentas = <Columna extends { clave: string }>(
  columnas: readonly Columna[],
  { seMuestran }: VentasDelReporte,
): Columna[] => columnas.filter(({ clave }) => seMuestran || !COLUMNAS_DE_VENTA.includes(clave));
