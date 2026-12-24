import { describe, expect, it } from 'vitest';
import type { AccionDeDescuento, AccionPosible, Descuento, EstadoDeDescuento } from '../../servicios/descuentos.tipos';
import { accionesDeDescuento } from './acciones-de-descuento';

const todos = {
  editar: true,
  anular: true,
  crear: true,
  pagarAnticipos: true,
  reintegrar: true,
  condonar: true,
  verResoluciones: true,
};
const DEL_SERVIDOR: Record<EstadoDeDescuento, AccionDeDescuento[]> = {
  vigente: ['corregir', 'terminar', 'anular'],
  por_pagar: ['pagar', 'anular'],
  terminado: ['registrar_otro'],
  anulado: ['registrar_otro'],
};
const delServidor = (estado: EstadoDeDescuento): AccionPosible[] =>
  DEL_SERVIDOR[estado].map((accion) => ({ accion, bloqueo: null }));
const en = (estado: EstadoDeDescuento) => ({ estado, acciones: delServidor(estado) }) as Descuento;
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
      resoluciones: false,
      corregirOrden: false,
      bloqueos: [],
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
      resoluciones: false,
      corregirOrden: false,
      bloqueos: [],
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
        resoluciones: false,
        corregirOrden: false,
        bloqueos: [],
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
      verResoluciones: false,
    };
    for (const estado of ['vigente', 'por_pagar', 'terminado', 'anulado'] as const) {
      const acciones = accionesDeDescuento(en(estado), ninguno, sinAbonos);
      expect(Object.values(acciones).flat().some(Boolean)).toBe(false);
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
      verResoluciones: false,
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

  it('lo que el servidor bloquea no sale como botón y se dice por qué, solo a quien tiene el permiso', () => {
    const descuento = {
      estado: 'vigente',
      acciones: [{ accion: 'anular', bloqueo: 'Ya se descontó en una planilla.' }],
    } as Descuento;

    const acciones = accionesDeDescuento(descuento, todos, sinAbonos);

    expect(acciones.anular).toBe(false);
    expect(acciones.bloqueos).toEqual(['Anular: Ya se descontó en una planilla.']);
    expect(accionesDeDescuento(descuento, { ...todos, anular: false }, sinAbonos).bloqueos).toEqual([]);
  });
});
