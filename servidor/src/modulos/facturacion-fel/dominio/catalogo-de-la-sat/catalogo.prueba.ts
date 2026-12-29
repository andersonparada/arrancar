import { describe, expect, it } from 'vitest';
import { faltaPorConfirmar } from './catalogo.js';
import { porConfirmar, vigenteEl, type DatoDeLaSat } from './dato.js';
import { CATALOGO_DE_FRASES } from './frases.js';
import { NUCLEO_DEL_CATALOGO } from './nucleo.js';
import { CATALOGO_DE_TIPOS, TIPOS_DE_DTE_EMITIBLES, TIPOS_DE_DTE_NO_EMITIBLES } from './tipos-de-dte.js';

const TODO = [...Object.values(CATALOGO_DE_TIPOS), ...CATALOGO_DE_FRASES.values()];

function seCruzan(a: DatoDeLaSat, b: DatoDeLaSat): boolean {
  const desde = (d: DatoDeLaSat) => d.vigenteDesde ?? '0000-01-01';
  const hasta = (d: DatoDeLaSat) => d.vigenteHasta ?? '9999-12-31';
  return desde(a) <= hasta(b) && desde(b) <= hasta(a);
}

describe('catálogo de la SAT', () => {
  it('cada dato dice su fuente y ninguno tiene dos versiones para la misma fecha', () => {
    for (const versiones of TODO) {
      expect(versiones.every((dato) => dato.fuente.length > 0)).toBe(true);
      const cruces = versiones.filter((a, i) => versiones.slice(i + 1).some((b) => seCruzan(a, b)));
      expect(cruces).toEqual([]);
    }
  });

  it('elige la versión vigente en la fecha, con los dos extremos incluidos', () => {
    const vieja = { ...porConfirmar('x'), vigenteHasta: '2026-06-30' };
    const nueva = { ...porConfirmar('y'), vigenteDesde: '2026-07-01' };

    expect(vigenteEl([vieja, nueva], '2026-06-30')).toBe(vieja);
    expect(vigenteEl([vieja, nueva], '2026-07-01')).toBe(nueva);
    expect(vigenteEl([nueva], '2026-06-30')).toBeNull();
  });

  it('mientras algo esté por confirmar, frena la operación y lo enumera', () => {
    const falta = faltaPorConfirmar({
      tipos: ['FACT'],
      frases: [
        { tipo: 1, escenario: 1 },
        { tipo: 1, escenario: 1 },
      ],
      dia: '2027-01-04',
    });

    expect(falta).toEqual([...NUCLEO_DEL_CATALOGO.map((dato) => dato.nombre), 'el tipo FACT', 'la frase 1-1']);
  });

  it('tiene todos los tipos emitibles y ninguno de los que no se emiten', () => {
    expect(Object.keys(CATALOGO_DE_TIPOS).sort()).toEqual([...TIPOS_DE_DTE_EMITIBLES].sort());
    for (const tipo of TIPOS_DE_DTE_NO_EMITIBLES) expect(Object.keys(CATALOGO_DE_TIPOS)).not.toContain(tipo);
  });
});
