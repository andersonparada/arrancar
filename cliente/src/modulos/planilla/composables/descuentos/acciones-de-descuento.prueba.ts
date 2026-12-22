import { describe, expect, it } from 'vitest';
import type { Descuento, EstadoDeDescuento } from '../../servicios/descuentos.tipos';
import { accionesDeDescuento } from './acciones-de-descuento';

const todos = { editar: true, anular: true, crear: true, pagarAnticipos: true, reintegrar: true, condonar: true };
const en = (estado: EstadoDeDescuento) => ({ estado }) as Descuento;
const sinAbonos = { verMontos: true, abonar: true, bancosActivo: false };

describe('accionesDeDescuento', () => {
  it('uno vigente se corrige, se termina y se anula', () => {
    expect(accionesDeDescuento(en('vigente'), todos, sinAbonos)).toEqual({
      corregir: true,
      terminar: true,
      anular: true,
      pagar: false,
      otroIgual: false,
      abonos: false,
      reintegros: false,
      condonaciones: false,
    });
  });

  it('un anticipo por pagar se paga o se anula, pero no se corrige ni se termina', () => {
    expect(accionesDeDescuento(en('por_pagar'), todos, sinAbonos)).toEqual({
      corregir: false,
      terminar: false,
      anular: true,
      pagar: true,
      otroIgual: false,
      abonos: false,
      reintegros: false,
      condonaciones: false,
    });
  });

  it('uno terminado o anulado ya no se toca: solo se registra otro igual', () => {
    for (const estado of ['terminado', 'anulado'] as const) {
      expect(accionesDeDescuento(en(estado), todos, sinAbonos)).toEqual({
        corregir: false,
        terminar: false,
        anular: false,
        pagar: false,
        otroIgual: true,
        abonos: false,
        reintegros: false,
        condonaciones: false,
      });
    }
  });

  it('sin permisos no hay botones', () => {
    const ninguno = {
      editar: false,
      anular: false,
      crear: false,
      pagarAnticipos: false,
      reintegrar: false,
      condonar: false,
    };
    for (const estado of ['vigente', 'por_pagar', 'terminado', 'anulado'] as const) {
      expect(Object.values(accionesDeDescuento(en(estado), ninguno, sinAbonos)).some(Boolean)).toBe(false);
    }
  });

  it('pagar pide el permiso de pagar anticipos y no el de editar', () => {
    const soloPagar = {
      editar: false,
      anular: false,
      crear: false,
      pagarAnticipos: true,
      reintegrar: false,
      condonar: false,
    };
    expect(accionesDeDescuento(en('por_pagar'), soloPagar, sinAbonos).pagar).toBe(true);
  });

  it('«Abonos» sale en anticipos y deudas vigentes, y en los terminados solo si tienen abonos', () => {
    const anticipo = { clase: 'anticipo', montoTotal: '500.00', abonado: '0.00' } as Descuento;
    expect(accionesDeDescuento({ ...anticipo, estado: 'vigente' }, todos, sinAbonos).abonos).toBe(true);
    expect(accionesDeDescuento({ ...anticipo, estado: 'por_pagar' }, todos, sinAbonos).abonos).toBe(false);
    expect(accionesDeDescuento({ ...anticipo, estado: 'terminado' }, todos, sinAbonos).abonos).toBe(false);
    const conAbonos = { ...anticipo, estado: 'terminado', abonado: '500.00' } as Descuento;
    expect(accionesDeDescuento(conAbonos, todos, sinAbonos).abonos).toBe(true);
    expect(
      accionesDeDescuento({ ...anticipo, clase: 'embargo_comun', estado: 'vigente' }, todos, sinAbonos).abonos,
    ).toBe(false);
  });
});
