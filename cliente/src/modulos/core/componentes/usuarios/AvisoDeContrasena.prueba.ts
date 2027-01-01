import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { AvisoDeLaCuenta } from '../../servicios/avisos-de-la-cuenta.api';
import AvisoDeContrasena from './AvisoDeContrasena.vue';

const aviso = {
  id: '1',
  suceso: 'fin_del_alta',
  sobre: 'Marta López (martalopez)',
  ocurridoEn: '2027-01-01T16:15:00Z',
  entendidoEn: null,
} as AvisoDeLaCuenta;

async function textoDe(cambios: Partial<AvisoDeLaCuenta>, hayOtrosUsuarios = false): Promise<string> {
  const pinia = createPinia();
  setActivePinia(pinia);
  const app = createSSRApp(AvisoDeContrasena, { aviso: { ...aviso, ...cambios }, hayOtrosUsuarios });
  const html = await renderToString(app.use(pinia));
  return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
}

describe('el aviso de la contraseña', () => {
  it('sin otros usuarios no habla de «los demás»', async () => {
    expect(await textoDe({})).not.toContain('demás usuarios');
    expect(await textoDe({}, true)).toContain('demás usuarios');
  });

  it('ya visto dice quién, cuándo y qué hacer si no fue usted', async () => {
    const texto = await textoDe({ entendidoEn: '2027-01-01T17:00:00Z' });

    expect(texto).toContain('La contraseña de Marta López (martalopez) se cambió el 01/01/2027 a las 10:15');
    expect(texto).toContain('al terminar el alta. Ya se marcó como visto.');
    expect(texto).toContain('cambie su contraseña y avise a soporte');
  });
});
