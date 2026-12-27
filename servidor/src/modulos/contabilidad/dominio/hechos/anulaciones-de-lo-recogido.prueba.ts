import { describe, expect, it } from 'vitest';
import {
  claseDeLaAnulacion,
  diaDeLaAnulacion,
  EVENTOS_DE_ANULACION,
  loCuidaSuModulo,
} from './anulaciones-de-lo-recogido.js';
import { catalogoDeReglasDeContabilizacion } from './reglas-de-contabilizacion.js';
import { ReglaDeVentasSinRegla } from './reglas/ventas-sin-regla.js';

/** Cómo se llaman los eventos que cancelan o corrigen: una regla nueva de ellos tiene que entrar en la lista. */
const DESHACE = /_(anulad[oa]s?|eliminad[oa]|corregid[oa]|quitad[oa]|reabiert[oa])$/;

const catalogo = catalogoDeReglasDeContabilizacion();
const { nombres } = catalogo;

/** Lo que todavía no tiene regla no cancela nada: solo queda a la vista. */
const sinRegla = (nombre: string) => catalogo.de(nombre) instanceof ReglaDeVentasSinRegla;

describe('los eventos de anulación que un rearme vuelve a evaluar', () => {
  it('incluye toda regla del catálogo que cancela o corrige', () => {
    const faltan = nombres.filter(
      (nombre) =>
        DESHACE.test(nombre) && !sinRegla(nombre) && !loCuidaSuModulo(nombre) && !EVENTOS_DE_ANULACION.includes(nombre),
    );

    expect(faltan).toEqual([]);
  });

  it('no nombra eventos sin regla', () => {
    expect(EVENTOS_DE_ANULACION.filter((nombre) => !nombres.includes(nombre))).toEqual([]);
  });
});

describe('el deterioro anulado', () => {
  const anulado = {
    ...{ id: 'e', nombre: 'inventarios.deterioro_anulado', version: 2, datos: {} },
    ocurridoEn: new Date('2026-03-10T18:00:00Z'),
  };

  it('el módulo lo olvida y cuenta el día en que se anuló, no el del deterioro', () => {
    expect(claseDeLaAnulacion(anulado)).toBe('retroactiva');
    expect(diaDeLaAnulacion(anulado, '2026-01-31')).toBe('2026-03-10');
  });
});
