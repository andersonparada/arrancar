import { describe, expect, it } from 'vitest';
import type { Descuento, EstadoDeDescuento } from '../../servicios/descuentos.tipos';
import { accionesDeDescuento } from './acciones-de-descuento';

const todos = { editar: true, anular: true, crear: true, pagarAnticipos: true };
const en = (estado: EstadoDeDescuento) => ({ estado }) as Descuento;

describe('accionesDeDescuento', () => {
  it('uno vigente se corrige, se termina y se anula', () => {
    expect(accionesDeDescuento(en('vigente'), todos)).toEqual({
      corregir: true,
      terminar: true,
      anular: true,
      pagar: false,
      otroIgual: false,
    });
  });

  it('un anticipo por pagar se paga o se anula, pero no se corrige ni se termina', () => {
    expect(accionesDeDescuento(en('por_pagar'), todos)).toEqual({
      corregir: false,
      terminar: false,
      anular: true,
      pagar: true,
      otroIgual: false,
    });
  });

  it('uno terminado o anulado ya no se toca: solo se registra otro igual', () => {
    for (const estado of ['terminado', 'anulado'] as const) {
      expect(accionesDeDescuento(en(estado), todos)).toEqual({
        corregir: false,
        terminar: false,
        anular: false,
        pagar: false,
        otroIgual: true,
      });
    }
  });

  it('sin permisos no hay botones', () => {
    const ninguno = { editar: false, anular: false, crear: false, pagarAnticipos: false };
    for (const estado of ['vigente', 'por_pagar', 'terminado', 'anulado'] as const) {
      expect(Object.values(accionesDeDescuento(en(estado), ninguno)).some(Boolean)).toBe(false);
    }
  });

  it('pagar pide el permiso de pagar anticipos y no el de editar', () => {
    const soloPagar = { editar: false, anular: false, crear: false, pagarAnticipos: true };
    expect(accionesDeDescuento(en('por_pagar'), soloPagar).pagar).toBe(true);
  });
});
