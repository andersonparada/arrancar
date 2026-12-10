import { describe, expect, it } from 'vitest';
import { DiagnosticoInvalido } from './errores-de-reproduccion.js';
import { fechaProbableDeParto } from './fecha-probable-de-parto.js';

describe('fechaProbableDeParto', () => {
  it('suma lo que falta de gestación al día del diagnóstico', () => {
    const fecha = fechaProbableDeParto({
      fechaDelDiagnostico: '2026-03-01',
      diasDeGestacionAlDiagnostico: 60,
      diasDeGestacionDeLaEspecie: 283,
    });

    expect(fecha).toBe('2026-10-10');
  });

  it('usa la gestación de la especie que recibe: la del búfalo es más larga', () => {
    const datos = { fechaDelDiagnostico: '2026-03-01', diasDeGestacionAlDiagnostico: 60 };

    const bovino = fechaProbableDeParto({ ...datos, diasDeGestacionDeLaEspecie: 283 });
    const bufalo = fechaProbableDeParto({ ...datos, diasDeGestacionDeLaEspecie: 310 });

    expect(bufalo > bovino).toBe(true);
    expect(bufalo).toBe('2026-11-06');
  });

  it('con la gestación completa, el parto es el mismo día del diagnóstico', () => {
    const fecha = fechaProbableDeParto({
      fechaDelDiagnostico: '2026-03-01',
      diasDeGestacionAlDiagnostico: 150,
      diasDeGestacionDeLaEspecie: 150,
    });

    expect(fecha).toBe('2026-03-01');
  });

  it('rechaza más días de gestación que los de la especie', () => {
    expect(() =>
      fechaProbableDeParto({
        fechaDelDiagnostico: '2026-03-01',
        diasDeGestacionAlDiagnostico: 200,
        diasDeGestacionDeLaEspecie: 150,
      }),
    ).toThrow(DiagnosticoInvalido);
  });
});
