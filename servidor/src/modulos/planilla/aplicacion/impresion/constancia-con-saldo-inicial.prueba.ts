import { describe, expect, it } from 'vitest';
import { reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { armarConstancia } from './constancia-de-liquidacion.js';

/** Las palabras de la versión 3, con las que se reimprime lo emitido antes de QA-10. */
const DATOS = { fechaDeFin: '2026-03-06', ordinaria: null, version: 3 };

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
  diasACuentaDelSaldoInicial: null,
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

  it('dice los días de vacaciones ya gozados por adelantado que declaraba el saldo', () => {
    const conAdelanto = { ...computo, diasDelSaldoInicial: '0.00', diasACuentaDelSaldoInicial: '5.00' };
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [conAdelanto] });

    expect(constancia.notas[0]).toContain('5.00 días de vacaciones ya gozados por adelantado');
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

  it('un período cerrado al corte dice lo pendiente, lo pagado después y lo que se paga', () => {
    const cerrado = {
      ...computo,
      cerradoAlCorte: true,
      calculado: '1500.00',
      yaPagado: '1000.00',
      yaPagadoPorSaldoInicial: '0.00',
      pendienteDelSaldoInicial: '1500.00',
      monto: '500.00',
    };
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [cerrado] });

    expect(constancia.notas[0]).toContain(
      'Pendiente según saldo inicial declarado al 28-02-2026: Q 1,500.00; pagado después: Q 1,000.00; a pagar: Q 500.00.',
    );
  });

  it('un período cerrado en cero sale como leyenda, no como línea de pago', () => {
    const saldado = {
      ...computo,
      cerradoAlCorte: true,
      calculado: '0.00',
      yaPagado: '0.00',
      yaPagadoPorSaldoInicial: '0.00',
      monto: '0.00',
    };
    const constancia = armarConstancia(reciboDePrueba(), { ...DATOS, computos: [saldado] });

    expect(constancia.notas[0]).toBe(
      'Aguinaldo (período desde 2025-12-01): saldado según saldo inicial declarado al 28-02-2026.',
    );
  });
});
