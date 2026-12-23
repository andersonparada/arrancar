import { describe, expect, it } from 'vitest';
import { exigeAutorizacionEscrita } from './datos-de-descuento.js';

describe('la autorización escrita que exigen los voluntarios', () => {
  it('a la cuota sindical o de cooperativa le basta su constancia: no se le exige marcarla', () => {
    expect(exigeAutorizacionEscrita('cuota_sindical')).toBe(false);
    expect(exigeAutorizacionEscrita('prestamo_de_tercero')).toBe(true);
    expect(exigeAutorizacionEscrita('otro_voluntario')).toBe(true);
  });
});
