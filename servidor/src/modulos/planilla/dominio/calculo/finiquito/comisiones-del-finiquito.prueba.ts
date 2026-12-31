import { describe, expect, it } from 'vitest';
import { conceptoDe } from '../entrada-de-ejemplo.soporte.js';
import { lineaDe } from '../lineas.js';
import { comisionesDelFiniquito, type ReglasDeLaComisionDelFiniquito } from './comisiones-del-finiquito.js';
import { mesesQueFaltanParaLaIndemnizacion } from './comisiones-de-la-ventana.js';
import { A, finiquito, meses } from './comisiones.soporte.js';

const linea = lineaDe(conceptoDe('comision'), { monto: 120_000, origen: 'novedad' });

const reglas = (cambios: Partial<ReglasDeLaComisionDelFiniquito> = {}): ReglasDeLaComisionDelFiniquito => ({
  relacionId: 'r1',
  condiciones: [{ vigenteDesde: '2025-07-01', tipoDePago: 'sueldo', unidadDelSalario: 'mes' }],
  comisionConSueldo: true,
  concepto: () => conceptoDe('septimo_de_comision'),
  ...cambios,
});

const anotada = [{ linea, fecha: '2026-12-15' }];

describe('comisionesDelFiniquito (DET-5B)', () => {
  it('agrega la sexta parte y suma ambas a los promedios en su fecha', () => {
    const { sextas, devengado, sinDescanso } = comisionesDelFiniquito(anotada, reglas());

    expect(sextas.map(({ monto }) => monto)).toEqual([20_000]);
    expect(devengado).toEqual([
      expect.objectContaining({ desde: '2026-12-15', baseOrdinaria: 140_000, baseVacaciones: 140_000 }),
    ]);
    expect(sinDescanso).toBe(false);
  });

  it('con sueldo mensual y la variable apagada no hay sexta parte, y se dice', () => {
    const { sextas, devengado, sinDescanso } = comisionesDelFiniquito(anotada, reglas({ comisionConSueldo: false }));

    expect(sextas).toEqual([]);
    expect(devengado[0]?.baseOrdinaria).toBe(120_000);
    expect(sinDescanso).toBe(true);
  });

  it('a solo comisión se le paga aunque la variable esté apagada', () => {
    const condiciones = [{ vigenteDesde: '2025-07-01', tipoDePago: 'comision' as const, unidadDelSalario: null }];
    const { sextas } = comisionesDelFiniquito(anotada, reglas({ condiciones, comisionConSueldo: false }));

    expect(sextas).toHaveLength(1);
  });

  it('sin comisiones no agrega nada', () => {
    const otra = lineaDe(conceptoDe('vacaciones_gozadas'), { monto: 5_000, origen: 'novedad' });

    expect(comisionesDelFiniquito([{ linea: otra, fecha: '2026-12-15' }], reglas())).toEqual({
      sextas: [],
      devengado: [],
      sinDescanso: false,
    });
  });
});

describe('mesesQueFaltanParaLaIndemnizacion', () => {
  it('cuenta los que faltan de los últimos seis y ninguno a quien ingresó después', () => {
    expect(mesesQueFaltanParaLaIndemnizacion(finiquito(A))).toBe(0);
    expect(mesesQueFaltanParaLaIndemnizacion(finiquito(A, { historial: meses(A).slice(16) }))).toBe(4);
    const nuevo = finiquito(A, { antiguedadDesde: '2026-11-01', historial: meses(A).slice(16) });
    expect(mesesQueFaltanParaLaIndemnizacion(nuevo)).toBe(0);
  });
});
