import { describe, expect, it } from 'vitest';
import { ResponderLlavesDeEnlaceDeCultivos } from './responder-llaves-de-enlace.js';

describe('ResponderLlavesDeEnlaceDeCultivos: pérdidas agrícolas', () => {
  const responder = new ResponderLlavesDeEnlaceDeCultivos({
    cultivos: async () => [{ id: 'maiz', nombre: 'Maíz', activo: true }],
    localidades: async () => [],
  });

  it('ofrece las dos llaves de las pérdidas agrícolas', async () => {
    const llaves = await responder.ejecutar({ rol: 'perdidas_agricolas' });
    expect(llaves?.map(({ llave }) => llave)).toEqual(['con_acta', 'sin_acta']);
  });

  it('de los demás roles no dice nada', async () => {
    expect(await responder.ejecutar({ rol: 'cuenta_bancaria' })).toBeNull();
  });
});
