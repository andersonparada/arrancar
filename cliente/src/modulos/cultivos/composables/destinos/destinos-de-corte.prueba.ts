import { describe, expect, it } from 'vitest';
import { hayDestinoDeSiloOForrajeInactivo } from './destinos-de-corte';

const destino = (nombre: string, activo: boolean) => ({ id: nombre, nombre, activo });

describe('recordatorio de silo y forraje', () => {
  it('sale cuando el silo o el forraje están inactivos', () => {
    expect(hayDestinoDeSiloOForrajeInactivo([destino('Grano', true), destino('Silo', false)])).toBe(true);
    expect(hayDestinoDeSiloOForrajeInactivo([destino('Forraje verde', false)])).toBe(true);
  });

  it('no sale cuando lo inactivo es otro destino', () => {
    expect(hayDestinoDeSiloOForrajeInactivo([destino('Silo', true), destino('Elote', false)])).toBe(false);
  });
});
