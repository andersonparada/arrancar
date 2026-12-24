import { describe, expect, it } from 'vitest';
import { lineaDeAjusteNueva } from './edicion-de-ajuste';
import { anotarReferencia } from './referencia-de-costo';

const sobrante = () => ({
  ...lineaDeAjusteNueva(),
  articuloId: 'a',
  tipo: 'sobrante' as const,
  causa: 'sobrante' as const,
  costoTotal: '5',
});

describe('el costo de un sobrante (3C4)', () => {
  it('con referencia no se pide y lo escrito se borra', async () => {
    const linea = sobrante();

    await anotarReferencia(linea, '2026-03-05', async () => ({ hayReferencia: true }));

    expect(linea).toMatchObject({ referenciaDeCosto: 'hay', costoTotal: '' });
  });

  it('sin referencia, o si no se puede saber, se pide', async () => {
    const [sin, caida] = [sobrante(), sobrante()];

    await anotarReferencia(sin, '2026-03-05', async () => ({ hayReferencia: false }));
    await anotarReferencia(caida, '2026-03-05', () => Promise.reject(new Error('sin red')));

    expect(sin).toMatchObject({ referenciaDeCosto: 'no_hay', costoTotal: '5' });
    expect(caida.referenciaDeCosto).toBe('no_hay');
  });

  it('otra causa no pregunta nada', async () => {
    const linea = { ...sobrante(), causa: 'error_de_registro' as const };

    await anotarReferencia(linea, '2026-03-05', () => Promise.reject(new Error('no debe llamar')));

    expect(linea.referenciaDeCosto).toBeUndefined();
  });

  it('la respuesta tardía de una fecha anterior no pisa la de la fecha nueva', async () => {
    const linea = sobrante();
    let responderVieja = (_: { hayReferencia: boolean }): void => undefined;
    const vieja = anotarReferencia(linea, '2026-03-05', () => new Promise((listo) => (responderVieja = listo)));

    await anotarReferencia(linea, '2026-01-05', async () => ({ hayReferencia: false }));
    responderVieja({ hayReferencia: true });
    await vieja;

    expect(linea).toMatchObject({ referenciaDeCosto: 'no_hay', costoTotal: '5' });
  });
});
