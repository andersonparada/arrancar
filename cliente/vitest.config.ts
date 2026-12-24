import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'logica',
          include: ['src/**/*.prueba.ts'],
          exclude: ['src/**/*.campo.prueba.ts'],
          environment: 'node',
        },
      },
      {
        // Las que montan un campo de verdad necesitan los `.vue` compilados como para el navegador.
        extends: true,
        test: {
          name: 'campos',
          include: ['src/**/*.campo.prueba.ts'],
          environment: './src/modulos/core/componentes/entorno-de-campos.soporte.ts',
        },
      },
    ],
  },
});
