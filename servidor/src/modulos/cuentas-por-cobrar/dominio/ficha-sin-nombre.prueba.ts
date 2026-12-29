import { describe, expect, it } from 'vitest';
import { esFichaSinNombre } from './ficha-sin-nombre.js';

describe('una ficha que no dice quién es', () => {
  it.each([
    'CF',
    'C/F',
    'C.F.',
    'Consumidor final',
    'Consumidores finales',
    'Consumidor final 2',
    'Cliente de mostrador',
    'Clientes de mostrador',
    'Clientes varios',
  ])('«%s» es genérica', (nombre) => expect(esFichaSinNombre(nombre)).toBe(true));

  it.each(['Carlos Flores', 'Cafetería Final', 'Distribuidora de Consumidor', 'Varios Hermanos, S.A.'])(
    '«%s» es una persona o empresa',
    (nombre) => expect(esFichaSinNombre(nombre)).toBe(false),
  );
});
