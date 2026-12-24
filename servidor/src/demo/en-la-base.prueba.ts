import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from './calendario.js';
import { cargarEnLaBase, comprobarLaBase, construirAplicacionDeDemo } from './en-la-base.js';
import { BarreraDeDemo } from './entorno.js';

/** Aquí la configuración leída es la de las pruebas, no la de la demo: nada de esto puede seguir. */
describe('lo que necesita la aplicación ya configurada', () => {
  it.each([
    ['cargar', () => cargarEnLaBase('x'.repeat(12), calendarioDeLaDemo('2026-12-21', '2026-12-21'))],
    ['comprobar', () => comprobarLaBase('x'.repeat(12), calendarioDeLaDemo('2026-12-21', '2026-12-21'))],
    ['servir', () => construirAplicacionDeDemo()],
  ])('%s se niega si no quedó apuntando a la base de la demo', async (_orden, entrada) => {
    await expect(entrada()).rejects.toThrow(BarreraDeDemo);
  });
});
