import { describe, expect, it } from 'vitest';
import { ExistenciaNegativa } from './errores.js';

describe('la existencia que no alcanza', () => {
  it('dice qué artículo, cuánto falta, cuándo y qué hacer', () => {
    const error = new ExistenciaNegativa('2026-12-31', 205_000n).paraElArticulo('a1', {
      nombre: 'Leche',
      unidad: 'Litro',
    });

    expect(error.message).toBe(
      'No alcanza la existencia de «Leche»: el 31/12/2026 faltan 20.5 (Litro). Anote primero lo que entró o corrija ' +
        'la cantidad.',
    );
    expect(error.detalles).toMatchObject({ articuloId: 'a1', faltante: '205000', fecha: '2026-12-31' });
  });

  it('sin saber el artículo habla de la existencia y la fecha', () => {
    expect(new ExistenciaNegativa('2026-12-31', 1n).paraElArticulo('a1').message).toBe(
      'La existencia quedaría negativa el 2026-12-31.',
    );
  });
});
