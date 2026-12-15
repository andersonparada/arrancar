import { describe, expect, it } from 'vitest';
import type { InformacionDeConcepto } from './conceptos-de-puesto.js';
import { motivoDeNoAsignar } from './conceptos-de-condicion.js';

const concepto = (naturaleza: InformacionDeConcepto['naturaleza']): InformacionDeConcepto => ({
  id: 'c',
  codigo: 'X',
  nombre: 'X',
  tipo: 'ingreso',
  naturaleza,
  formaDeCalculo: 'monto_fijo',
  claveDeSistema: null,
  activo: true,
});

describe('motivoDeNoAsignar', () => {
  it.each(['aguinaldo', 'bono_14'] as const)(
    'no asigna %s nuevo a una condición (se paga por período de prestación) pero deja guardar la que ya lo tenía',
    (n) => {
      expect(motivoDeNoAsignar(concepto(n), false)).toContain('período de prestación');
      expect(motivoDeNoAsignar(concepto(n), true)).toBeNull();
    },
  );

  it('admite un concepto común', () => {
    expect(motivoDeNoAsignar(concepto('bonificacion_incentivo'), false)).toBeNull();
  });
});
