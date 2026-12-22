import { describe, expect, it } from 'vitest';
import { ayudaDelCierre } from './cierre-de-descuento';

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
