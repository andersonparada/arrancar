import { describe, expect, it } from 'vitest';
import {
  comisionNueva,
  comisionPorPagar,
  datosDeLaComision,
  problemasDeLaComision,
  type EdicionDeComision,
} from './edicion-de-comision';

const comision = (cambios: Partial<EdicionDeComision> = {}): EdicionDeComision => ({
  ...comisionNueva('2026-03-31', []),
  trabajadorId: 't1',
  conceptoId: 'c1',
  bruta: '1,000.00',
  ...cambios,
});

describe('anotar una comisión', () => {
  it('propone la fecha y el mes del último día del período', () => {
    expect(comisionNueva('2026-03-31', [])).toMatchObject({ fecha: '2026-03-31', ganadaEn: '2026-03', por: 'venta' });
  });

  it('resta las devoluciones solo si el contrato lo dice', () => {
    expect(problemasDeLaComision(comision({ devoluciones: '100' })).devoluciones).toContain('contrato');
    expect(problemasDeLaComision(comision({ devoluciones: '100', netaPorContrato: true }))).toEqual({});
    expect(comisionPorPagar(comision({ devoluciones: '100', netaPorContrato: true }))).toBe(90_000);
  });

  it('una comisión de cero se dice en su campo, no en las devoluciones', () => {
    const cero = problemasDeLaComision(comision({ bruta: '0' }));
    expect(cero.bruta).toBe('La comisión debe ser mayor que cero.');
    expect(cero.devoluciones).toBeUndefined();
  });

  it('no deja que las devoluciones se lleven toda la comisión', () => {
    const todo = comision({ devoluciones: '1000', netaPorContrato: true });

    expect(problemasDeLaComision(todo).devoluciones).toContain('toda la comisión');
    expect(comisionPorPagar(todo)).toBeNull();
  });

  it('manda el detalle sin monto', () => {
    const datos = datosDeLaComision(comision());

    expect(datos.monto).toBeUndefined();
    expect(datos.comision).toMatchObject({ bruta: '1000.00', devoluciones: '0', ganadaEn: '2026-03' });
  });
});
