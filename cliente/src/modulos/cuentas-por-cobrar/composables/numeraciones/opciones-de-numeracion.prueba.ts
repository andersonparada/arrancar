import { describe, expect, it } from 'vitest';
import type { FormaDeVenta } from '../../servicios/formas.api';
import { opcionesDeCajas, opcionesDeFormas } from './opciones-de-numeracion';

const forma = (id: string, nombre: string, activa: boolean) => ({ id, nombre, activa }) as FormaDeVenta;

describe('opciones de una numeración', () => {
  it('las formas activas salen por nombre, con la invitación a elegir primero', () => {
    const formas = [forma('1', 'Pedidos', true), forma('2', 'Barra', true), forma('3', 'Vieja', false)];
    expect(opcionesDeFormas(formas).map((o) => o.texto)).toEqual(['Elija una forma', 'Barra', 'Pedidos']);
  });

  it('las cajas activas salen por nombre, y la primera opción es la numeración general', () => {
    const cajas = [
      { id: '1', nombre: 'Terraza' },
      { id: '2', nombre: 'Barra' },
      { id: '3', nombre: 'Cerrada', activa: false },
    ];
    expect(opcionesDeCajas(cajas).map((o) => o.valor)).toEqual([null, '2', '1']);
  });
});
