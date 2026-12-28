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
  loPagadoCubreElPeriodo: true,
  hayPruebaDelPeriodo: true,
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

  it('avisa a quien promedia y le falta lo pagado desde el comienzo del período', () => {
    expect(codigos({ loPagadoCubreElPeriodo: false })).toEqual([
      'falta_ordinario_del_saldo',
      'calculado_con_datos_disponibles',
    ]);
  });

  it('con el salario vigente avisa de los recibos que faltan al comienzo, sin pedir motivo', () => {
    const cambios = { loPagadoCubreElPeriodo: false, computo: computo({ metodo: 'salario_vigente' }) };

    expect(codigos(cambios)).toEqual(['recibos_no_cubren_el_comienzo']);
    expect(avisosDeLaPrestacionAnual(hechos(cambios)).some(esAvisoDeDatosIncompletos)).toBe(false);
  });

  it('sin recibos ni saldo del período son datos incompletos, también con el salario vigente', () => {
    const cambios = { hayPruebaDelPeriodo: false, computo: computo({ metodo: 'salario_vigente' }) };

    expect(codigos(cambios)).toEqual(['sin_prueba_del_periodo', 'calculado_con_datos_disponibles']);
    expect(avisosDeLaPrestacionAnual(hechos(cambios)).filter(esAvisoDeDatosIncompletos)).toHaveLength(1);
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
