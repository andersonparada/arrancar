import { describe, expect, it } from 'vitest';
import type { VentaLeida } from './filas-leidas.js';
import { armarVentasDelPeriodo } from './ventas.js';

const venta = (cambios: Partial<VentaLeida> = {}): VentaLeida => ({
  ...{ id: crypto.randomUUID(), fecha: '2026-02-03', fechaDeEntrega: '2026-02-03', fechaDeAnulacion: null },
  ...{ numero: 'CV-000001', clase: 'control', forma: 'Mostrador', caja: 'Caja uno', vendedor: 'Ana' },
  ...{ cliente: 'Cliente', totalCentavos: 10000, motivoDeControl: null, regularizada: false },
  ...cambios,
});

describe('ventas del período con devoluciones', () => {
  it('lo devuelto resta en la fecha de la devolución; anular la devolución lo vuelve a sumar en la suya', () => {
    const deEnero = venta({ fecha: '2026-01-10', fechaDeEntrega: '2026-01-10' });
    const devuelta = {
      ...{ fecha: '2026-02-05', fechaDeAnulacion: null, numero: '2026-1', motivo: 'Roto', venta: deEnero },
      ...{ totalCentavos: 2500, aLaDeudaCentavos: 0, entregadoCentavos: 2500, aFavorCentavos: 0 },
    };
    const anulada = { ...devuelta, fecha: '2026-01-20', fechaDeAnulacion: '2026-02-08', totalCentavos: 1000 };

    const reporte = armarVentasDelPeriodo({
      ...{ rango: { desde: '2026-02-01', hasta: '2026-02-28' }, ventas: [venta()], clase: 'todas' },
      ...{ verControl: true, devoluciones: [devuelta, anulada] },
    });

    const totales = Object.fromEntries(reporte.totales.map(({ clave, valor }) => [clave, valor]));
    expect(totales).toMatchObject({ ventas: '1', vendido: '100.00', devuelto: '15.00', neto: '85.00' });
  });
});
