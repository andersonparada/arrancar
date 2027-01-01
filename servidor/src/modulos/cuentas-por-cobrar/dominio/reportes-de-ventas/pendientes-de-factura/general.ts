/** Régimen general: el IVA de cada venta que seguía sin factura y cuánto de él falta en el Libro del mes. */
import { suma } from '../reporte.js';
import {
  devolucionesAl,
  devueltoAl,
  estadoAlCorte,
  ivaDeLaVenta,
  ivaRebajado,
  rebajaElIva,
  seguiaSinFactura,
  type Corte,
  type EstadoAlCorte,
} from './al-corte.js';
import type { VentaSinFacturaLeida } from './tipos.js';

export interface VentaConIvaPendiente extends EstadoAlCorte {
  venta: VentaSinFacturaLeida;
  devueltoCentavos: number;
  ivaCentavos: number;
  rebajadoCentavos: number;
  pendienteCentavos: number;
}

/** La formal solo tiene IVA pendiente cuando se ajustó a fin de mes. */
const llevaIvaPendiente = ({ regimenIva, clase, ajustada }: VentaSinFacturaLeida): boolean =>
  regimenIva === 'general' && (clase === 'control' || ajustada !== null);

function conSuIva(venta: VentaSinFacturaLeida, corte: Corte): VentaConIvaPendiente {
  const ivaCentavos = ivaDeLaVenta(venta);
  const rebajadoCentavos = ivaRebajado(venta, devolucionesAl(venta, corte));
  return {
    venta,
    ...estadoAlCorte(venta, corte),
    devueltoCentavos: devueltoAl(venta, corte),
    ...{ ivaCentavos, rebajadoCentavos, pendienteCentavos: ivaCentavos - rebajadoCentavos },
  };
}

/** Las que aún no están en Contabilidad porque todavía no se registran solas: van aparte y no suman. */
export function ventasConIvaPendiente(ventas: readonly VentaSinFacturaLeida[], corte: Corte) {
  const pendientes = ventas
    .filter((venta) => llevaIvaPendiente(venta) && seguiaSinFactura(venta, corte))
    .map((venta) => conSuIva(venta, corte))
    .filter(({ pendienteCentavos }) => pendienteCentavos !== 0);
  const { sinRegla, movimientos } = corte.libro;
  const aparte = pendientes.filter(({ venta }) => sinRegla.has(venta.id) && !movimientos.has(venta.id));
  return { suman: pendientes.filter((p) => !aparte.includes(p)), sinPartida: aparte };
}

const delMes = (fecha: string, mes: string): boolean => fecha.slice(0, 7) === mes.slice(0, 7);

/**
 * Lo que falta en el Libro del mes de la entrega, con lo registrado hoy: sin certificar, sin factura vigente y restando solo lo
 * devuelto o anulado ese mismo mes. Lo de meses posteriores va aparte: lo decide el contador.
 */
export function enElLibro({ venta, ivaCentavos }: VentaConIvaPendiente): { falta: number; despues: number } {
  const { entregada, anulada, certificada, facturas, devoluciones } = venta;
  const nada = { falta: 0, despues: 0 };
  if (certificada || facturas.some((factura) => factura.anulada === null)) return nada;
  if (anulada && delMes(anulada, entregada)) return nada;
  const vigentes = devoluciones.filter((d) => d.anulada === null && rebajaElIva(venta, d));
  const [mismas, posteriores] = [true, false].map((mismo) =>
    vigentes.filter(({ fecha }) => delMes(fecha, entregada) === mismo),
  );
  const falta = ivaCentavos - ivaRebajado(venta, mismas!);
  return { falta, despues: anulada ? falta : ivaRebajado(venta, posteriores!) };
}

export const totalPendiente = (ventas: readonly VentaConIvaPendiente[]): number =>
  suma(ventas, ({ pendienteCentavos }) => pendienteCentavos);

export const faltaEnElLibro = (ventas: readonly VentaConIvaPendiente[]): number =>
  suma(ventas, (venta) => enElLibro(venta).falta);
