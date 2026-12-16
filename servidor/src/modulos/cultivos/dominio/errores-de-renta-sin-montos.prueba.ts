import { describe, expect, it } from 'vitest';
import { RentaPorAjustarAlCerrar } from './errores-de-ajuste-de-renta.js';
import { CosechaConRentaDevengada, RentaPasaDeLaCosechaAlCerrar } from './errores-de-cierres.js';

const datos = { contratoId: 'c1', porcentaje: '10', tope: '5.0000', devengado: '8.0000' };
const conMontos = { ...datos, montoCentavos: 5000, valorUnitario: '2.5', valorDeCatalogo: '3' };

describe('errores de renta: solo lo permitido en los detalles', () => {
  it('RentaPasaDeLaCosechaAlCerrar no deja salir montos', () => {
    const error = new RentaPasaDeLaCosechaAlCerrar(conMontos);
    expect(error.detalles).toEqual(datos);
  });

  it('CosechaConRentaDevengada deja solo cantidades en los devengos', () => {
    const devengo = {
      asignacionId: 'a1',
      mes: '2026-05-01',
      cantidad: '3.0000',
      montoCentavos: 900,
      valorUnitario: '3',
    };
    const error = new CosechaConRentaDevengada({ ...conMontos, devengos: [devengo] });
    expect(error.detalles).toEqual({
      ...datos,
      devengos: [{ asignacionId: 'a1', mes: '2026-05-01', cantidad: '3.0000' }],
    });
  });

  it('RentaPorAjustarAlCerrar deja solo el contrato y sus cantidades', () => {
    const error = new RentaPorAjustarAlCerrar([{ ...conMontos, numero: 4 }]);
    expect(error.detalles).toEqual({ contratos: [{ ...datos, numero: 4 }] });
  });
});
