import { describe, expect, it } from 'vitest';
import { totalesPorDestino } from './reporte-de-deterioro.js';

describe('el total del deterioro por destino', () => {
  it('suma los ciclos en centavos y conserva el orden de aparición', () => {
    const totales = totalesPorDestino([
      { ciclo: 'A', destino: 'Venta', monto: '0.10' },
      { ciclo: 'A', destino: 'Sin salida a la fecha del cierre', monto: '5.00' },
      { ciclo: 'B', destino: 'Venta', monto: '0.20' },
    ]);

    expect(totales).toEqual([
      { destino: 'Venta', monto: '0.30' },
      { destino: 'Sin salida a la fecha del cierre', monto: '5.00' },
    ]);
  });

  it('sin filas no hay totales', () => {
    expect(totalesPorDestino([])).toEqual([]);
  });
});
