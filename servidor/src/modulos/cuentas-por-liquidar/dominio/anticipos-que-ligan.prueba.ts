import { describe, expect, it } from 'vitest';
import { movimientosLigadosAAnticipos, type AnticipoDeUnMovimiento } from './anticipos-que-ligan.js';

const anticipo = (
  estado: 'abierto' | 'liquidado' | 'anulado',
  conciliado: boolean,
  gastosVigentes = 0,
): AnticipoDeUnMovimiento => ({
  movimientoId: 'm-1',
  anticipo: { estado, numero: 7, anioDeNumero: 2026 },
  conciliado,
  gastosVigentes,
});

describe('la liga del cheque o la nota de la entrega de un anticipo', () => {
  it.each([
    { caso: 'abierto sin cobrar ni gastos', uno: anticipo('abierto', false), esperado: undefined },
    { caso: 'anulado', uno: anticipo('anulado', true), esperado: undefined },
    { caso: 'cobrado sin gastos', uno: anticipo('abierto', true), esperado: 'anticipo_cobrado' },
    { caso: 'cobrado con gastos', uno: anticipo('abierto', true, 2), esperado: 'anticipo_cobrado' },
    { caso: 'cobrado y liquidado', uno: anticipo('liquidado', true), esperado: 'anticipo_cobrado_liquidado' },
    { caso: 'con gastos', uno: anticipo('abierto', false, 1), esperado: 'anticipo_con_gastos' },
    { caso: 'liquidado', uno: anticipo('liquidado', false, 1), esperado: 'anticipo_liquidado' },
  ])('$caso', ({ uno, esperado }) => {
    expect(movimientosLigadosAAnticipos([uno])[0]?.liga.caso).toBe(esperado);
  });
});
