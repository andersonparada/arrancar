import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { VentaLeida } from './filas-leidas.js';
import {
  dinero,
  diasEntre,
  entero,
  fecha,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
} from './reporte.js';

export const ESTADOS_DE_CONTROL = ['pendiente', 'regularizada', 'fel_externa', 'anulada'] as const;
export type EstadoDeControl = (typeof ESTADOS_DE_CONTROL)[number];

const NOMBRES: Record<EstadoDeControl, string> = {
  pendiente: 'Pendiente',
  regularizada: 'Regularizada',
  fel_externa: 'Con FEL externa',
  anulada: 'Anulada',
};

export function estadoDeControl(venta: VentaLeida): EstadoDeControl {
  if (venta.fechaDeAnulacion !== null) return 'anulada';
  if (venta.regularizada) return 'regularizada';
  return venta.motivoDeControl === 'fel_externa' ? 'fel_externa' : 'pendiente';
}

const COLUMNAS = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('caja', 'Caja'),
  texto('cliente', 'Cliente'),
  texto('motivo', 'Motivo'),
  texto('estado', 'Estado'),
  texto('factura', 'Factura'),
  entero('dias', 'Antigüedad (días)'),
  dinero('total', 'Total'),
  dinero('devuelto', 'Devuelto'),
  dinero('neto', 'Total menos devuelto'),
];

const fila = (v: VentaLeida, hoy: string) => ({
  fecha: v.fecha,
  numero: v.numero,
  caja: v.caja,
  cliente: v.cliente,
  motivo: v.motivoDeControl,
  estado: NOMBRES[estadoDeControl(v)],
  factura: v.factura ?? null,
  dias: diasEntre(v.fecha, hoy),
  total: deCentavos(v.totalCentavos),
  devuelto: deCentavos(v.devueltoCentavos ?? 0),
  neto: deCentavos(netoDe(v)),
});

const netoDe = (v: VentaLeida) => v.totalCentavos - (v.devueltoCentavos ?? 0);
/** Lo vendido menos lo que se devolvió. */
const totalDe = (ventas: readonly VentaLeida[]) => suma(ventas, netoDe);

/** Las anuladas se listan pero no suman. */
function totalesDe(ventas: readonly VentaLeida[]) {
  const vigentes = ventas.filter((v) => estadoDeControl(v) !== 'anulada');
  const pendientes = vigentes.filter((v) => estadoDeControl(v) === 'pendiente');
  return [
    totalEntero('ventas', 'Ventas de control vigentes', vigentes.length),
    totalDinero('total', 'Total', totalDe(vigentes)),
    totalEntero('pendientes', 'Pendientes', pendientes.length),
    totalDinero('totalPendiente', 'Total pendiente', totalDe(pendientes)),
  ];
}

/** «Ventas de control»: su motivo, su antigüedad y en qué quedó cada una (§15.1). No se puede apagar. */
export function armarVentasDeControl(
  ventas: readonly VentaLeida[],
  { hoy, estado }: { hoy: string; estado?: EstadoDeControl | undefined },
): CuerpoDeReporte {
  const filas = ventas.filter((v) => !estado || estadoDeControl(v) === estado);
  const fuera = ventas.filter((v) => !filas.includes(v) && estadoDeControl(v) !== 'anulada');
  return {
    totales: totalesDe(filas),
    notas: estado ? [`Fuera del filtro de estado: Q ${deCentavos(totalDe(fuera))} en ventas vigentes.`] : [],
    secciones: [
      { clave: 'ventas', titulo: 'Ventas de control', columnas: COLUMNAS, filas: filas.map((v) => fila(v, hoy)) },
    ],
  };
}
