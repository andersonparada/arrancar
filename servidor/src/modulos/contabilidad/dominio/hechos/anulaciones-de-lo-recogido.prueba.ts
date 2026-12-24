import { describe, expect, it } from 'vitest';
import { EVENTOS_DE_ANULACION, loCuidaSuModulo } from './anulaciones-de-lo-recogido.js';
import { catalogoDeReglasDeContabilizacion } from './reglas-de-contabilizacion.js';

/** Cómo se llaman los eventos que cancelan o corrigen: una regla nueva de ellos tiene que entrar en la lista. */
const DESHACE = /_(anulad[oa]s?|eliminad[oa]|corregid[oa]|quitad[oa]|reabiert[oa])$/;

const { nombres } = catalogoDeReglasDeContabilizacion();

describe('los eventos de anulación que un rearme vuelve a evaluar', () => {
  it('incluye toda regla del catálogo que cancela o corrige', () => {
    const faltan = nombres.filter(
      (nombre) => DESHACE.test(nombre) && !loCuidaSuModulo(nombre) && !EVENTOS_DE_ANULACION.includes(nombre),
    );

    expect(faltan).toEqual([]);
  });

  it('no nombra eventos sin regla', () => {
    expect(EVENTOS_DE_ANULACION.filter((nombre) => !nombres.includes(nombre))).toEqual([]);
  });
});
