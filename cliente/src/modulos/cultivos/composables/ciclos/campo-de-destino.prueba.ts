import { describe, expect, it } from 'vitest';
import { modoDelDestino } from './campo-de-destino';

describe('campo «Destino» del ciclo', () => {
  it('sale en el cultivo con productos ligados a un destino, sea cual sea su clase', () => {
    expect(modoDelDestino({ id: 'maiz', clase: 'anual' }, ['maiz'])).toBe('campo');
    expect(modoDelDestino({ id: 'cana', clase: 'semipermanente' }, ['cana'])).toBe('campo');
  });

  it('en los demás anuales queda tras un enlace y en los que no son anuales no sale', () => {
    expect(modoDelDestino({ id: 'tabaco', clase: 'anual' }, ['maiz'])).toBe('enlace');
    expect(modoDelDestino({ id: 'cafe', clase: 'permanente' }, [])).toBe('oculto');
    expect(modoDelDestino(undefined, ['maiz'])).toBe('oculto');
  });
});
