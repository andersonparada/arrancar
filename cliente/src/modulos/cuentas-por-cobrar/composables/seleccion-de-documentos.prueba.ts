import { describe, expect, it } from 'vitest';
import { documentoDePrueba } from './documentos-por-cobrar.soporte';
import { alternarSeleccion, conservarSeleccion, motivoSinCasilla, sePuedeMarcar } from './seleccion-de-documentos';

describe('selección para la contraseña', () => {
  const marcada = documentoDePrueba({ id: 'a', clienteId: 'cli-1' });

  it('solo los cargos vigentes tienen casilla', () => {
    expect(sePuedeMarcar(documentoDePrueba(), [])).toBe(true);
    expect(sePuedeMarcar(documentoDePrueba({ clase: 'abono' }), [])).toBe(false);
    expect(sePuedeMarcar(documentoDePrueba({ estado: 'anulado' }), [])).toBe(false);
  });

  it('con algo marcado solo se suman facturas del mismo cliente, y se explica por qué', () => {
    const deOtro = documentoDePrueba({ id: 'b', clienteId: 'cli-2' });
    expect(sePuedeMarcar(documentoDePrueba({ id: 'c' }), [marcada])).toBe(true);
    expect(sePuedeMarcar(deOtro, [marcada])).toBe(false);
    expect(motivoSinCasilla(deOtro, [marcada])).toMatch(/otro cliente/);
    expect(motivoSinCasilla(documentoDePrueba({ id: 'c' }), [marcada])).toBeNull();
  });

  it('marca, desmarca y conserva solo lo que sigue en la página', () => {
    expect(alternarSeleccion(['a'], 'b')).toEqual(['a', 'b']);
    expect(alternarSeleccion(['a', 'b'], 'a')).toEqual(['b']);
    expect(conservarSeleccion(['a', 'b'], ['b', 'c'])).toEqual(['b']);
  });
});
