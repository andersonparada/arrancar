import { describe, expect, it } from 'vitest';
import { avisoSinMedios, exitoDelReintegro } from './textos-del-pago-de-reintegro';

describe('lo que se dice al registrar o pagar un reintegro', () => {
  it('nombra la forma que devolvió el servidor y el número del cheque', () => {
    expect(exitoDelReintegro({ forma: 'cheque', numeroDeCheque: 15 })).toContain('cheque N.º 15');
    expect(exitoDelReintegro({ forma: 'transferencia' })).toContain('por transferencia');
    expect(exitoDelReintegro({ forma: 'efectivo' })).toContain('en efectivo');
    expect(exitoDelReintegro({ forma: 'por_banco' })).toContain('todavía no sale');
    expect(exitoDelReintegro({ forma: 'en_planilla' })).toContain('próxima planilla');
    expect(exitoDelReintegro({ forma: 'en_planilla' }, true)).toContain('finiquito');
  });

  it('dice el permiso que falta antes que la falta de cuentas', () => {
    const sin = avisoSinMedios('transferencia', { puede: () => false, queHagaOtra: 'pague' });
    const con = avisoSinMedios('transferencia', { puede: () => true, queHagaOtra: 'pague' });

    expect(sin).toContain('no puede ver las cuentas bancarias');
    expect(con).toContain('que otra persona pague el reintegro');
  });
});
