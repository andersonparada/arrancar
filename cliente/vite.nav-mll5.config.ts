import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

export default mergeConfig(
  base,
  defineConfig({ server: { port: 5189, strictPort: true, proxy: { '/api': 'http://localhost:3189' } } }),
);
