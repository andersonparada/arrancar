import { describe, expect, it } from 'vitest';
import { ResponderLlavesDeEnlaceDeCultivos } from './responder-llaves-de-enlace.js';

describe('ResponderLlavesDeEnlaceDeCultivos', () => {
  const responder = new ResponderLlavesDeEnlaceDeCultivos();

  it('ofrece las dos llaves de las pérdidas agrícolas', () => {
    expect(responder.ejecutar({ rol: 'perdidas_agricolas' })?.map(({ llave }) => llave)).toEqual([
      'con_acta',
      'sin_acta',
    ]);
  });

  it('de los demás roles no dice nada', () => {
    expect(responder.ejecutar({ rol: 'cultivos_en_proceso' })).toBeNull();
    expect(responder.ejecutar({ rol: 'cuenta_bancaria' })).toBeNull();
  });
});
