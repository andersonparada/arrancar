import { describe, expect, it } from 'vitest';
import {
  avisosConNaturaleza,
  formatoDeNaturalezas,
  nombreDelAviso,
  OPCIONES_DE_NATURALEZA,
} from './naturaleza-de-avisos';

describe('naturaleza de los avisos de la contingencia', () => {
  it('lista todos los de fábrica con lo elegido encima, por nombre', () => {
    const lista = avisosConNaturaleza(
      { trabajador_sin_igss: 'obligacion', altas_sin_documento: 'posible' },
      { trabajador_sin_igss: 'posible' },
    );
    expect(lista.map((a) => [a.nombre, a.naturaleza])).toEqual([
      ['Altas sin documento', 'posible'],
      ['Trabajador sin IGSS', 'posible'],
    ]);
  });

  it('un aviso sin texto propio se lee como frase', () => {
    expect(nombreDelAviso('aviso_nuevo')).toBe('Aviso nuevo');
  });

  it('las opciones van por nombre y el resumen cuenta cada clase', () => {
    expect(OPCIONES_DE_NATURALEZA.map((o) => o.valor)).toEqual(['obligacion', 'posible']);
    expect(formatoDeNaturalezas({ a: 'obligacion', b: 'posible', c: 'posible' })).toBe(
      '1 se provisionan y 2 solo se revelan',
    );
  });
});
