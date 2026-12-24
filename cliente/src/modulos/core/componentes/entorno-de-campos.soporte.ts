import type { Environment } from 'vitest/runtime';

/**
 * Node, pero compilando los `.vue` como para el navegador (no para el servidor): así `campo.soporte.ts` puede montar
 * un campo de verdad sin instalar un DOM.
 */
// eslint-disable-next-line no-restricted-syntax -- Vitest exige la exportación por omisión de un entorno
export default <Environment>{
  name: 'campos',
  viteEnvironment: 'client',
  setup: () => ({ teardown: () => undefined }),
};
