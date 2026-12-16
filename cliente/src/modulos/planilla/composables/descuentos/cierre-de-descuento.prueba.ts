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

  it('la ayuda de terminar con saldo no promete que el IGSS y el ISR ya quedaron registrados', () => {
    const ayuda = ayudaDelCierre('terminar', 'anticipo');
    expect(ayuda).toContain('puede ser salario afecto a IGSS e ISR');
    expect(ayuda).toContain('el sistema todavía no lo agrega a la planilla');
    expect(ayuda).toContain('pídale a su contador');
    expect(ayuda).toContain('primero descuente el saldo en la liquidación');
    expect(ayuda).toContain('dar de baja la cuenta por cobrar a mano');
    expect(ayuda).not.toContain('se registra como ingreso');
  });

  it('terminar un embargo o un préstamo de tercero da el ejemplo del juzgado', () => {
    expect(ayudaDelCierre('terminar', 'embargo_comun')).toContain('el juzgado levantó la orden');
    expect(ayudaDelCierre('terminar', 'prestamo_de_tercero')).toContain('acreedor informó');
  });

  it('anular conserva su ayuda', () => {
    expect(ayudaDelCierre('anular', 'anticipo')).toContain('por error');
  });
});
