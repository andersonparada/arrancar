import { describe, expect, it } from 'vitest';
import type { ComputoDeFiniquito } from '../finiquito/tipos.js';
import {
  avisosDeLaPrestacionAnual,
  esAvisoDeDatosIncompletos,
  type HechosDeLaPersona,
} from './avisos-de-la-prestacion.js';

const computo = (cambios: Partial<ComputoDeFiniquito> = {}) =>
  ({ metodo: 'doceava', periodoDePrestacion: '2026-07-01', parametros: {}, ...cambios }) as ComputoDeFiniquito;

const hechos = (cambios: Partial<HechosDeLaPersona> = {}): HechosDeLaPersona => ({
  computo: computo(),
  antiguedadDesde: '2020-01-01',
  inicioDeLaEmpresa: '2027-01-01',
  ordinarioDelSaldo: 2_000_000,
  ordinariaSinAprobar: false,
  permisoSinGoce: false,
  fechaDePago: '2027-07-09',
  ...cambios,
});

const codigos = (cambios: Partial<HechosDeLaPersona> = {}) =>
  avisosDeLaPrestacionAnual(hechos(cambios)).map(({ codigo }) => codigo);

describe('avisos de la planilla de Bono 14', () => {
  it('sin nada que decir no avisa', () => {
    expect(codigos()).toEqual([]);
  });

  it('pide el ordinario del saldo a quien promedia y no lo tiene', () => {
    expect(codigos({ ordinarioDelSaldo: 0 })).toEqual(['falta_ordinario_del_saldo', 'calculado_con_datos_disponibles']);
  });

  it('con el salario vigente o sin nada antes de la empresa no hace falta el saldo', () => {
    expect(codigos({ ordinarioDelSaldo: 0, computo: computo({ metodo: 'salario_vigente' }) })).toEqual([]);
    expect(codigos({ ordinarioDelSaldo: 0, antiguedadDesde: '2027-02-01' })).toEqual([]);
  });

  it('una ordinaria sin aprobar y los días suspendidos sin declarar son datos incompletos', () => {
    const avisos = avisosDeLaPrestacionAnual(
      hechos({
        ordinariaSinAprobar: true,
        computo: computo({ parametros: { diasSuspendidosSinDeclarar: true } }),
      }),
    );
    expect(avisos.filter(esAvisoDeDatosIncompletos).map(({ codigo }) => codigo)).toEqual([
      'ordinaria_sin_aprobar',
      'dias_suspendidos_sin_declarar',
    ]);
  });

  it('avisa del permiso sin goce y del pago después del 15 de julio, sin pedir motivo', () => {
    const avisos = avisosDeLaPrestacionAnual(hechos({ permisoSinGoce: true, fechaDePago: '2027-07-16' }));
    expect(avisos.map(({ codigo }) => codigo)).toEqual(['permiso_sin_goce_en_el_periodo', 'pago_atrasado']);
    expect(avisos.some(esAvisoDeDatosIncompletos)).toBe(false);
  });
});
