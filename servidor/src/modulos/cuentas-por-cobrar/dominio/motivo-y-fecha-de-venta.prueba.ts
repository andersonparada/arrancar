import { describe, expect, it } from 'vitest';
import { FechaDeVentaInvalida, MotivoDeControlObligatorio, VentaInvalida } from './errores-de-ventas.js';
import { fechaDeVenta, motivoDeControl, motivoDeRetrofecha } from './motivo-y-fecha-de-venta.js';

describe('motivo de una venta de control', () => {
  it('en una empresa inscrita es obligatorio y no se preselecciona ninguno', () => {
    expect(() => motivoDeControl({ motivo: null, texto: null }, { inscrita: true })).toThrow(
      MotivoDeControlObligatorio,
    );
    expect(motivoDeControl({ motivo: 'contingencia', texto: null }, { inscrita: true })).toEqual({
      motivo: 'contingencia',
      texto: null,
    });
  });

  it('sin inscripción puede faltar', () => {
    expect(motivoDeControl({ motivo: null, texto: 'suelto' }, { inscrita: false })).toEqual({
      motivo: null,
      texto: null,
    });
  });

  it('«otro» exige su detalle y los demás motivos no lo guardan', () => {
    expect(() => motivoDeControl({ motivo: 'otro', texto: '  ' }, { inscrita: true })).toThrow(VentaInvalida);
    expect(() => motivoDeControl({ motivo: 'otro', texto: 'x'.repeat(201) }, { inscrita: true })).toThrow(
      VentaInvalida,
    );
    expect(motivoDeControl({ motivo: 'otro', texto: ' Feria ' }, { inscrita: true }).texto).toBe('Feria');
    expect(motivoDeControl({ motivo: 'pendiente_de_fel', texto: 'algo' }, { inscrita: true }).texto).toBeNull();
  });
});

describe('fecha de una venta', () => {
  it('sin fecha, o igual a hoy, es hoy y no es retrofecha', () => {
    expect(fechaDeVenta({ hoy: '2026-11-20', pedida: null })).toEqual({
      fecha: '2026-11-20',
      retrofechada: false,
      deAnioAnterior: false,
    });
    expect(fechaDeVenta({ hoy: '2026-11-20', pedida: '2026-11-20' }).retrofechada).toBe(false);
  });

  it('una fecha anterior es retrofecha y dice si es de otro año', () => {
    expect(fechaDeVenta({ hoy: '2026-11-20', pedida: '2026-11-01' })).toMatchObject({
      retrofechada: true,
      deAnioAnterior: false,
    });
    expect(fechaDeVenta({ hoy: '2026-01-05', pedida: '2025-12-31' }).deAnioAnterior).toBe(true);
  });

  it('una fecha futura nunca se acepta', () => {
    expect(() => fechaDeVenta({ hoy: '2026-11-20', pedida: '2026-11-21' })).toThrow(FechaDeVentaInvalida);
  });

  it('el motivo de la retrofecha es obligatorio', () => {
    expect(() => motivoDeRetrofecha(null)).toThrow(FechaDeVentaInvalida);
    expect(() => motivoDeRetrofecha('  ')).toThrow(FechaDeVentaInvalida);
    expect(motivoDeRetrofecha(' Se olvidó ')).toBe('Se olvidó');
  });
});
