import { describe, expect, it } from 'vitest';
import {
  decisionesDe,
  exigirDebitoATiempo,
  NoSePuedeEmitirOtraNota,
  rebajaSinResolver,
  sePuedeEmitirOtra,
  type HechosDeNotaRechazada,
} from './nota-rechazada-por-la-sat.js';

const REBAJA: HechosDeNotaRechazada = {
  ...{ origen: 'nota_de_venta', tipoDte: 'NCRE', decision: null },
  ...{ sinRebajar: true, enTramite: false, reemplazada: false },
};

describe('lo que se decide de una nota que la SAT rechazó', () => {
  it('cada clase de nota ofrece lo suyo y la devolución, solo mantener', () => {
    expect(decisionesDe(REBAJA)).toEqual(['mantener', 'volver_a_cobrar']);
    expect(decisionesDe({ ...REBAJA, tipoDte: 'NDEB' })).toEqual(['mantener', 'sin_efecto']);
    expect(decisionesDe({ ...REBAJA, origen: 'devolucion' })).toEqual(['mantener']);
  });

  it('lo mantenido todavía se puede deshacer; lo demás ya no se toca', () => {
    expect(decisionesDe({ ...REBAJA, decision: 'mantener' })).toEqual(['volver_a_cobrar']);
    expect(decisionesDe({ ...REBAJA, decision: 'volver_a_cobrar' })).toEqual([]);
    expect(decisionesDe({ ...REBAJA, enTramite: true })).toEqual([]);
    expect(decisionesDe({ ...REBAJA, reemplazada: true })).toEqual([]);
  });

  it('la de crédito se vuelve a emitir cuando ya dejó de rebajar; la de débito, siempre', () => {
    expect(sePuedeEmitirOtra(REBAJA)).toBe(true);
    expect(sePuedeEmitirOtra({ ...REBAJA, sinRebajar: false })).toBe(false);
    expect(sePuedeEmitirOtra({ ...REBAJA, tipoDte: 'NDEB', sinRebajar: false })).toBe(true);
  });

  it('la rebaja sin otra nota ni cobro queda pendiente; la de débito y la devolución, no', () => {
    expect(rebajaSinResolver({ ...REBAJA, decision: 'mantener' })).toBe(true);
    expect(rebajaSinResolver({ ...REBAJA, reemplazada: true })).toBe(false);
    expect(rebajaSinResolver({ ...REBAJA, tipoDte: 'NDEB' })).toBe(false);
    expect(rebajaSinResolver({ ...REBAJA, origen: 'devolucion' })).toBe(false);
  });

  it('pasados dos meses de la factura el débito ya no sale con nota', () => {
    expect(() => exigirDebitoATiempo('2026-10-15', '2026-12-15')).not.toThrow();
    expect(() => exigirDebitoATiempo('2026-10-15', '2026-12-16')).toThrow(NoSePuedeEmitirOtraNota);
  });
});
