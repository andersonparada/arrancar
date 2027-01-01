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

  it('ya visto dice cuándo se cambió, cuándo se marcó y qué hacer si no fue usted', async () => {
    const texto = await textoDe({ entendidoEn: '2027-01-02T17:00:00Z' });

    expect(texto).toContain('La contraseña de Marta López (martalopez) se cambió el 01/01/2027 a las 10:15');
    expect(texto).toContain('al terminar el alta. Se marcó como visto el 02/01/2027');
    expect(texto).toContain('Si usted no lo marcó');
    expect(texto).toContain('no se le pidió poner una contraseña nueva');
    expect(texto).toContain('a quien le instaló la aplicación');
  });

  it('ya vista la de soporte, lo dice', async () => {
    const texto = await textoDe({ suceso: 'recuperacion', entendidoEn: '2027-01-02T17:00:00Z' });

    expect(texto).toContain(', por soporte. Se marcó como visto el');
    expect(texto).toContain('alguien ya entró');
  });

  it('el fin del alta sin marcar dice qué hacer aunque no haya otros usuarios', async () => {
    const texto = await textoDe({});

    expect(texto).toContain('Si nadie de la empresa hizo este cambio');
    expect(texto).toContain('avise a quien le instaló la aplicación');
  });
});
