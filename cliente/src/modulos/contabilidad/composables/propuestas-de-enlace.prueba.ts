import { describe, expect, it } from 'vitest';
import type { PropuestaDeEnlace } from '../servicios/enlaces.api';
import { confirmacionDeEnlace, sigueEnLaLista } from './propuestas-de-enlace';

const PROPUESTA: PropuestaDeEnlace = {
  rol: 'concepto_bancario',
  llave: 'c',
  llaveNombre: 'Comisiones bancarias',
  cuentaId: '1',
  cuentaCodigo: '5.1.15',
  cuentaNombre: 'Comisiones y cargos del banco',
  advertencia: null,
};

describe('propuestas de enlace', () => {
  it('solo advierte lo que el servidor manda', () => {
    expect(confirmacionDeEnlace(PROPUESTA).mensaje).toBe(
      '«Comisiones bancarias» usará 5.1.15 Comisiones y cargos del banco. Lo ya contabilizado no cambia: se corrige con una partida manual.',
    );
    expect(confirmacionDeEnlace({ ...PROPUESTA, advertencia: 'Ojo.' }).mensaje).toContain('banco. Ojo. Lo ya');
  });

  it('deja de estar vigente si ya se enlazó o cambió la cuenta sugerida', () => {
    expect(sigueEnLaLista(PROPUESTA, [PROPUESTA])).toBe(true);
    expect(sigueEnLaLista(PROPUESTA, [])).toBe(false);
    expect(sigueEnLaLista(PROPUESTA, [{ ...PROPUESTA, cuentaId: '2' }])).toBe(false);
  });
});
