import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';

const entorno = usarEntornoApi();

describe('cabecera Permissions-Policy', () => {
  it.each(['/api/salud', '/', '/api/no-existe'])(
    '%s permite ubicación, pantalla y cámara solo a la app',
    async (url) => {
      const respuesta = await entorno.app.inject({ method: 'GET', url });
      const politica = respuesta.headers['permissions-policy'];

      expect(politica).toContain('geolocation=(self)');
      expect(politica).toContain('screen-wake-lock=(self)');
      expect(politica).toContain('camera=(self)');
      expect(politica).toContain('microphone=()');
    },
  );
});
