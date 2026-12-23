import { describe, expect, it } from 'vitest';
import type { InformacionDeConcepto } from './conceptos-de-puesto.js';
import { exigirConceptosAsignables, motivoDeNoAsignar } from './conceptos-de-condicion.js';
import { EmbargoEnLaCondicion } from './errores-de-trabajador.js';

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

describe('embargos en la condición', () => {
  it.each(['embargo_judicial', 'embargo_alimentos'] as const)(
    'rechaza %s por su naturaleza, también si ya estaba',
    (n) => {
      expect(motivoDeNoAsignar({ ...concepto(n), tipo: 'descuento' }, false)).toContain('Descuentos');
      expect(motivoDeNoAsignar({ ...concepto(n), tipo: 'descuento' }, true)).toContain('Descuentos');
    },
  );

  it('exigirConceptosAsignables lanza un error esperado con código propio y sin datos de la orden', () => {
    const embargo = { ...concepto('embargo_judicial'), id: 'e', codigo: 'PROPIO', tipo: 'descuento' as const };
    const asignado = { conceptoId: 'e', valor: '100', cantidad: null, consentimientoEn: null, delPuesto: false };
    const intento = () =>
      exigirConceptosAsignables([asignado], new Map([['e', embargo]]), {
        tieneNit: true,
        actividad: 'agricola',
        previos: new Set(['e']),
      });

    expect(intento).toThrow(EmbargoEnLaCondicion);
    expect(intento).toThrow('Los embargos se registran en Descuentos, con su orden judicial.');
  });
});

describe('horas ordinarias en la condición (PL-DIA: solo nacen del día)', () => {
  const horasOrdinarias = { ...concepto('salario_ordinario'), id: 'h', claveDeSistema: 'hora_ordinaria' };
  const asignar = (cantidad: string | null) => () =>
    exigirConceptosAsignables(
      [{ conceptoId: 'h', valor: '16.0000', cantidad, consentimientoEn: null, delPuesto: false }],
      new Map([['h', horasOrdinarias]]),
      { tieneNit: true, actividad: 'agricola', previos: new Set() },
    );

  it('no se asignan con cantidad fija; su precio por hora sí', () => {
    expect(asignar('8.00')).toThrow('cantidad fija');
    expect(asignar(null)).not.toThrow();
  });
});
