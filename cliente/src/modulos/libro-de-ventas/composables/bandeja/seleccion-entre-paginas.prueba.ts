import { describe, expect, it } from 'vitest';
import { filaDte } from './bandeja.soporte';
import {
  alternarFilas,
  conLosDatosAlDia,
  conMarcadas,
  estanTodasMarcadas,
  paginasParaTraer,
  sinMarcadas,
} from './seleccion-entre-paginas';

const a = filaDte({ id: 'a' });
const b = filaDte({ id: 'b' });

describe('selección entre páginas', () => {
  it('marca y quita sin tocar lo demás', () => {
    const dos = conMarcadas(new Map(), [a, b]);
    expect([...dos.keys()]).toEqual(['a', 'b']);
    expect([...sinMarcadas(dos, ['a']).keys()]).toEqual(['b']);
  });

  it('alternar la página marca todo y, si ya estaba todo marcado, quita todo', () => {
    const marcadas = alternarFilas(new Map(), [a, b]);
    expect(estanTodasMarcadas(marcadas, [a, b])).toBe(true);
    expect(alternarFilas(marcadas, [a, b]).size).toBe(0);
  });

  it('con una marcada de la página, alternar marca las que faltan', () => {
    expect(alternarFilas(conMarcadas(new Map(), [a]), [a, b]).size).toBe(2);
  });

  it('una lista vacía nunca está toda marcada', () => {
    expect(estanTodasMarcadas(new Map(), [])).toBe(false);
  });

  it('al poner al día solo cambia las ya marcadas', () => {
    const nueva = filaDte({ id: 'a', numero: '999' });
    const dia = conLosDatosAlDia(conMarcadas(new Map(), [a]), [nueva, b]);
    expect(dia.get('a')?.numero).toBe('999');
    expect(dia.has('b')).toBe(false);
  });

  it('calcula las páginas para traer un filtro', () => {
    expect(paginasParaTraer(450, 200)).toBe(3);
    expect(paginasParaTraer(0, 200)).toBe(0);
  });
});
