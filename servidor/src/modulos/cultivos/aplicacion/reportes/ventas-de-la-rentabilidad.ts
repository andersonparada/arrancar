import type { VistaDeReporte } from '../dto/reporte.dto.js';

/** Las columnas que solo dicen algo cuando la empresa registra sus ventas en Arrancar. */
const COLUMNAS_DE_VENTA = ['ingresos', 'costoVendido', 'ajusteVendido', 'deterioroVendido', 'margen'];

/** Por qué el deterioro puede no coincidir con la partida. */
export const NOTA_DEL_CUADRE_DEL_DETERIORO =
  'Las devoluciones y las ventas de otro lote pueden hacer que estos montos no coincidan con la partida del cierre.';

export const NOTAS_DE_LAS_VENTAS = [
  'Ingresos: las ventas vigentes del período de lo que salió de los lotes del ciclo, en quetzales y sin IVA, con la regla de Ventas y cobros (régimen copiado en la venta: con el general se quita el IVA de las líneas gravadas; con el pequeño contribuyente y los demás regímenes cuenta el total; se convierte con el tipo de cambio de la venta). Restan las devoluciones de venta, con su costo, en la fecha de la devolución. Las notas de crédito sin devolución todavía no se restan. La retención de IVA del comprador no rebaja el ingreso.',
  'Margen realizado: ingresos menos el costo de lo vendido (al costo de su salida) menos el ajuste del cierre sobre lo vendido (en la fecha del ajuste) y menos el deterioro de lo vendido.',
  'Mientras el ciclo está abierto, el costo de lo vendido es provisional. Al cerrarlo, la diferencia con el costo real que toca a lo ya vendido sale en "Ajuste del cierre sobre lo vendido", en la fecha del ajuste. Lo que toca a consumos, retiros y otras salidas no entra en este margen.',
  'El ajuste del cierre se reparte salida por salida, con el mismo cálculo de Inventarios.',
  'El margen resta el deterioro de lo ya vendido. El de lo que sigue en bodega o salió por otra causa va aparte.',
  NOTA_DEL_CUADRE_DEL_DETERIORO,
];

const SIN_VENTAS =
  'Aquí no salen ingresos ni margen porque la empresa no lleva sus ventas en Arrancar. La existencia es una estimación al precio de referencia: lo que ya vendió sigue contado mientras no salga de la bodega.';

const SIN_VENTAS_A_LA_VISTA =
  'Aquí no salen ingresos ni margen porque no hay ventas registradas en las bodegas que usted ve.';

const SOLO_LAS_DE_ANTES = 'Solo incluye las ventas registradas mientras Ventas y cobros estuvo activo.';

/** Con el módulo apagado nadie tiene el alcance total de cajas, tampoco el propietario. */
const SOLO_LAS_DE_SUS_CAJAS =
  'Solo incluye las ventas de las cajas que usted ve. Para verlas todas, active Ventas y cobros.';

/** Cómo salen las ventas en la rentabilidad: con sus columnas y sus notas, o sin ellas. */
export interface VentasDelReporte {
  seMuestran: boolean;
  notas: string[];
}

/**
 * Con Ventas y cobros apagado y sin ventas registradas, los ingresos y el margen en 0.00 se leerían como si la siembra
 * no hubiera dado nada: no salen. Lo registrado cuando estaba activo se sigue viendo. No cambia ningún cálculo.
 * `hayVentas` sale de las salidas de inventario de los lotes: las cifras no sirven, porque dependen de las cajas.
 */
export function ventasDelReporte(vista: VistaDeReporte, hayVentas: boolean): VentasDelReporte {
  if (vista.ventas !== 'modulo_apagado') return { seMuestran: true, notas: NOTAS_DE_LAS_VENTAS };
  if (!hayVentas) return { seMuestran: false, notas: [vista.veTodasLasBodegas ? SIN_VENTAS : SIN_VENTAS_A_LA_VISTA] };
  const deCajas = vista.veTodasLasCajas ? [] : [SOLO_LAS_DE_SUS_CAJAS];
  return { seMuestran: true, notas: [SOLO_LAS_DE_ANTES, ...deCajas, ...NOTAS_DE_LAS_VENTAS] };
}

/** Las columnas del reporte que corresponden: sin ventas, quedan fuera las de ingreso y margen. */
export const columnasSegunVentas = <Columna extends { clave: string }>(
  columnas: readonly Columna[],
  { seMuestran }: VentasDelReporte,
): Columna[] => columnas.filter(({ clave }) => seMuestran || !COLUMNAS_DE_VENTA.includes(clave));
