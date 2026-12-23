import { describe, expect, it } from 'vitest';
import { movimientosLigadosARetiros, type RetiroDeUnMovimiento } from './retiros-que-ligan.js';

const retiro = (
  estado: 'abierto' | 'liquidado' | 'anulado',
  conciliado: boolean,
  pagosVigentes: string[] = [],
): RetiroDeUnMovimiento => ({
  movimientoId: 'm-1',
  retiro: { estado, numero: 7, anioDeNumero: 2026 },
  conciliado,
  pagosVigentes,
});

const casoDe = (uno: RetiroDeUnMovimiento) => {
  const [ligado] = movimientosLigadosARetiros([uno]);
  return ligado && [ligado.liga.situacion, ligado.liga.caso ?? 'desde_el_modulo'];
};

describe('la liga del cheque o la nota de un retiro', () => {
  it.each([
    { caso: 'abierto sin cobrar ni pagos', uno: retiro('abierto', false), esperado: undefined },
    { caso: 'anulado', uno: retiro('anulado', true), esperado: undefined },
    { caso: 'cobrado sin pagos', uno: retiro('abierto', true), esperado: ['cobrado', 'retiro_cobrado'] },
    { caso: 'cobrado con pagos', uno: retiro('abierto', true, ['1']), esperado: ['cobrado', 'retiro_cobrado'] },
    { caso: 'cobrado y liquidado', uno: retiro('liquidado', true), esperado: ['cobrado', 'retiro_cobrado_liquidado'] },
    { caso: 'con pagos sin cobrar', uno: retiro('abierto', false, ['1']), esperado: ['vigente', 'desde_el_modulo'] },
    { caso: 'liquidado sin cobrar', uno: retiro('liquidado', false), esperado: ['vigente', 'desde_el_modulo'] },
  ])('$caso', ({ uno, esperado }) => {
    expect(casoDe(uno)).toEqual(esperado);
  });
});
