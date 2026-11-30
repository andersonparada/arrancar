import { describe, expect, it } from 'vitest';
import { filaDte, propuesta } from './bandeja.soporte';
import { fraseDeLaBarra, resumenDeLaBarra } from './resumen-de-la-barra';

describe('barra de lo marcado', () => {
  it('separa lo que se registra de lo anulado y suma con signo', () => {
    const resumen = resumenDeLaBarra([
      filaDte({ id: 'a', total: '100.00' }),
      filaDte({
        id: 'b',
        tipoDte: 'NCRE',
        total: '30.00',
        borrador: { ...filaDte().borrador, documentoAfectadoId: 'x' },
      }),
      filaDte({ id: 'c', estadoSat: 'anulado' }),
      filaDte({ id: 'd', propuesta: propuesta({ conceptoDeIngresoId: null }) }),
    ]);
    expect(resumen).toMatchObject({ marcados: 4, registrables: 3, noSeRegistran: 1, total: '182.00', conFaltantes: 1 });
  });

  it('la frase concuerda en singular y plural', () => {
    const uno = fraseDeLaBarra({ marcados: 1, registrables: 1, noSeRegistran: 0, total: '1.00', conFaltantes: 0 });
    expect(uno).toMatchObject({ marcados: '1 marcado', seRegistran: 'se registrará 1 por', noSeRegistran: '' });
    const varios = fraseDeLaBarra({ marcados: 3, registrables: 2, noSeRegistran: 1, total: '1.00', conFaltantes: 0 });
    expect(varios).toMatchObject({ seRegistran: 'se registrarán 2 por', noSeRegistran: ' (1 no se registra)' });
  });

  it('si ninguno se registra lo dice', () => {
    const frase = fraseDeLaBarra({ marcados: 2, registrables: 0, noSeRegistran: 2, total: '0.00', conFaltantes: 0 });
    expect(frase.conMonto).toBe(false);
    expect(frase.noSeRegistran).toBe(' (ninguno se puede registrar)');
  });
});
