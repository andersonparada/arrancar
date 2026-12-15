import { describe, expect, it } from 'vitest';
import { datosDeDiagnostico, diagnosticoNuevo, pideDiasDeGestacion } from './edicion-de-diagnostico';

const hembra = { id: 'h-1', rotulo: '0123' };
const contexto = { clave: 'clave-1', hoy: '2026-12-01' };

describe('registrar un diagnóstico', () => {
  it('el resultado no viene elegido: lo decide quien palpa', () => {
    const edicion = diagnosticoNuevo(hembra, '2026-12-01');
    expect(edicion.resultado).toBeNull();
    expect(datosDeDiagnostico(edicion, contexto)).toMatchObject({ errores: { resultado: expect.any(String) } });
  });

  it('preñada pide los días de gestación', () => {
    const edicion = { ...diagnosticoNuevo(hembra, '2026-12-01'), resultado: 'prenada' as const };
    expect(pideDiasDeGestacion(edicion.resultado)).toBe(true);
    expect(datosDeDiagnostico(edicion, contexto)).toMatchObject({ errores: { diasDeGestacion: expect.any(String) } });
    expect(datosDeDiagnostico({ ...edicion, diasDeGestacion: '6x' }, contexto)).toMatchObject({
      errores: { diasDeGestacion: expect.any(String) },
    });
  });

  it('preñada con días arma el envío con la clave y la jornada', () => {
    const edicion = { ...diagnosticoNuevo(hembra, '2026-12-01'), resultado: 'prenada' as const, diasDeGestacion: '60' };
    expect(datosDeDiagnostico(edicion, { ...contexto, jornadaId: 'j-1' })).toEqual({
      datos: {
        hembraId: 'h-1',
        fecha: '2026-12-01',
        metodo: 'palpacion',
        resultado: 'prenada',
        diasDeGestacion: 60,
        servicioId: null,
        jornadaId: 'j-1',
        claveDeCaptura: 'clave-1',
      },
    });
  });

  it('vacía o dudosa no manda días aunque haya quedado algo escrito', () => {
    const edicion = { ...diagnosticoNuevo(hembra, '2026-12-01'), resultado: 'vacia' as const, diasDeGestacion: '60' };
    expect(pideDiasDeGestacion(edicion.resultado)).toBe(false);
    expect(datosDeDiagnostico(edicion, contexto)).toMatchObject({
      datos: { resultado: 'vacia', diasDeGestacion: null },
    });
  });

  it('no acepta una fecha futura', () => {
    const edicion = { ...diagnosticoNuevo(hembra, '2026-12-05'), resultado: 'vacia' as const };
    expect(datosDeDiagnostico(edicion, contexto)).toMatchObject({
      errores: { fecha: expect.stringContaining('futura') },
    });
  });
});
