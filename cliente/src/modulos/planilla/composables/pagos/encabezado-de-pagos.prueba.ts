import { describe, expect, it } from 'vitest';
import { encabezadoDePagos } from './encabezado-de-pagos';

describe('encabezado de Pagos y retiros', () => {
  it('con Bancos o con retiros guardados habla de los retiros', () => {
    expect(encabezadoDePagos(true).titulo).toBe('Pagos y retiros');
  });

  it('sin ninguno de los dos no nombra retiros ni banco', () => {
    const { titulo, descripcion } = encabezadoDePagos(false);
    expect(titulo).toBe('Pagos');
    expect(descripcion).not.toMatch(/retir|banco/i);
  });
});
