import { describe, expect, it } from 'vitest';
import { conjuntoVigenteA, vigenteA, vigentesA } from './vigencia.js';

interface Cifra {
  clave: string;
  vigenteDesde: string;
  version: number;
  valor: string;
}

/** Una cifra de la ley: `desde` es la vigencia y su versión (por ejemplo `['2026-01-01', 2]`). */
const cifra = (clave: string, desde: [string, number], valor: string): Cifra => ({
  clave,
  vigenteDesde: desde[0],
  version: desde[1],
  valor,
});

describe('vigenteA', () => {
  const igss = [
    cifra('igss', ['2025-01-01', 1], '4.83'),
    cifra('igss', ['2026-01-01', 1], '5.00'),
    cifra('igss', ['2026-01-01', 2], '4.90'),
    cifra('igss', ['2027-01-01', 1], '5.10'),
  ];

  it('toma la vigencia más reciente que no pase de la fecha', () => {
    expect(vigenteA(igss, '2025-12-31')?.valor).toBe('4.83');
    expect(vigenteA(igss, '2027-06-01')?.valor).toBe('5.10');
  });

  it('dentro de la misma vigencia gana la versión mayor, que corrige a la anterior', () => {
    expect(vigenteA(igss, '2026-01-01')?.valor).toBe('4.90');
    expect(vigenteA(igss, '2026-12-31')?.valor).toBe('4.90');
  });

  it('el día en que empieza una vigencia ya rige', () => {
    expect(vigenteA(igss, '2027-01-01')?.valor).toBe('5.10');
  });

  it('antes de la primera vigencia no hay cifra', () => {
    expect(vigenteA(igss, '2024-12-31')).toBeNull();
    expect(vigenteA([], '2026-01-01')).toBeNull();
  });

  it('no depende del orden en que vengan las filas', () => {
    expect(vigenteA([...igss].reverse(), '2026-06-01')?.valor).toBe('4.90');
  });
});

describe('vigentesA', () => {
  it('devuelve la vigente de cada cifra y omite las que aún no rigen', () => {
    const filas = [
      cifra('a', ['2026-01-01', 1], '1'),
      cifra('a', ['2026-07-01', 1], '2'),
      cifra('b', ['2026-01-01', 1], '3'),
      cifra('c', ['2027-01-01', 1], '4'),
    ];

    const vigentes = vigentesA(filas, '2026-08-01', (fila) => fila.clave);

    expect(vigentes.map((fila) => `${fila.clave}=${fila.valor}`).sort()).toEqual(['a=2', 'b=3']);
  });
});

describe('conjuntoVigenteA', () => {
  const escalon = (meses: string, desde: [string, number], valor: string) => cifra(meses, desde, valor);
  const escala = [
    escalon('2', ['2026-01-01', 1], '1'),
    escalon('6', ['2026-01-01', 1], '2'),
    escalon('12', ['2027-01-01', 1], '3'),
    escalon('2', ['2027-01-01', 1], '1'),
    escalon('2', ['2027-01-01', 2], '1.5'),
  ];
  const valores = (fecha: string) =>
    conjuntoVigenteA(escala, fecha, (fila) => fila.clave)
      .map((fila) => `${fila.clave}=${fila.valor}`)
      .sort();

  it('una vigencia nueva reemplaza el conjunto entero: lo que no trae deja de regir', () => {
    expect(valores('2026-06-01')).toEqual(['2=1', '6=2']);
    expect(valores('2027-06-01')).toEqual(['12=3', '2=1.5']);
  });

  it('una corrección de la misma vigencia gana por versión', () => {
    expect(valores('2027-01-01')).toContain('2=1.5');
  });

  it('antes de la primera vigencia no hay conjunto', () => {
    expect(valores('2025-12-31')).toEqual([]);
  });
});
