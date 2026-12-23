import { describe, expect, it } from 'vitest';
import { enQuetzales } from './en-quetzales.js';

describe('enQuetzales', () => {
  it('pasa a texto los montos y las listas de montos, a cualquier profundidad', () => {
    const reporte = { filas: [{ montoCentavos: 150, porTramoCentavos: [0, -5] }], totales: { totalCentavos: 0 } };
    expect(enQuetzales(reporte)).toEqual({
      filas: [{ monto: '1.50', porTramo: ['0.00', '-0.05'] }],
      totales: { total: '0.00' },
    });
  });

  it('lo que no se calculó sigue nulo: no es Q0.00', () => {
    const reporte: { excluidoCentavos: number | null } = { excluidoCentavos: null };
    expect(enQuetzales(reporte)).toEqual({ excluido: null });
  });
});
