import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import ListaDeAyuda from '@/modulos/core/componentes/ListaDeAyuda.vue';
import type { AyudaEnLista } from '@/modulos/core/utilidades/ayuda-de-apertura-por-regularizar';
import { AYUDA_DE_ROL, avisoDeLaCuentaAnterior } from './ayudas-de-enlaces';

describe('la ayuda de los costos escritos a mano (AY-14)', () => {
  const ayuda = AYUDA_DE_ROL.costos_manuales_de_activos as AyudaEnLista;
  const pintar = () => renderToString(createSSRApp({ render: () => h(ListaDeAyuda, { ayuda }) }));

  it('se lee como lista, con el caso de enero y sus dos partidas', async () => {
    const html = await pintar();

    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html).toContain('Costo de diciembre registrado en enero, con diciembre abierto');
    expect(html).toContain('el 31 de diciembre, Debe la cuenta del activo');
    expect(html).toContain('el 1 de enero');
  });

  it('no cita la ley ni la norma', async () => {
    expect(await pintar()).not.toMatch(/artículo|\bart\.|párrafo|sección/i);
  });
});

describe('al cambiar una cuenta del activo', () => {
  const cuenta = { codigo: '1.5', nombre: 'Vehículos' };

  it.each(['activo_fijo', 'depreciacion_acumulada', 'construcciones_en_curso'])(
    'en %s pide trasladar el saldo',
    (rol) => {
      expect(avisoDeLaCuentaAnterior(rol, cuenta)).toContain(
        'saldo de los activos que usaban este enlace, traslade esa parte',
      );
    },
  );
});
