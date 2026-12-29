import { describe, expect, it } from 'vitest';
import { NovedadInvalida } from '../dominio/errores-de-novedad.js';
import { horaDeLoProducido } from './valor-de-lo-producido.js';

const aPrecio = (precio: string) => ({
  precioPorUnidad: () => Promise.resolve({ precio, unidad: 'libra' }),
});

const pedido = (cantidad: string) => ({ condicionId: 'condicion', conceptoId: 'libras', cantidad, horas: 400 });

describe('la hora de lo producido', () => {
  it('usa los cuatro decimales del precio', async () => {
    // Q0.1250 × 1,000 libras = Q125.00 en 4 horas.
    await expect(horaDeLoProducido(aPrecio('0.1250'), pedido('1000'))).resolves.toEqual({
      precio: '31.2500',
      producido: { cantidad: '1000.00', unidad: 'libra' },
    });
    // Un precio menor de un centavo no se vuelve cero: Q8.50.
    await expect(horaDeLoProducido(aPrecio('0.0085'), pedido('1000'))).resolves.toMatchObject({ precio: '2.1250' });
  });

  it('dice qué revisar cuando no alcanza para un precio por hora', async () => {
    await expect(horaDeLoProducido(aPrecio('0.0001'), pedido('1'))).rejects.toThrow(NovedadInvalida);
  });
});
