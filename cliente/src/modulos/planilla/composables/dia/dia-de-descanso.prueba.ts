import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import AsistenciaDelDia from '../../componentes/dia/AsistenciaDelDia.vue';
import * as edicion from './edicion-del-dia';
import { CORTE, LIMPIA, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { causaDe, porId, sinCausa } from './reglas-del-dia';
import { textoDeLaBarra } from './textos-del-dia';

const formas = porId([CORTE, LIMPIA]);

/** Como la manda el servidor el 25 de diciembre: nadie marcado y todos con su asueto. */
const enAsueto = () => {
  const pantalla = pantallaDePrueba();
  pantalla.personas = pantalla.personas.map((p) => ({ ...p, presente: false, descanso: 'si', asueto: 'Navidad' }));
  return edicion.diaPropuesto(pantalla);
};

const pintar = (dia: edicion.DiaEnEdicion) =>
  renderToString(
    createSSRApp({
      render: () => h(AsistenciaDelDia, { modelValue: dia, formas, fecha: '2026-12-25' }),
    }),
  );

describe('el día de asueto o descanso', () => {
  it('abre sin nadie marcado, con las labores sin gente, y lo avisa antes de marcar', async () => {
    const dia = enAsueto();
    expect(edicion.presentes(dia)).toEqual([]);
    expect(dia.tarjetas[0]!.renglones).toEqual([]);

    const html = await pintar(dia);

    expect(html).toContain('Viernes 25: asueto (Navidad). Marque solo a quienes vinieron a trabajar.');
    expect(html.indexOf('Viernes 25')).toBeLessThan(html.indexOf('¿Quién vino?'));
    expect(html).toContain('Marcar a todos');
  });

  it('la barra dice cuántos no quedan anotados', () => {
    const dia = enAsueto();
    edicion.marcar(dia, dia.personas[0]!, 'presente');

    expect(textoDeLaBarra(dia, null).texto).toBe('1 vino. 3 sin marcar: no quedan anotados.');
  });

  it('el medio día de un día libre no pregunta por qué: es «así se acordó»', () => {
    const dia = enAsueto();
    edicion.ponerMedioDia(dia, dia.personas[0]!, true);

    expect(causaDe(dia, dia.personas[0]!)).toBe('acordado');
    expect(sinCausa(dia, formas)).toEqual([]);
  });

  it('en un día corriente la barra compara como siempre', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());

    expect(textoDeLaBarra(dia, null).texto).not.toContain('sin marcar');
  });
});
