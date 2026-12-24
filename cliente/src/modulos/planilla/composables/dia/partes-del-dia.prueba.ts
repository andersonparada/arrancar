import { describe, expect, it } from 'vitest';
import * as edicion from './edicion-del-dia';
import { CORTE, LIMPIA, RIEGO, pantallaDePrueba } from './pantalla-de-prueba.soporte';
import { partesPosibles } from './partes-del-dia';
import { porId } from './reglas-del-dia';

const EMPAQUE = { ...CORTE, formaDeLaborId: 'empaque', labor: 'Empaque' };
const APARTE = { ...CORTE, formaDeLaborId: 'aparte', labor: 'Aparte', seSumaAlDia: true };
const formas = porId([CORTE, LIMPIA, RIEGO, EMPAQUE, APARTE]);

/** Ana con las labores dadas. */
function conLabores(...labores: (typeof CORTE)[]) {
  const dia = edicion.diaPropuesto({ ...pantallaDePrueba(), tarjetas: [] });
  for (const forma of labores) edicion.tocarEnTarjeta(edicion.agregarTarjeta(dia, forma), 'ana', dia);
  const persona = dia.personas.find((p) => p.ref === 'ana')!;
  const de = (indice: number) =>
    partesPosibles({ dia, persona, tarjeta: dia.tarjetas[indice]!, formas }).map((o) => o.texto);
  return { dia, persona, de };
}

describe('las partes del día que se ofrecen', () => {
  it('con una sola labor no hay nada que partir', () => {
    expect(conLabores(CORTE).de(0)).toEqual([]);
  });

  it('entre dos tareas, medio día o un rato; nunca el día entero, que dejaría sin parte a la otra', () => {
    expect(conLabores(CORTE, EMPAQUE).de(0)).toEqual(['Medio día', 'Un rato']);
  });

  it('en la labor por día no se ofrece «un rato»', () => {
    expect(conLabores(LIMPIA, CORTE).de(0)).toEqual(['Medio día']);
  });

  it('lo elegido en una limita lo que queda para la otra', () => {
    const { dia, de } = conLabores(CORTE, EMPAQUE);
    edicion.elegirParte(dia.tarjetas[0]!.renglones[0]!, 0.5);

    expect(de(1)).toEqual(['Medio día', 'Un rato']);
  });

  it('las horas ocupan su parte: con 4 de 8 horas ya no cabe el día entero en otra', () => {
    const { dia, de } = conLabores(RIEGO, CORTE);
    edicion.escribirEnRenglon(dia, dia.tarjetas[0]!.renglones[0]!, { horas: '4' });

    expect(de(0)).toEqual([]);
    expect(de(1)).toEqual(['Medio día', 'Un rato']);
  });

  it('lo que se paga aparte no se parte ni cuenta', () => {
    const { de } = conLabores(CORTE, APARTE);

    expect(de(0)).toEqual([]);
    expect(de(1)).toEqual([]);
  });

  it('al quitarlo de una labor, lo elegido a mano se olvida', () => {
    const { dia } = conLabores(CORTE, EMPAQUE);
    edicion.elegirParte(dia.tarjetas[0]!.renglones[0]!, 0.25);

    edicion.tocarEnTarjeta(dia.tarjetas[1]!, 'ana', dia);

    expect(dia.tarjetas[0]!.renglones[0]!.parte).toBeNull();
  });
});
