import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { RepartoInvalido, RepartoYaAnulado } from './errores-de-repartos.js';
import { Reparto, type DatosDeReparto } from './reparto.js';
import { BolsaSinSaldo, RepartoDeMesFuturo } from './errores-de-repartos.js';
import {
  exigirMesDeReparto,
  exigirMesYaEmpezado,
  fechaContableDelReparto,
  montoARepartir,
} from './reglas-de-reparto.js';

const empresa = Identificador.desde<'Empresa'>(crypto.randomUUID());

const datos = (cambios: Partial<DatosDeReparto> = {}): DatosDeReparto => ({
  localidadId: crypto.randomUUID(),
  mes: '2026-05-01',
  fecha: '2026-05-31',
  base: 'superficie_util_por_dias',
  deCierre: false,
  rubroId: crypto.randomUUID(),
  montoCentavos: 100_000,
  superficieUtilCentesimas: 1_000_000,
  montoNoAbsorbidoCentavos: 20_000,
  lineas: [
    { cicloId: 'a', baseCalculada: '1.0000', montoCentavos: 50_000 },
    { cicloId: 'b', baseCalculada: '1.0000', montoCentavos: 30_000 },
  ],
  ...cambios,
});

describe('Reparto.registrar', () => {
  it('registra con lo repartido más lo no absorbido igual al monto', () => {
    const reparto = Reparto.registrar(empresa, datos());

    expect(reparto.instantanea()).toMatchObject({ estado: 'vigente', anulacion: null });
    expect(reparto.instantanea().lineas).toHaveLength(2);
  });

  it('rechaza lo que no suma el monto', () => {
    expect(() => Reparto.registrar(empresa, datos({ montoNoAbsorbidoCentavos: 10_000 }))).toThrow(RepartoInvalido);
  });

  it('rechaza un monto cero, un mes que no es día uno y un ciclo repetido', () => {
    expect(() =>
      Reparto.registrar(empresa, datos({ montoCentavos: 0, montoNoAbsorbidoCentavos: 0, lineas: [] })),
    ).toThrow(RepartoInvalido);
    expect(() => Reparto.registrar(empresa, datos({ mes: '2026-05-15' }))).toThrow(RepartoInvalido);
    const repetidas = [
      { cicloId: 'a', baseCalculada: '1.0000', montoCentavos: 50_000 },
      { cicloId: 'a', baseCalculada: '1.0000', montoCentavos: 50_000 },
    ];
    expect(() => Reparto.registrar(empresa, datos({ lineas: repetidas, montoNoAbsorbidoCentavos: 0 }))).toThrow(
      RepartoInvalido,
    );
  });

  it('el de cierre es de diciembre y manda todo a gasto', () => {
    const cierre = datos({
      mes: '2026-12-01',
      fecha: '2026-12-31',
      deCierre: true,
      base: 'manual',
      lineas: [],
      montoNoAbsorbidoCentavos: 100_000,
    });

    expect(Reparto.registrar(empresa, cierre).instantanea().deCierre).toBe(true);
    expect(() => Reparto.registrar(empresa, { ...cierre, mes: '2026-11-01', fecha: '2026-11-30' })).toThrow(
      RepartoInvalido,
    );
    expect(() =>
      Reparto.registrar(empresa, { ...cierre, montoNoAbsorbidoCentavos: 50_000, lineas: datos().lineas }),
    ).toThrow(RepartoInvalido);
  });
});

describe('Reparto.anular', () => {
  it('anula una vez, con motivo y sin fecha anterior a la del reparto', () => {
    const reparto = Reparto.registrar(empresa, datos());

    expect(() => reparto.anular({ fecha: '2026-05-30', motivo: 'x' })).toThrow(RepartoInvalido);
    expect(() => reparto.anular({ fecha: '2026-06-01', motivo: '  ' })).toThrow(RepartoInvalido);
    reparto.anular({ fecha: '2026-06-01', motivo: ' error ' });

    expect(reparto.instantanea()).toMatchObject({ estado: 'anulado', anulacion: { motivo: 'error' } });
    expect(() => reparto.anular({ fecha: '2026-06-02', motivo: 'otra vez' })).toThrow(RepartoYaAnulado);
  });
});

describe('montoARepartir', () => {
  it('sin pedir nada lleva todo el saldo; lo pedido no pasa del saldo', () => {
    expect(montoARepartir({ saldoCentavos: 5_000, pedidoCentavos: null, deCierre: false })).toBe(5_000);
    expect(montoARepartir({ saldoCentavos: 5_000, pedidoCentavos: 2_000, deCierre: false })).toBe(2_000);
    expect(() => montoARepartir({ saldoCentavos: 5_000, pedidoCentavos: 5_001, deCierre: false })).toThrow(
      BolsaSinSaldo,
    );
  });

  it('sin saldo no se reparta nada, ni en el de cierre', () => {
    expect(() => montoARepartir({ saldoCentavos: 0, pedidoCentavos: null, deCierre: false })).toThrow(BolsaSinSaldo);
    expect(() => montoARepartir({ saldoCentavos: -1, pedidoCentavos: null, deCierre: true })).toThrow(BolsaSinSaldo);
  });

  it('el de cierre lleva todo el saldo', () => {
    expect(montoARepartir({ saldoCentavos: 5_000, pedidoCentavos: null, deCierre: true })).toBe(5_000);
    expect(() => montoARepartir({ saldoCentavos: 5_000, pedidoCentavos: 4_000, deCierre: true })).toThrow(
      RepartoInvalido,
    );
  });

  it('el mensaje de la bolsa sin saldo no trae montos', () => {
    expect(new BolsaSinSaldo().message).not.toMatch(/\d/);
  });
});

describe('reglas de fecha y mes', () => {
  it('el mes es el día uno y el de cierre es diciembre', () => {
    expect(() => exigirMesDeReparto('2026-05-02', false)).toThrow(RepartoInvalido);
    expect(() => exigirMesDeReparto('2026-11-01', true)).toThrow(RepartoInvalido);
    expect(() => exigirMesDeReparto('2026-12-01', true)).not.toThrow();
  });

  it('no se reparte un mes que no ha empezado', () => {
    expect(() => exigirMesYaEmpezado('2026-07-01', '2026-06-30')).toThrow(RepartoDeMesFuturo);
    expect(() => exigirMesYaEmpezado('2026-06-01', '2026-06-30')).not.toThrow();
  });

  it('la fecha contable es el fin de mes sin pasar de hoy', () => {
    expect(fechaContableDelReparto('2026-06-30', '2026-06-10')).toBe('2026-06-10');
    expect(fechaContableDelReparto('2026-05-31', '2026-06-10')).toBe('2026-05-31');
  });
});
