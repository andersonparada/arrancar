import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { listables, notasDeControl } from './detalle-de-control.js';
import type { DevolucionLeida, VentaLeida } from './filas-leidas.js';
import {
  agrupar,
  dinero,
  entero,
  fecha,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';
import type { Rango } from '../reportes-de-cartera/rango.js';

export interface VentasDelPeriodo {
  rango: Rango;
  /** Las entregadas en el período y las anuladas dentro de él. */
  ventas: VentaLeida[];
  /** Lo devuelto en el período (resta en su fecha) y las devoluciones anuladas en él. */
  devoluciones?: DevolucionLeida[];
  devolucionesSinFiltrar?: DevolucionLeida[] | undefined;
  /** Las mismas sin filtrar por caja, forma ni vendedor, si se filtró: para decir cuánto quedó fuera. */
  sinFiltrar?: VentaLeida[] | undefined;
  clase: 'todas' | 'formal' | 'control';
  /** Sin el permiso, el detalle no lista las ventas de control (los totales sí las suman). */
  verControl: boolean;
}

/**
 * Lo que se vendió cuenta en el período de su entrega, aunque se anule después; la anulación resta en su fecha
 * (CXC-4, punto 10). Anular una venta que nunca se entregó no resta nada.
 */
const cuenta = ({ fechaDeEntrega }: VentaLeida, { desde, hasta }: Rango) =>
  fechaDeEntrega !== null && fechaDeEntrega >= desde && fechaDeEntrega <= hasta;

const resta = ({ fechaDeEntrega, fechaDeAnulacion }: VentaLeida, { desde, hasta }: Rango) =>
  fechaDeEntrega !== null && fechaDeAnulacion !== null && fechaDeAnulacion >= desde && fechaDeAnulacion <= hasta;

interface Movimiento {
  venta: VentaLeida;
  /** +1 lo que cuenta, -1 lo anulado o devuelto. */
  signo: 1 | -1;
  /** El día en que suma (la entrega) o resta (la anulación o la devolución). */
  dia: string;
  motivo: 'venta' | 'anulacion' | 'devolucion';
}

const deLasVentas = (ventas: readonly VentaLeida[], rango: Rango): Movimiento[] => [
  ...ventas
    .filter((v) => cuenta(v, rango))
    .map((venta) => ({ venta, signo: 1 as const, dia: venta.fechaDeEntrega!, motivo: 'venta' as const })),
  ...ventas
    .filter((v) => resta(v, rango))
    .map((venta) => ({ venta, signo: -1 as const, dia: venta.fechaDeAnulacion!, motivo: 'anulacion' as const })),
];

/** Lo devuelto resta en su fecha; anular la devolución lo vuelve a sumar en la suya. */
function deLasDevoluciones(devoluciones: readonly DevolucionLeida[], { desde, hasta }: Rango): Movimiento[] {
  const enElRango = (dia: string | null): dia is string => dia !== null && dia >= desde && dia <= hasta;
  return devoluciones.flatMap(({ fecha, fechaDeAnulacion, totalCentavos, venta }) => {
    const base = { venta: { ...venta, totalCentavos }, motivo: 'devolucion' as const };
    return [
      ...(enElRango(fecha) ? [{ ...base, signo: -1 as const, dia: fecha }] : []),
      ...(enElRango(fechaDeAnulacion) ? [{ ...base, signo: 1 as const, dia: fechaDeAnulacion }] : []),
    ];
  });
}

const movimientos = (ventas: readonly VentaLeida[], devoluciones: readonly DevolucionLeida[], rango: Rango) => [
  ...deLasVentas(ventas, rango),
  ...deLasDevoluciones(devoluciones, rango),
];

const neto = (filas: readonly Movimiento[]) => suma(filas, ({ venta, signo }) => signo * venta.totalCentavos);

function resumen(
  { clave, titulo, encabezado }: { clave: string; titulo: string; encabezado: string },
  filas: readonly Movimiento[],
  por: (venta: VentaLeida, dia: string) => string,
): SeccionDeReporte {
  const grupos = agrupar(filas, ({ venta, dia }) => por(venta, dia)).sort(([a], [b]) => a.localeCompare(b));
  return {
    clave,
    titulo,
    columnas: [texto('grupo', encabezado), entero('ventas', 'Ventas'), dinero('total', 'Total neto')],
    filas: grupos.map(([grupo, del]) => ({
      grupo,
      ventas: del.filter(({ motivo }) => motivo === 'venta').length,
      total: deCentavos(neto(del)),
    })),
  };
}

const resumenes = (filas: readonly Movimiento[]): SeccionDeReporte[] => [
  resumen({ clave: 'por-dia', titulo: 'Por día', encabezado: 'Fecha' }, filas, (_, dia) => dia),
  resumen({ clave: 'por-forma', titulo: 'Por forma de venta', encabezado: 'Forma' }, filas, (v) => v.forma),
  resumen({ clave: 'por-clase', titulo: 'Por clase', encabezado: 'Clase' }, filas, (v) => v.clase),
  resumen({ clave: 'por-caja', titulo: 'Por caja', encabezado: 'Caja' }, filas, (v) => v.caja),
  resumen({ clave: 'por-vendedor', titulo: 'Por vendedor', encabezado: 'Vendedor' }, filas, (v) => v.vendedor ?? ''),
];

const COLUMNAS_DEL_DETALLE = [
  fecha('entrega', 'Entregada'),
  texto('numero', 'Número'),
  texto('clase', 'Clase'),
  texto('forma', 'Forma'),
  texto('caja', 'Caja'),
  texto('vendedor', 'Vendedor'),
  texto('cliente', 'Cliente'),
  fecha('anulada', 'Anulada'),
  dinero('total', 'Total'),
  dinero('devuelto', 'Devuelto'),
  dinero('neto', 'Total menos devuelto'),
];

function detalle(ventas: readonly VentaLeida[]): SeccionDeReporte {
  return {
    clave: 'detalle',
    titulo: 'Detalle',
    columnas: COLUMNAS_DEL_DETALLE,
    filas: ventas.map((v) => ({
      entrega: v.fechaDeEntrega,
      numero: v.numero,
      clase: v.clase,
      forma: v.forma,
      caja: v.caja,
      vendedor: v.vendedor,
      cliente: v.cliente,
      anulada: v.fechaDeAnulacion,
      total: deCentavos(v.totalCentavos),
      devuelto: deCentavos(v.devueltoCentavos ?? 0),
      neto: deCentavos(v.totalCentavos - (v.devueltoCentavos ?? 0)),
    })),
  };
}

function totalesDe(filas: readonly Movimiento[]) {
  const de = (motivo: Movimiento['motivo']) => filas.filter((m) => m.motivo === motivo);
  return [
    totalEntero('ventas', 'Ventas entregadas', de('venta').length),
    totalDinero('vendido', 'Vendido', neto(de('venta'))),
    totalDinero('anulado', 'Anulado en el período', -neto(de('anulacion'))),
    totalDinero('devuelto', 'Devuelto en el período', -neto(de('devolucion'))),
    totalDinero('neto', 'Neto', neto(filas)),
  ];
}

function notaDeLoFiltrado(datos: VentasDelPeriodo, filtradas: readonly Movimiento[]): string[] {
  const { sinFiltrar, devolucionesSinFiltrar = [], rango } = datos;
  if (!sinFiltrar) return [];
  const fuera = neto(movimientos(sinFiltrar, devolucionesSinFiltrar, rango)) - neto(filtradas);
  return [`Fuera del filtro de caja, forma o vendedor: Q ${deCentavos(fuera)} netos.`];
}

/** «Ventas del período»: por día, forma, clase, caja y vendedor, con lo anulado restado en su fecha (§15.1). */
export function armarVentasDelPeriodo(datos: VentasDelPeriodo): CuerpoDeReporte {
  const { rango, ventas, devoluciones = [], clase, verControl } = datos;
  const todas = movimientos(ventas, devoluciones, rango);
  const filas = todas.filter(({ venta }) => clase === 'todas' || venta.clase === clase);
  const deLaOtraClase = todas.filter((m) => !filas.includes(m));
  const delDetalle = filas.filter(({ motivo }) => motivo !== 'devolucion').map(({ venta }) => venta);
  const enDetalle = listables([...new Set(delDetalle)], verControl);
  const notas = [
    ...(clase === 'todas' ? [] : [`Fuera del filtro de clase: Q ${deCentavos(neto(deLaOtraClase))} netos.`]),
    ...notaDeLoFiltrado(datos, todas),
    ...notasDeControl(verControl),
  ];
  return { totales: totalesDe(filas), secciones: [...resumenes(filas), detalle(enDetalle)], notas };
}
