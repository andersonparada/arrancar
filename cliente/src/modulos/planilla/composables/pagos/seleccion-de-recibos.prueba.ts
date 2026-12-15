import { describe, expect, it } from 'vitest';
import type { Recibo } from '../../servicios/planillas.api';
import {
  alternarRecibo,
  buscarPorNombre,
  conteoDePagos,
  recibosPorPagar,
  totalDeLosElegidos,
} from './seleccion-de-recibos';

const recibo = (id: string, nombre: string, extra: Partial<Recibo>): Recibo =>
  ({ id, nombreDelTrabajador: nombre, estadoDePago: 'pendiente', ...extra }) as Recibo;

const recibos = [
  recibo('1', 'Zoila', { neto: '100.50' }),
  recibo('2', 'José', { neto: '200' }),
  recibo('3', 'Ana', { neto: '50', estadoDePago: 'pagado' }),
  recibo('4', 'Beto', { neto: '0', estadoDePago: 'sin_pago' }),
];

describe('recibosPorPagar', () => {
  it('deja solo los pendientes, por nombre', () => {
    expect(recibosPorPagar(recibos).map((r) => r.id)).toEqual(['2', '1']);
  });
});

describe('buscarPorNombre', () => {
  it('encuentra sin tildes ni mayúsculas', () => {
    expect(buscarPorNombre(recibos, 'jose').map((r) => r.id)).toEqual(['2']);
    expect(buscarPorNombre(recibos, '  ')).toHaveLength(4);
  });
});

describe('totalDeLosElegidos', () => {
  it('suma en centavos', () => {
    expect(totalDeLosElegidos(recibos, ['1', '2'])).toBe(30050);
  });

  it('es nulo sin ver montos', () => {
    expect(totalDeLosElegidos([recibo('9', 'X', { neto: null })], ['9'])).toBeNull();
  });
});

describe('alternarRecibo', () => {
  it('agrega y quita', () => {
    expect(alternarRecibo(['1'], '2')).toEqual(['1', '2']);
    expect(alternarRecibo(['1', '2'], '1')).toEqual(['2']);
  });
});

describe('conteoDePagos', () => {
  it('cuenta pendientes y pagados', () => {
    expect(conteoDePagos(recibos)).toEqual({ porPagar: 2, pagados: 1 });
  });
});
