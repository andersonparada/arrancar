import { describe, expect, it } from 'vitest';
import type { DevolucionLeida, VentaLeida } from '../../dominio/reportes-de-ventas/filas-leidas.js';
import type { ConsultasDeVentasParaReportes, FiltroDeVentas } from '../puertos/puertos-de-reportes-de-ventas.js';
import type { PedidoDeReporte } from './definicion-de-reporte.js';
import { reportesDeVentas } from './reportes-de-ventas.js';

const RANGO = { desde: '2026-02-01', hasta: '2026-02-28' };

const venta = (caja: string, totalCentavos: number): VentaLeida => ({
  ...{ id: caja, fecha: '2026-02-03', fechaDeEntrega: '2026-02-03', fechaDeAnulacion: null },
  ...{ numero: 'CV-1', clase: 'control', forma: 'Mostrador', caja, vendedor: 'Ana', cliente: 'Cliente' },
  ...{ totalCentavos, motivoDeControl: null, regularizada: false },
});

const devolucionDe = (de: VentaLeida, totalCentavos: number): DevolucionLeida => ({
  ...{ fecha: '2026-02-04', fechaDeAnulacion: null, numero: '2026-1', motivo: 'Volvió', venta: de },
  ...{ totalCentavos, aLaDeudaCentavos: 0, entregadoCentavos: totalCentavos, aFavorCentavos: 0 },
});

/** La caja A vende Q1,000 y le devuelven Q100; la B vende Q500 y le devuelven Q50. */
function consultas(): ConsultasDeVentasParaReportes {
  const [a, b] = [venta('a', 100_000), venta('b', 50_000)];
  const deLaCaja = ({ cajaId }: FiltroDeVentas, caja: string) => !cajaId || cajaId === caja;
  return {
    ventasDelPeriodo: async (filtro: FiltroDeVentas) => [a, b].filter((v) => deLaCaja(filtro, v.caja)),
    devolucionesDelPeriodo: async (filtro: FiltroDeVentas) =>
      [devolucionDe(a, 10_000), devolucionDe(b, 5_000)].filter((d) => deLaCaja(filtro, d.venta.caja)),
  } as Partial<ConsultasDeVentasParaReportes> as ConsultasDeVentasParaReportes;
}

describe('ventas del período con filtro de caja', () => {
  it('lo que quedó fuera del filtro también resta sus devoluciones', async () => {
    const definicion = reportesDeVentas(consultas(), async () => '12').find(
      ({ ruta }) => ruta === 'ventas-del-periodo',
    )!;
    const pedido = { rango: RANGO, solicitud: { cajaId: 'a' }, puede: () => true } as unknown as PedidoDeReporte;

    const reporte = await definicion.armar(pedido);

    expect(reporte.notas).toContain('Fuera del filtro de caja, forma o vendedor: Q 450.00 netos.');
  });
});
