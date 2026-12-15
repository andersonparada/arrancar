import { describe, expect, it } from 'vitest';
import { datosConLaRebajaDevuelta, datosDeRenglonBorrado, type RebajaDePresupuesto } from './rebaja-de-presupuesto.js';

const datos = {
  rubroId: 'r',
  tipoDeLaborId: null,
  articuloId: null,
  concepto: 'Abono',
  mes: '2026-08-01',
  unidad: null,
  costoUnitario: null,
};
const rebaja = (cambios: Partial<RebajaDePresupuesto>): RebajaDePresupuesto => ({
  renglonId: 'x',
  renglonNuevoId: null,
  datos,
  cantidadRebajada: null,
  montoRebajadoCentavos: 2500,
  ...cambios,
});
const actual = { ...datos, cantidad: null, monto: null, montoCentavos: 7500 };

describe('datosConLaRebajaDevuelta', () => {
  it('suma el monto a lo que tenga hoy el renglón, aunque se haya editado', () => {
    expect(datosConLaRebajaDevuelta({ ...actual, montoCentavos: 9000 }, rebaja({})).monto).toBe('115.00');
  });

  it('con cantidad y costo unitario suma la cantidad y deja que el monto se recalcule', () => {
    const hoy = { ...actual, cantidad: '7.5000', costoUnitario: '3' };
    const devuelto = datosConLaRebajaDevuelta(
      hoy,
      rebaja({ cantidadRebajada: '2.5000', datos: { ...datos, costoUnitario: '3' } }),
    );
    expect(devuelto).toMatchObject({ cantidad: '10.0000', monto: null });
  });

  it('si hoy tiene cantidad y la rebaja fue de monto, convierte el monto en cantidad al costo de hoy', () => {
    const hoy = { ...actual, cantidad: '7.5000', costoUnitario: '5' };
    expect(datosConLaRebajaDevuelta(hoy, rebaja({})).cantidad).toBe('12.5000');
  });
});

describe('datosDeRenglonBorrado', () => {
  it('recrea el renglón con lo que se le quitó', () => {
    expect(datosDeRenglonBorrado(rebaja({}))).toMatchObject({ cantidad: null, monto: '25.00' });
    expect(datosDeRenglonBorrado(rebaja({ cantidadRebajada: '2.5000' }))).toMatchObject({
      cantidad: '2.5000',
      monto: null,
    });
  });
});
