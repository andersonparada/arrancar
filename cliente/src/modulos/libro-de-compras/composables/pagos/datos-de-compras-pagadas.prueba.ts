import { describe, expect, it } from 'vitest';
import { consultaDeComprasPagadas, filtrosIniciales, opcionesDeUsuario } from './datos-de-compras-pagadas';

describe('los filtros de la lista de compras pagadas', () => {
  it('empiezan en el mes de hoy y solo mandan lo escogido', () => {
    const filtros = filtrosIniciales(new Date(2027, 0, 15));
    expect(consultaDeComprasPagadas(filtros)).toEqual({ mes: '2027-01-01' });
    expect(consultaDeComprasPagadas({ ...filtros, mes: '', sinBancarizar: true })).toEqual({ sinBancarizar: 'true' });
  });

  it('ofrece los usuarios por nombre', () => {
    const opciones = opcionesDeUsuario([
      { id: '2', nombre: 'Zoila' },
      { id: '1', nombre: 'Ana' },
    ]);
    expect(opciones.map(({ texto }) => texto).slice(1)).toEqual(['Ana', 'Zoila']);
  });
});
