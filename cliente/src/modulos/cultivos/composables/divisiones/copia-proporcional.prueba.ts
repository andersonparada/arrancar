import { describe, expect, it } from 'vitest';
import type { RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import {
  escalarCifra,
  faltaDespuesDe,
  proporcionDeLaDivision,
  renglonesParaElCicloNuevo,
  renglonProporcional,
} from './copia-proporcional';

const division = { areaTrasladadaM2: '4000.00', areaDelOrigenM2: '10000.00', fecha: '2027-03-15' };
const cuarenta = proporcionDeLaDivision(division);

const renglon = (cambios: Partial<RenglonDePresupuesto>): RenglonDePresupuesto => ({
  id: 'r1',
  cicloId: 'c1',
  rubroId: 'rubro',
  rubroNombre: 'Insumos',
  tipoDeLaborId: null,
  tipoDeLaborNombre: null,
  articuloId: null,
  articuloNombre: null,
  concepto: 'Urea',
  mes: '2027-04-01',
  cantidad: null,
  unidad: null,
  costoUnitario: null,
  monto: '1000.00',
  ...cambios,
});

describe('proporcionDeLaDivision', () => {
  it('usa las centésimas de m² del área trasladada y la del origen', () => {
    expect(cuarenta).toEqual({ numerador: 400000n, denominador: 1000000n });
  });
});

describe('escalarCifra', () => {
  it('reparte en proporción y redondea la mitad hacia arriba', () => {
    expect(escalarCifra('1000.00', 2, cuarenta)).toBe('400.00');
    expect(escalarCifra('0.05', 2, { numerador: 1n, denominador: 2n })).toBe('0.03');
  });

  it('devuelve null si queda en cero o la cifra no es válida', () => {
    expect(escalarCifra('0.01', 2, { numerador: 1n, denominador: 10n })).toBeNull();
    expect(escalarCifra('abc', 2, cuarenta)).toBeNull();
    expect(escalarCifra('10', 2, { numerador: 1n, denominador: 0n })).toBeNull();
  });
});

describe('faltaDespuesDe', () => {
  it('cuenta el mes de la división y los posteriores, no los anteriores', () => {
    expect(faltaDespuesDe(renglon({ mes: '2027-03-01' }), '2027-03-15')).toBe(true);
    expect(faltaDespuesDe(renglon({ mes: '2027-02-01' }), '2027-03-15')).toBe(false);
  });
});

describe('renglonProporcional', () => {
  it('con solo monto escala el monto', () => {
    expect(renglonProporcional(renglon({}), cuarenta)).toMatchObject({ monto: '400.00', cantidad: null });
  });

  it('con cantidad y costo unitario escala la cantidad y deja el monto al servidor', () => {
    const datos = renglonProporcional(
      renglon({ cantidad: '10.0000', unidad: 'qq', costoUnitario: '250.000000', monto: '2500.00' }),
      cuarenta,
    );
    expect(datos).toMatchObject({ cantidad: '4.0000', costoUnitario: '250.000000', monto: null, unidad: 'qq' });
  });

  it('deja fuera el renglón que al escalar queda en cero', () => {
    expect(renglonProporcional(renglon({ monto: '0.01' }), cuarenta)).toBeNull();
  });
});

describe('renglonesParaElCicloNuevo', () => {
  it('copia solo los meses que faltan', () => {
    const renglones = [renglon({ id: 'a', mes: '2027-02-01' }), renglon({ id: 'b', mes: '2027-05-01' })];
    const copiados = renglonesParaElCicloNuevo(renglones, division);
    expect(copiados).toHaveLength(1);
    expect(copiados[0]).toMatchObject({ mes: '2027-05-01', monto: '400.00' });
  });
});
