import { describe, expect, it } from 'vitest';
import { incoherenciasDeLaCarga, type BanderasDeSaldo } from './coherencia-de-la-carga.js';

const saldo = (trabajadorId: string, cambios: Partial<BanderasDeSaldo> = {}): BanderasDeSaldo => ({
  trabajadorId,
  sinProvisiones: false,
  sinAguinaldoPendiente: false,
  sinBono14Pendiente: false,
  vacacionesSinPromedio: false,
  vacacionesSobreElTope: false,
  sinPromedioDeSeisMeses: false,
  conIndemnizacion: false,
  conIsr: false,
  ordinarioDicEnCero: false,
  ordinarioJulEnCero: false,
  provisionAguinaldoNoCuadra: false,
  provisionBono14NoCuadra: false,
  diasSuspendidosSinDeclarar: false,
  ...cambios,
});

const contexto = (corte: string, politicaDeIndemnizacion: 'ninguna' | 'fiscal' = 'fiscal') => ({
  corte,
  politicaDeIndemnizacion,
  registraProvisiones: true,
});

const codigos = (saldos: BanderasDeSaldo[], corte: string, politica: 'ninguna' | 'fiscal' = 'fiscal') =>
  incoherenciasDeLaCarga(saldos, contexto(corte, politica)).map(({ codigo }) => codigo);

describe('coherencia de la carga inicial', () => {
  it('una carga sin problemas no avisa nada', () => {
    expect(codigos([saldo('a'), saldo('b')], '2026-02-28')).toEqual([]);
  });

  it('avisa por persona de lo que está en cero y no debería', () => {
    const saldos = [
      saldo('a', { sinProvisiones: true, vacacionesSinPromedio: true }),
      saldo('b', { vacacionesSobreElTope: true, sinPromedioDeSeisMeses: true }),
      saldo('c', { sinProvisiones: true }),
    ];

    const hallazgos = incoherenciasDeLaCarga(saldos, contexto('2026-02-28'));

    expect(hallazgos).toEqual([
      { codigo: 'saldo_sin_provisiones', trabajadorIds: ['a', 'c'] },
      { codigo: 'vacaciones_sin_promedio', trabajadorIds: ['a'] },
      { codigo: 'vacaciones_pendientes_altas', trabajadorIds: ['b'] },
      { codigo: 'sin_promedio_de_seis_meses', trabajadorIds: ['b'] },
    ]);
  });

  it('avisa del ordinario en cero, la provisión que no cuadra y los días suspendidos sin declarar', () => {
    const saldos = [
      saldo('a', { ordinarioDicEnCero: true, ordinarioJulEnCero: true }),
      saldo('b', { provisionAguinaldoNoCuadra: true, provisionBono14NoCuadra: true, diasSuspendidosSinDeclarar: true }),
    ];

    expect(codigos(saldos, '2026-02-28')).toEqual([
      'ordinario_desde_diciembre_en_cero',
      'ordinario_desde_julio_en_cero',
      'dias_suspendidos_sin_declarar',
      'provision_aguinaldo_no_cuadra',
      'provision_bono_14_no_cuadra',
    ]);
    expect(
      incoherenciasDeLaCarga(saldos, { ...contexto('2026-02-28'), registraProvisiones: false }).map((i) => i.codigo),
    ).toEqual(['ordinario_desde_diciembre_en_cero', 'ordinario_desde_julio_en_cero', 'dias_suspendidos_sin_declarar']);
  });

  it('el aguinaldo pendiente se espera con corte entre el 1 de diciembre y el 15 de enero, y solo si nadie lo trae', () => {
    const sinPendiente = [saldo('a', { sinAguinaldoPendiente: true }), saldo('b', { sinAguinaldoPendiente: true })];
    const conPendiente = [saldo('a', { sinAguinaldoPendiente: true }), saldo('b')];

    expect(codigos(sinPendiente, '2026-12-31')).toEqual(['aguinaldo_pendiente_esperado']);
    expect(codigos(sinPendiente, '2027-01-15')).toEqual(['aguinaldo_pendiente_esperado']);
    expect(codigos(sinPendiente, '2026-12-01')).toEqual(['aguinaldo_pendiente_esperado']);
    expect(codigos(sinPendiente, '2027-01-16')).toEqual([]);
    expect(codigos(sinPendiente, '2026-11-30')).toEqual([]);
    expect(codigos(conPendiente, '2026-12-31')).toEqual([]);
  });

  it('el Bono 14 pendiente se espera con corte en los primeros 15 días de julio', () => {
    const saldos = [saldo('a', { sinBono14Pendiente: true })];

    expect(codigos(saldos, '2026-07-01')).toEqual(['bono_14_pendiente_esperado']);
    expect(codigos(saldos, '2026-07-15')).toEqual(['bono_14_pendiente_esperado']);
    expect(codigos(saldos, '2026-07-16')).toEqual([]);
    expect(codigos(saldos, '2026-06-30')).toEqual([]);
  });

  it('sin saldos no hay nada que esperar', () => {
    expect(codigos([], '2026-12-31', 'ninguna')).toEqual([]);
  });

  it('avisa de la indemnización cargada solo si la política es ninguna', () => {
    const saldos = [saldo('a', { conIndemnizacion: true }), saldo('b')];

    expect(incoherenciasDeLaCarga(saldos, contexto('2026-02-28', 'ninguna'))).toEqual([
      { codigo: 'indemnizacion_sin_politica', trabajadorIds: ['a'] },
    ]);
    expect(codigos(saldos, '2026-02-28', 'fiscal')).toEqual([]);
  });

  it('avisa del ISR del año solo si el corte es el 31 de diciembre', () => {
    const saldos = [saldo('a', { conIsr: true }), saldo('b')];

    expect(incoherenciasDeLaCarga(saldos, contexto('2026-12-31'))).toEqual([
      { codigo: 'isr_del_anio_con_corte_al_31_12', trabajadorIds: ['a'] },
    ]);
    expect(codigos(saldos, '2026-12-30')).toEqual([]);
  });
});
