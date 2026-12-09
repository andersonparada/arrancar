import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { RenglonDePresupuestoInvalido } from './errores-de-ciclos.js';
import { montoDeCantidadYCosto, RenglonDePresupuesto, type DatosDeRenglon } from './renglon-de-presupuesto.js';

const contexto = { empresaId: Identificador.nuevo<'Empresa'>(), cicloId: 'c', localidadId: 'l' };

const datos = (cambios: Partial<DatosDeRenglon> = {}): DatosDeRenglon => ({
  rubroId: 'r',
  tipoDeLaborId: null,
  articuloId: null,
  concepto: ' Fertilizante ',
  mes: '2026-06-01',
  cantidad: null,
  unidad: null,
  costoUnitario: null,
  monto: '1250.50',
  ...cambios,
});

describe('montoDeCantidadYCosto', () => {
  it('multiplica en enteros y redondea a centavos', () => {
    expect(montoDeCantidadYCosto('10', '2.5')).toBe(2500);
    expect(montoDeCantidadYCosto('3', '0.333333')).toBe(100);
    expect(montoDeCantidadYCosto('0.0001', '0.5')).toBe(0);
  });

  it('redondea la mitad hacia arriba', () => {
    expect(montoDeCantidadYCosto('1', '0.005')).toBe(1);
  });
});

describe('RenglonDePresupuesto', () => {
  it('guarda el monto en centavos y recorta el concepto', () => {
    const renglon = RenglonDePresupuesto.crear(contexto, datos());

    expect(renglon.instantanea()).toMatchObject({ montoCentavos: 125_050, concepto: 'Fertilizante' });
  });

  it('con cantidad y costo unitario calcula el monto y no toma el escrito', () => {
    const renglon = RenglonDePresupuesto.crear(
      contexto,
      datos({ cantidad: '20', unidad: 'qq', costoUnitario: '185.5', monto: '1' }),
    );

    expect(renglon.instantanea().montoCentavos).toBe(371_000);
  });

  it('rechaza una cantidad por costo que desborda el monto máximo', () => {
    const grande = datos({ cantidad: '9999999999', unidad: 'qq', costoUnitario: '999999999', monto: null });

    expect(() => RenglonDePresupuesto.crear(contexto, grande)).toThrow(RenglonDePresupuestoInvalido);
  });

  it.each([
    ['mes que no es el primero', { mes: '2026-06-15' }],
    ['monto con tres decimales', { monto: '1.234' }],
    ['monto negativo', { monto: '-5' }],
    ['sin monto ni cantidad', { monto: null }],
    ['concepto vacío', { concepto: '  ' }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => RenglonDePresupuesto.crear(contexto, datos(cambios))).toThrow(RenglonDePresupuestoInvalido);
  });
});
