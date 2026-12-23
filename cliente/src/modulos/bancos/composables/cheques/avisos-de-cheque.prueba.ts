import { describe, expect, it } from 'vitest';
import type { LigaDeMovimiento } from '../../servicios/movimientos.api';
import { avisosDeCheque, motivoSinCasilla, type ChequeLigado } from './avisos-de-cheque';

const acceso = { moduloActivo: () => true, puede: () => true };
const apagado = { moduloActivo: () => false, puede: () => true };

const liga = (cambios: Partial<LigaDeMovimiento>): LigaDeMovimiento => ({
  modulo: 'cultivos',
  clase: 'costos',
  situacion: 'vigente',
  documentos: [],
  ...cambios,
});
const cheque = (cambios: Partial<ChequeLigado> = {}): ChequeLigado => ({
  moduloDeOrigen: null,
  puedeAnular: false,
  ligas: [],
  estado: 'emitido',
  ...cambios,
});
const dePlanilla = cheque({ moduloDeOrigen: 'planilla', ligas: [liga({ modulo: 'planilla', clase: 'origen' })] });

describe('avisos de un cheque ligado', () => {
  it('con costos asignados dice cómo anularlo', () => {
    expect(avisosDeCheque(cheque({ ligas: [liga({})] }), acceso)).toEqual([
      'Tiene costos asignados en Cultivos. Para anularlo, anule primero la asignación.',
    ]);
  });

  it('con costos ya anulados dice que no se blanquea', () => {
    const conAnulados = cheque({ puedeAnular: true, ligas: [liga({ situacion: 'anulada' })] });
    expect(avisosDeCheque(conAnulados, acceso)).toEqual([
      'Tuvo costos asignados en Cultivos, hoy anulados: se puede anular, pero no blanquear.',
    ]);
  });

  it('lo que generó otro módulo se anula desde él', () => {
    expect(avisosDeCheque(dePlanilla, acceso)).toEqual([
      'Lo generó Planilla: aquí no se cambia; se anula desde Planilla.',
    ]);
  });

  it('con el módulo apagado pide a soporte, en un solo aviso', () => {
    expect(avisosDeCheque(dePlanilla, apagado)).toEqual([
      'Lo generó Planilla, que hoy no está activo. Para cambiarlo, pida a soporte que lo active. Después anúlelo desde Planilla.',
    ]);
    expect(avisosDeCheque(cheque({ moduloDeOrigen: 'cuentas-por-pagar' }), apagado)).toEqual([
      'Para cambiar este cheque, pida a soporte que active Cuentas por pagar: lo generó ese módulo.',
    ]);
  });

  it('lo ya cobrado no manda a anular en su módulo', () => {
    const cobrado = cheque({
      ligas: [liga({ modulo: 'cuentas-por-pagar', clase: 'origen', situacion: 'cobrado', caso: 'pago_cobrado' })],
    });
    expect(avisosDeCheque(cobrado, acceso)).toEqual([
      'Ya está marcado en una conciliación: su pago de Cuentas por pagar no se anula. Si la marca es un error, desmárquelo en la conciliación; si solo se equivocó de factura, use «Reaplicar».',
    ]);
  });

  it('un cheque anulado no lleva avisos', () => {
    expect(avisosDeCheque(cheque({ estado: 'anulado', ligas: [liga({})] }), acceso)).toEqual([]);
  });

  it('en caducos solo explica los que van sin casilla, y siempre con un motivo', () => {
    expect(motivoSinCasilla(cheque({ puedeAnular: true }), acceso)).toBeNull();
    expect(motivoSinCasilla(cheque(), acceso)).toBe('No se puede anular desde aquí.');
    expect(motivoSinCasilla(dePlanilla, acceso)).toContain('se anula desde Planilla');
  });
});
