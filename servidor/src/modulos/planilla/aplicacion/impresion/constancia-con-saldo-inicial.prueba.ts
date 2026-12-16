import { describe, expect, it } from 'vitest';
import { reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { armarConstancia } from './constancia-de-liquidacion.js';

const DATOS = { fechaDeFin: '2026-03-06', ordinaria: null };

const computo = {
  reciboId: 'r1',
  prestacion: 'aguinaldo',
  periodoDePrestacion: '2025-12-01',
  computoDesde: '2025-12-01',
  computoHasta: '2026-03-06',
  diasComputados: '96.00',
  metodo: 'promedio',
  salarioUsado: '3000.00',
  divisorAnual: 365,
  calculado: '3000.00',
  yaPagado: '500.00',
  yaPagadoPorCondicion: '0.00',
  saldoInicialAl: '2026-02-28',
  yaPagadoPorSaldoInicial: '500.00',
  pendienteDelSaldoInicial: '0.00',
  diasDelSaldoInicial: null,
  monto: '2500.00',
} as unknown as ComputoDeFiniquitoDto;

describe('constancia con saldo inicial declarado (§26.7)', () => {
  it('muestra aparte lo que viene del saldo inicial con la fecha del corte en dd-mm-aaaa', () => {
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [computo] });

    expect(constancia.notas[0]).toContain('Según saldo inicial declarado al 28-02-2026: ya pagado Q 500.00.');
  });

  it('con vacaciones dice los días pendientes y con aguinaldo anterior lo pendiente del saldo', () => {
    const vacaciones = { ...computo, yaPagadoPorSaldoInicial: '0.00', diasDelSaldoInicial: '8.00' };
    const pendiente = { ...computo, yaPagadoPorSaldoInicial: '0.00', pendienteDelSaldoInicial: '750.00' };
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [vacaciones, pendiente] });

    expect(constancia.notas[0]).toContain('8.00 días de vacaciones pendientes');
    expect(constancia.notas[1]).toContain('pendiente Q 750.00');
  });

  it('sin saldo inicial no dice nada de él', () => {
    const sinSaldo = { ...computo, saldoInicialAl: null, yaPagadoPorSaldoInicial: '0.00' };
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [sinSaldo] });

    expect(constancia.notas[0]).not.toContain('saldo inicial');
  });

  it('sin historial ni saldo inicial el aviso sale destacado, antes del detalle de las prestaciones', () => {
    const recibo = reciboDePrueba({ avisos: [{ codigo: 'sin_historial_completo', detalle: null }] });
    const constancia = armarConstancia(recibo, { ...DATOS, computos: [computo] });

    expect(constancia.notas[0]).toContain('ATENCIÓN');
    expect(constancia.notas[0]).toContain('no hay saldo inicial declarado');
    expect(constancia.notas[1]).toContain('Aguinaldo');
  });
});
