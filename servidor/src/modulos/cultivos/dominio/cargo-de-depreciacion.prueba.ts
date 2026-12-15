import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CargoDeDepreciacion, type DatosDeCargo } from './cargo-de-depreciacion.js';
import {
  CargoDeDepreciacionRepetido,
  CargoInvalido,
  CargoMayorQueLaDepreciacion,
  CargoYaAnulado,
} from './errores-de-cargos.js';
import { exigirMesDeCargo, montoACargar } from './reglas-de-cargos.js';

const empresa = Identificador.desde<'Empresa'>(crypto.randomUUID());

const datos = (cambios: Partial<DatosDeCargo> = {}): DatosDeCargo => ({
  activoFijoId: crypto.randomUUID(),
  mes: '2026-05-01',
  fecha: '2026-05-31',
  localidadId: crypto.randomUUID(),
  cicloId: null,
  rubroId: crypto.randomUUID(),
  montoCentavos: 125_000,
  forma: 'automatica',
  ...cambios,
});

describe('CargoDeDepreciacion.registrar', () => {
  it('registra vigente, a la bolsa si no tiene ciclo', () => {
    const cargo = CargoDeDepreciacion.registrar(empresa, datos());

    expect(cargo.instantanea()).toMatchObject({ estado: 'vigente', anulacion: null, montoCentavos: 125_000 });
    expect(cargo.aBolsa).toBe(true);
  });

  it('con ciclo ya no es de la bolsa', () => {
    expect(CargoDeDepreciacion.registrar(empresa, datos({ cicloId: crypto.randomUUID() })).aBolsa).toBe(false);
  });

  it.each([
    ['monto en cero', { montoCentavos: 0 }],
    ['monto con decimales', { montoCentavos: 10.5 }],
    ['mes que no es el primer día', { mes: '2026-05-15' }],
    ['fecha anterior al mes', { fecha: '2026-04-30' }],
    ['fecha mal escrita', { fecha: '31/05/2026' }],
  ])('rechaza %s', (_caso, cambios) => {
    expect(() => CargoDeDepreciacion.registrar(empresa, datos(cambios))).toThrow(CargoInvalido);
  });
});

describe('CargoDeDepreciacion.anular', () => {
  it('anula con motivo y fecha', () => {
    const cargo = CargoDeDepreciacion.registrar(empresa, datos());

    cargo.anular({ fecha: '2026-06-02', motivo: '  Mes equivocado ' });

    expect(cargo.instantanea()).toMatchObject({
      estado: 'anulado',
      anulacion: { fecha: '2026-06-02', motivo: 'Mes equivocado' },
    });
  });

  it('no se anula dos veces, sin motivo ni antes de su fecha', () => {
    const cargo = CargoDeDepreciacion.registrar(empresa, datos());

    expect(() => cargo.anular({ fecha: '2026-06-02', motivo: ' ' })).toThrow(CargoInvalido);
    expect(() => cargo.anular({ fecha: '2026-05-30', motivo: 'x' })).toThrow(CargoInvalido);
    cargo.anular({ fecha: '2026-06-02', motivo: 'x' });
    expect(() => cargo.anular({ fecha: '2026-06-03', motivo: 'y' })).toThrow(CargoYaAnulado);
  });
});

describe('montoACargar', () => {
  const base = { depreciacionCentavos: 100_000, cargadoCentavos: 30_000 };

  it('sin pedir nada, carga lo que falta', () => {
    expect(montoACargar({ ...base, pedidoCentavos: null })).toBe(70_000);
  });

  it('carga lo pedido si cabe', () => {
    expect(montoACargar({ ...base, pedidoCentavos: 20_000 })).toBe(20_000);
  });

  it('rechaza lo que pasa de lo que falta, lo que no es positivo y cuando ya no falta nada', () => {
    expect(() => montoACargar({ ...base, pedidoCentavos: 70_001 })).toThrow(CargoMayorQueLaDepreciacion);
    expect(() => montoACargar({ ...base, pedidoCentavos: 0 })).toThrow(CargoInvalido);
    expect(() => montoACargar({ ...base, cargadoCentavos: 100_000, pedidoCentavos: null })).toThrow(
      CargoDeDepreciacionRepetido,
    );
  });
});

describe('exigirMesDeCargo', () => {
  it('acepta el primer día de un mes y rechaza lo demás', () => {
    expect(() => exigirMesDeCargo('2026-05-01')).not.toThrow();
    expect(() => exigirMesDeCargo('2026-05-02')).toThrow(CargoInvalido);
    expect(() => exigirMesDeCargo('2026-13-01')).toThrow(CargoInvalido);
  });
});
