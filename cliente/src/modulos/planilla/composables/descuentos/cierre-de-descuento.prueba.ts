import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { ayudaDelCierre, cierreAbierto, erroresDelCierre, pideCausa } from './cierre-de-descuento';

describe('ayudaDelCierre', () => {
  it('terminar un anticipo o una deuda con el patrono explica que es perdonar y manda al abono', () => {
    for (const clase of ['anticipo', 'deuda_con_el_patrono'] as const) {
      const ayuda = ayudaDelCierre('terminar', clase);
      expect(ayuda).toContain('perdonar');
      expect(ayuda).toContain('«Abonos»');
      expect(ayuda).not.toContain('pagó el saldo por otro medio');
    }
  });

  it('la ayuda manda descontar primero en la liquidación y usar «Abonos» si hubo devolución', () => {
    const ayuda = ayudaDelCierre('terminar', 'anticipo');
    expect(ayuda).toContain('«Abonos»');
    expect(ayuda).toContain('primero descuente el saldo en la liquidación');
    expect(ayuda).not.toContain('disponible próximamente');
  });

  it('terminar un embargo o un préstamo de tercero da el ejemplo del juzgado', () => {
    expect(ayudaDelCierre('terminar', 'embargo_comun')).toContain('el juzgado levantó la orden');
    expect(ayudaDelCierre('terminar', 'prestamo_de_tercero')).toContain('acreedor informó');
  });

  it('anular conserva su ayuda', () => {
    expect(ayudaDelCierre('anular', 'anticipo')).toContain('por error');
  });
});

describe('la causa al anular una deuda', () => {
  const deuda = { clase: 'deuda_con_el_patrono' } as Descuento;
  const motivo = 'Se anotó en otra persona';

  it('solo se pide al anular una deuda con el patrono y no viene elegida', () => {
    expect(pideCausa(cierreAbierto('anular', deuda, { persona: '' }))).toBe(true);
    expect(pideCausa(cierreAbierto('terminar', deuda, { persona: '' }))).toBe(false);
    expect(cierreAbierto('anular', deuda, { persona: '' }).causa).toBeNull();
    expect(erroresDelCierre({ ...cierreAbierto('anular', deuda, { persona: '' }), motivo })).toHaveProperty('causa');
  });

  it('con la causa elegida no hay errores', () => {
    const edicion = {
      ...cierreAbierto('anular', deuda, { persona: '' }),
      motivo,
      causa: 'registro_por_error' as const,
    };

    expect(erroresDelCierre(edicion)).toEqual({});
  });
});

describe('terminar un embargo', () => {
  const embargo = { clase: 'embargo_comun' } as Descuento;
  const motivo = 'El juzgado levantó la orden';

  it('pide siempre la resolución; anular no', () => {
    const terminar = { ...cierreAbierto('terminar', embargo, { persona: '' }), motivo };

    expect(erroresDelCierre(terminar)).toHaveProperty('resolucionId');
    expect(erroresDelCierre({ ...terminar, resolucionId: 'r1' })).toEqual({});
    expect(erroresDelCierre({ ...terminar, accion: 'anular' })).toEqual({});
  });
});

describe('terminar por error de registro', () => {
  it('no pide resolución', () => {
    const embargo = { clase: 'embargo_comun' } as Descuento;
    const cierre = cierreAbierto('terminar', embargo, { persona: '' });
    const motivo = 'Se registró dos veces la orden';

    expect(erroresDelCierre({ ...cierre, motivo, porErrorDeRegistro: true, noEraPension: true })).toEqual({});
  });
});
