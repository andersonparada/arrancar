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
  entero('dias', 'Antigüedad (días)'),
  dinero('total', 'Total'),
];

/** «Ventas de control»: su motivo, su antigüedad y en qué quedó cada una (§15.1). No se puede apagar. */
export function armarVentasDeControl(
  ventas: readonly VentaLeida[],
  { hoy, estado }: { hoy: string; estado?: EstadoDeControl | undefined },
): CuerpoDeReporte {
  const filas = ventas.filter((v) => !estado || estadoDeControl(v) === estado);
  const pendientes = filas.filter((v) => estadoDeControl(v) === 'pendiente');
  return {
    totales: [
      totalEntero('ventas', 'Ventas de control', filas.length),
      totalDinero(
        'total',
        'Total',
        suma(filas, (v) => v.totalCentavos),
      ),
      totalEntero('pendientes', 'Pendientes', pendientes.length),
      totalDinero(
        'totalPendiente',
        'Total pendiente',
        suma(pendientes, (v) => v.totalCentavos),
      ),
    ],
    secciones: [
      {
        clave: 'ventas',
        titulo: 'Ventas de control',
        columnas: COLUMNAS,
        filas: filas.map((v) => ({
          fecha: v.fecha,
          numero: v.numero,
          caja: v.caja,
          cliente: v.cliente,
          motivo: v.motivoDeControl,
          estado: NOMBRES[estadoDeControl(v)],
          dias: diasEntre(v.fecha, hoy),
          total: deCentavos(v.totalCentavos),
        })),
      },
    ],
  };
}
