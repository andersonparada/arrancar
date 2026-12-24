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

  const devengo = {
    ...{ asignacionId: 'a1', mes: '2026-05-01', cantidad: '3.0000' },
    ...{ montoCentavos: 900, valorUnitario: '3' },
  };
  const renta = { ...conMontos, numeroDeContrato: 4, articuloNombre: 'Silo', unidad: 'tonelada', devengos: [devengo] };

  it('CosechaConRentaDevengada a quien ve contratos le da la cuenta, sin montos', () => {
    const error = new CosechaConRentaDevengada(renta, true);

    expect(error.detalles).toEqual({
      ...datos,
      ...{ numeroDeContrato: 4, producto: 'Silo', unidad: 'tonelada' },
      devengos: [{ asignacionId: 'a1', mes: '2026-05-01', cantidad: '3.0000' }],
    });
    expect(error.message).toBe(
      'Ya se anotó renta con esta cosecha. Sin ella, el 10 % del contrato 4 sería 5 tonelada de Silo, y ya hay 8 anotados ' +
        '(05/2026: 3). Si va a corregir la cantidad, registre primero la cosecha correcta en la misma parcela y después ' +
        'anule esta. Si lo que está mal es la parcela, anule antes esa renta, corrija la cosecha y vuelva a anotar la renta.',
    );
  });

  it('CosechaConRentaDevengada a quien no ve contratos no le da ningún dato del trato', () => {
    const error = new CosechaConRentaDevengada(renta, false);

    expect(error.detalles).toBeUndefined();
    expect(error.message).not.toMatch(/renta|contrato|%|Silo/i);
  });

  it('RentaPorAjustarAlCerrar deja solo el contrato y sus cantidades', () => {
    const error = new RentaPorAjustarAlCerrar([{ ...conMontos, numero: 4 }]);
    expect(error.detalles).toEqual({ contratos: [{ ...datos, numero: 4 }] });
  });
});
