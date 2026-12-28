import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import {
  conceptosDePrestacion,
  conPeriodoPropuesto,
  datosDelPago,
  pagoNuevo,
  prestacionDelConcepto,
  problemasDelPago,
} from './edicion-de-pago-de-prestacion';

const concepto = (datos: Partial<Concepto>): Concepto =>
  ({ activo: true, tipo: 'ingreso', formaDeCalculo: 'monto_fijo', ...datos }) as Concepto;

describe('los conceptos que llevan período', () => {
  it('solo los de ingreso, monto fijo, activos y de naturaleza aguinaldo o Bono 14', () => {
    const lista = [
      concepto({ id: 'a', naturaleza: 'aguinaldo' }),
      concepto({ id: 'b', naturaleza: 'bono_14' }),
      concepto({ id: 'c', naturaleza: 'bonificacion' }),
      concepto({ id: 'd', naturaleza: 'aguinaldo', activo: false }),
      concepto({ id: 'e', naturaleza: 'aguinaldo', formaDeCalculo: 'por_dia' }),
    ];
    expect(conceptosDePrestacion(lista).map(({ id }) => id)).toEqual(['a', 'b']);
    expect(prestacionDelConcepto(lista[1])).toBe('bono_14');
    expect(prestacionDelConcepto(lista[2])).toBeNull();
  });
});

describe('el período de la ventana de pago', () => {
  it('se propone según la fecha: aguinaldo de diciembre, el período que cerró el 30 de noviembre', () => {
    const edicion = { ...pagoNuevo('2026-12-15'), conceptoId: 'a' };
    expect(conPeriodoPropuesto(edicion, 'aguinaldo').periodo).toBe('2025-12-01');
  });

  it('en enero propone el período de dos diciembres atrás, y el Bono 14 de julio el del 1 de julio anterior', () => {
    expect(conPeriodoPropuesto(pagoNuevo('2027-01-10'), 'aguinaldo').periodo).toBe('2025-12-01');
    expect(conPeriodoPropuesto(pagoNuevo('2026-07-10'), 'bono_14').periodo).toBe('2025-07-01');
  });

  it('no pisa el período que la persona cambió a mano', () => {
    const edicion = { ...pagoNuevo('2026-12-15'), periodo: '2024-12-01', periodoCambiadoAMano: true };
    expect(conPeriodoPropuesto(edicion, 'aguinaldo').periodo).toBe('2024-12-01');
  });

  it('ya propuesto, devuelve la misma edición: si no, la ventana que la observa no termina nunca', () => {
    const propuesta = conPeriodoPropuesto({ ...pagoNuevo('2026-12-15'), conceptoId: 'a' }, 'aguinaldo');
    expect(conPeriodoPropuesto(propuesta, 'aguinaldo')).toBe(propuesta);
  });

  it('sin concepto de prestación no propone nada', () => {
    expect(conPeriodoPropuesto(pagoNuevo('2026-12-15'), null).periodo).toBe('');
  });
});

describe('lo que se manda del pago', () => {
  const lleno = {
    ...pagoNuevo('2026-12-15'),
    trabajadorId: 't1',
    conceptoId: 'a',
    monto: '1250.50',
    periodo: '2025-12-01',
  };

  it('es un monto con su concepto y el período de la prestación', () => {
    expect(datosDelPago(lleno)).toEqual({
      trabajadorId: 't1',
      fecha: '2026-12-15',
      clase: 'monto',
      conceptoId: 'a',
      monto: '1250.50',
      periodoDePrestacion: '2025-12-01',
      observaciones: null,
    });
    expect(problemasDelPago(lleno, 'aguinaldo')).toEqual({});
  });

  it('pide persona, concepto de prestación, monto y período', () => {
    const problemas = problemasDelPago(pagoNuevo('2026-12-15'), null);
    expect(Object.keys(problemas).sort()).toEqual(['conceptoId', 'monto', 'periodoDePrestacion', 'trabajadorId']);
  });
});
