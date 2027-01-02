import { describe, expect, it } from 'vitest';
import { avisosDelDineroMovido, quetzales } from './avisos-del-dinero-guardado.js';
import { cuentaElGuardado, decidirElEfectivo, type EfectivoPorDecidir } from './efectivo-guardado.js';

const caso = (cambios: Partial<EfectivoPorDecidir> = {}, lleva = true, cajas = false): EfectivoPorDecidir => ({
  sentido: 'pago',
  origen: null,
  fecha: '2027-01-11',
  fechaDeInicio: '2027-01-01',
  fechaDeInicioContable: null,
  estado: { llevaDineroGuardado: lleva, conCajasDeTurno: cajas, antesDelPrimerConteo: false },
  ...cambios,
});

describe('si el efectivo de un pago mueve el dinero guardado', () => {
  it('lo mueve en la empresa que lo lleva, y no antes de empezar en Arrancar', () => {
    expect(decidirElEfectivo(caso()).mueve).toBe(true);
    expect(decidirElEfectivo(caso({}, false)).mueve).toBe(false);
    expect(decidirElEfectivo(caso({ fecha: '2026-12-31' }))).toEqual({ mueve: false, avisos: [] });
  });

  it('lo de antes de la contabilidad, si empezó después que la empresa, no mueve nada y lo dice', () => {
    const tarde = { fechaDeInicioContable: '2027-01-12' };

    expect(decidirElEfectivo(caso(tarde))).toMatchObject({
      mueve: false,
      avisos: [expect.stringContaining('Se pagó antes')],
    });
    expect(decidirElEfectivo(caso({ ...tarde, sentido: 'devolucion' })).mueve).toBe(false);
    expect(decidirElEfectivo(caso({ ...tarde, fecha: '2027-01-12' })).mueve).toBe(true);
  });

  it('las preguntas del pago cuentan los inicios igual que al guardar', () => {
    const tarde = { fechaDeInicioContable: '2027-01-12' };

    expect(cuentaElGuardado(caso())).toBe(true);
    expect(cuentaElGuardado(caso({ fecha: '2026-12-31' }))).toBe(false);
    expect(cuentaElGuardado(caso(tarde))).toBe(false);
    expect(cuentaElGuardado(caso({ ...tarde, fecha: '2027-01-12' }))).toBe(true);
    expect(cuentaElGuardado(caso({}, false))).toBe(false);
  });

  it('con cajas de turno además, hay que decir de dónde salió', () => {
    expect(() => decidirElEfectivo(caso({}, true, true))).toThrow('de dónde salió');
    expect(decidirElEfectivo(caso({ origen: 'guardado' }, true, true)).mueve).toBe(true);
    expect(decidirElEfectivo(caso({ origen: 'turno' }, true, true))).toEqual({
      mueve: false,
      avisos: ['Anótelo también en ese turno.'],
    });
  });

  it('una devolución entra sin preguntar', () => {
    expect(decidirElEfectivo(caso({ sentido: 'devolucion' }, true, true)).mueve).toBe(true);
    expect(decidirElEfectivo(caso({ sentido: 'devolucion' }, false)).mueve).toBe(false);
  });

  it('escribe el monto con miles y la fecha de hoy cuando el día ya se contó', () => {
    expect(quetzales(1_234_500)).toBe('Q12,345.00');
    const movido = { causa: 'mes_cerrado' as const, faltanteAjustado: false, avisos: [] };

    const avisos = avisosDelDineroMovido({ sentido: 'pago', fecha: '2027-01-29', montoCentavos: 100, movido });

    expect(avisos).toEqual([
      'Ese mes ya está cerrado. La factura queda pagada el 29 de enero y la salida, con fecha de hoy.',
    ]);
  });
});
