import { describe, expect, it } from 'vitest';
import { resolucionValida, type DatosDeResolucion } from './resolucion.js';

const HOY = '2026-12-24';

const sobreLoRetenido = (cambios: Partial<DatosDeResolucion> = {}): DatosDeResolucion => ({
  tipo: 'sobre_lo_retenido',
  numero: null,
  fecha: HOY,
  recibidaEl: HOY,
  recibidaPor: 'Ana Pérez, oficina',
  dejaDeRetenerDesde: null,
  destinoDeLoRetenido: 'entregar_al_acreedor',
  firmeza: null,
  montoAlcanzado: null,
  notas: null,
  ...cambios,
});

describe('la firmeza de una resolución', () => {
  it('es obligatoria al mandar devolver y opcional al mandar entregar', () => {
    const devolver = sobreLoRetenido({ destinoDeLoRetenido: 'devolver_al_trabajador' });

    expect(() => resolucionValida(devolver, HOY)).toThrow(/firme/);
    expect(resolucionValida(sobreLoRetenido(), HOY).firmeza).toBeNull();
    expect(resolucionValida(sobreLoRetenido({ firmeza: 'no_consta' }), HOY).firmeza).toBe('no_consta');
  });

  it('no se indica en otros tipos', () => {
    const entrega = sobreLoRetenido({ tipo: 'entrega', destinoDeLoRetenido: null, firmeza: 'consta' });

    expect(() => resolucionValida(entrega, HOY)).toThrow(/firmeza/);
  });
});
