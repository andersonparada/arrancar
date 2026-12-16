import { describe, expect, it } from 'vitest';
import { ayudaDelCierre } from './cierre-de-descuento';

describe('ayudaDelCierre', () => {
  it('terminar un anticipo o una deuda con el patrono explica que es perdonar y manda al abono', () => {
    for (const clase of ['anticipo', 'deuda_con_el_patrono'] as const) {
      const ayuda = ayudaDelCierre('terminar', clase);
      expect(ayuda).toContain('perdonar');
      expect(ayuda).toContain('abono');
      expect(ayuda).not.toContain('pagó el saldo por otro medio');
    }
  });

  it('terminar un embargo o un préstamo de tercero da el ejemplo del juzgado', () => {
    expect(ayudaDelCierre('terminar', 'embargo_comun')).toContain('el juzgado levantó la orden');
    expect(ayudaDelCierre('terminar', 'prestamo_de_tercero')).toContain('acreedor informó');
  });

  it('anular conserva su ayuda', () => {
    expect(ayudaDelCierre('anular', 'anticipo')).toContain('por error');
  });
});
