import { describe, expect, it } from 'vitest';
import { ResolucionNoValida, ResolucionYaCerrada } from './errores.js';
import { cerrarResolucion, resolucionVigente, type ResolucionFiscal } from './resolucion-fiscal.js';

const resolucion: ResolucionFiscal = {
  clase: 'pago_directo_isr',
  numero: 'R-1234',
  fecha: '2026-01-05',
  vigenteDesde: '2026-02-01',
  vigenteHasta: null,
};

describe('resoluciones de la SAT', () => {
  const vigenteEn = (dia: string, lista = [resolucion]) => resolucionVigente(lista, { clase: 'pago_directo_isr', dia });

  it('rige desde su primer día y hasta el último, los dos incluidos', () => {
    const cerrada = cerrarResolucion(resolucion, '2026-03-31');

    expect(vigenteEn('2026-01-31')).toBeNull();
    expect(vigenteEn('2026-02-01')).toBe(resolucion);
    expect(vigenteEn('2026-03-31', [cerrada])).toBe(cerrada);
    expect(vigenteEn('2026-04-01', [cerrada])).toBeNull();
    expect(resolucionVigente([resolucion], { clase: 'exencion_de_isr', dia: '2026-02-01' })).toBeNull();
  });

  it('no se cierra antes de empezar ni dos veces', () => {
    expect(() => cerrarResolucion(resolucion, '2026-01-31')).toThrow(ResolucionNoValida);
    expect(() => cerrarResolucion(cerrarResolucion(resolucion, '2026-03-01'), '2026-04-01')).toThrow(
      ResolucionYaCerrada,
    );
  });
});
