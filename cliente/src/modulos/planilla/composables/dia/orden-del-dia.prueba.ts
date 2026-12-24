import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { contenidoDelDia } from './envio-del-dia';
import { CORTE, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { porId } from './reglas-del-dia';

describe('el orden en que viajan', () => {
  it('personas y renglones van por nombre, aunque se hayan tocado en otro orden', () => {
    const dia = edicion.diaPropuesto(pantallaDePrueba());
    dia.personas.reverse();
    dia.tarjetas[0]!.renglones.reverse();

    const { personas, tarjetas } = contenidoDelDia({ dia, formas: porId([CORTE]) });

    expect(personas.map((p) => p.ref)).toEqual(['ana', 'beto']);
    expect(tarjetas[0]!.renglones.map((r) => r.persona)).toEqual(['ana', 'beto']);
  });
});
