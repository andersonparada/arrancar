import { describe, expect, it } from 'vitest';
import { exigirFechaDesdeElInicio, type CargaDeLaEmpresa, type LoQueSeMueve } from './fecha-de-inicio.js';

const abierta: CargaDeLaEmpresa = { fechaDeInicio: '2026-01-01', cerrada: false };
const cerrada: CargaDeLaEmpresa = { ...abierta, cerrada: true };
const mensajeDe = (mueve: LoQueSeMueve, carga = abierta, fecha = '2025-12-20'): string | null => {
  try {
    exigirFechaDesdeElInicio(fecha, carga, mueve);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
};

describe('fecha mínima desde el inicio', () => {
  it('acepta el día de inicio, lo que no toca la carga y la empresa sin fecha de inicio', () => {
    expect(mensajeDe({ deudaInicial: true }, abierta, '2026-01-01')).toBeNull();
    expect(mensajeDe({})).toBeNull();
    expect(mensajeDe({ deudaInicial: true }, { fechaDeInicio: null, cerrada: false })).toBeNull();
  });

  it('dice qué hacer con una deuda inicial, según la carga', () => {
    expect(mensajeDe({ deudaInicial: true })).toBe(
      'La fecha no puede ser anterior al 01/01/2026 (fecha de inicio). Lo cobrado antes ya debe venir rebajado en el saldo inicial: corríjalo o use la cuenta de apertura.',
    );
    expect(mensajeDe({ deudaInicial: true }, cerrada)).toContain('en el saldo inicial: use la cuenta de apertura.');
  });

  it('un saldo a favor, una nota inicial y el dinero sin documento van en Saldos iniciales', () => {
    expect(mensajeDe({ favorInicial: true })).toContain('Lo aplicado o devuelto antes');
    expect(mensajeDe({ favorInicial: true }, cerrada)).toContain('reabrir la carga inicial');
    expect(mensajeDe({ dineroSinDocumento: true })).toBe(
      'El dinero recibido antes del 01/01/2026 (fecha de inicio) se carga en Saldos iniciales como saldo a favor.',
    );
    expect(mensajeDe({ dineroSinDocumento: true }, cerrada)).toContain('reabrir la carga inicial');
  });

  it('no deja vender antes del inicio, con el mensaje de cada caso', () => {
    const venta = (clase: 'al_fiado' | 'de_contado' | 'anticipo', carga = abierta) =>
      mensajeDe({ venta: { clase, hoy: '2026-02-01' } }, carga);
    const vendido = 'Lo vendido antes del 01/01/2026 (fecha de inicio) no se registra como venta:';

    expect(venta('al_fiado')).toBe(`${vendido} lo que el cliente quedó debiendo se carga en Saldos iniciales.`);
    expect(venta('al_fiado', cerrada)).toContain('Para cargarlo hay que reabrir la carga inicial.');
    expect(venta('de_contado', cerrada)).toBe(
      `${vendido} ese dinero ya es parte de los saldos con que empezó la empresa.`,
    );
    expect(venta('anticipo')).toContain('El dinero recibido antes del 01/01/2026');
    expect(venta('anticipo', cerrada)).toContain('reabrir la carga inicial');
    expect(mensajeDe({ venta: { clase: 'al_fiado', hoy: '2026-02-01' } }, abierta, '2026-01-01')).toBeNull();
  });

  it('con la fecha de inicio en el futuro no hay ventas ni entregas', () => {
    const futura = mensajeDe({ venta: { clase: 'entrega', hoy: '2025-12-20' } });

    expect(futura).toBe(
      'Su empresa empieza en Arrancar el 01/01/2026 (fecha de inicio): antes de ese día no se registran ventas ni entregas. Si ya empezó, corrija la fecha de inicio en los datos de la empresa.',
    );
    expect(mensajeDe({ venta: { clase: 'de_contado', hoy: '2025-12-20' } }, cerrada)).toContain(
      'Para corregirla hay que reabrir la carga inicial.',
    );
  });
});

describe('lo que reabre una deuda antes de la fecha de inicio', () => {
  const carga = { fechaDeInicio: '2026-02-01', cerrada: false };

  it('se rechaza con anterioridad y se acepta desde la fecha de inicio', () => {
    expect(() => exigirFechaDesdeElInicio('2026-01-25', carga, { reabreSaldo: true })).toThrow(
      'La fecha no puede ser anterior al 01/02/2026 (fecha de inicio). Si ocurrió antes, elija una fecha de inicio anterior; si la carga ya está cerrada, hay que reabrirla.',
    );
    expect(() => exigirFechaDesdeElInicio('2026-02-01', carga, { reabreSaldo: true })).not.toThrow();
  });
});
