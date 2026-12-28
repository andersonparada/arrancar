import { describe, expect, it } from 'vitest';
import {
  entradaNueva,
  erroresDeEntrada,
  nombreDeMovimiento,
  opcionesDeEntrada,
  type EdicionDeEntrada,
} from './edicion-de-movimientos';

const motivos = (categoria: string | null) => opcionesDeEntrada(categoria).map((opcion) => opcion.valor);
const entrada = (cambios: Partial<EdicionDeEntrada>): EdicionDeEntrada => ({
  ...entradaNueva('2026-05-01', 'oveja'),
  cabezas: '30',
  ...cambios,
});

describe('anotar entrada', () => {
  it('no propone ningún motivo: hay que elegirlo', () => {
    expect(entradaNueva('2026-05-01').tipo).toBeNull();
    expect(erroresDeEntrada(entrada({})).tipo).toBeDefined();
    expect(erroresDeEntrada(entrada({ tipo: 'alta_inicial' }))).toEqual({});
  });

  it('«Nacieron» solo se ofrece en categorías de cría, y el inventario inicial va de primero', () => {
    expect(motivos('oveja')).not.toContain('nacimiento');
    expect(motivos('cerda')).not.toContain('nacimiento');
    expect(motivos(null)).not.toContain('nacimiento');
    expect(motivos('cordero')).toContain('nacimiento');
    expect(motivos('lechon')).toContain('nacimiento');
    expect(motivos('oveja')[1]).toBe('alta_inicial');
    expect(erroresDeEntrada(entrada({ tipo: 'nacimiento' })).tipo).toBeDefined();
  });
});

describe('el libro del lote', () => {
  it('la línea de una baja dice cómo salieron y de qué murieron', () => {
    expect(nombreDeMovimiento({ tipo: 'baja', baja: { tipo: 'muerte', causa: 'enfermedad' } })).toBe(
      'Muerte · Enfermedad',
    );
    expect(nombreDeMovimiento({ tipo: 'baja', baja: { tipo: 'venta', causa: null } })).toBe('Venta');
    expect(nombreDeMovimiento({ tipo: 'muerte', baja: null })).toBe('Muerte');
  });
});
