import { describe, expect, it } from 'vitest';
import { fechaDeAsignacion } from './fecha-de-asignacion.js';

describe('fechaDeAsignacion', () => {
  it('toma la fecha del documento cuando todo está abierto', () => {
    expect(fechaDeAsignacion({ fechaDelOrigen: '2026-12-20', cierreDelCiclo: null, primerDiaAbierto: null })).toEqual({
      fecha: '2026-12-20',
      movidaAPeriodoAbierto: false,
      fechaOriginal: null,
    });
  });

  it('una factura de diciembre asignada en enero con diciembre abierto queda en diciembre', () => {
    const resultado = fechaDeAsignacion({
      fechaDelOrigen: '2026-12-20',
      cierreDelCiclo: null,
      primerDiaAbierto: '2026-12-01',
    });

    expect(resultado.fecha).toBe('2026-12-20');
    expect(resultado.movidaAPeriodoAbierto).toBe(false);
  });

  it('con diciembre cerrado pasa al primer día abierto y conserva la fecha original', () => {
    expect(
      fechaDeAsignacion({ fechaDelOrigen: '2026-12-20', cierreDelCiclo: null, primerDiaAbierto: '2027-01-01' }),
    ).toEqual({ fecha: '2027-01-01', movidaAPeriodoAbierto: true, fechaOriginal: '2026-12-20' });
  });

  it('no pasa de la fecha de cierre del ciclo', () => {
    const resultado = fechaDeAsignacion({
      fechaDelOrigen: '2026-12-20',
      cierreDelCiclo: '2026-12-10',
      primerDiaAbierto: null,
    });

    expect(resultado.fecha).toBe('2026-12-10');
  });

  it('acota al cierre antes de buscar el período abierto', () => {
    const resultado = fechaDeAsignacion({
      fechaDelOrigen: '2026-12-20',
      cierreDelCiclo: '2026-11-30',
      primerDiaAbierto: '2026-12-01',
    });

    expect(resultado).toEqual({ fecha: '2026-12-01', movidaAPeriodoAbierto: true, fechaOriginal: '2026-11-30' });
  });
});
