import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { sesionDePrueba } from '@/modulos/core/composables/sesion-de-prueba.soporte';
import type { FormaDelMostrador } from '../../servicios/mostrador.api';
import { usarPermisosDeVenta } from './usar-permisos-de-venta';

const FUNCIONES = { 'cuentas-por-cobrar.funciones.cartera': true, 'cuentas-por-cobrar.funciones.credito': true };
const forma = (admiteCredito: boolean) => ref({ nombre: 'Al contado', admiteCredito } as FormaDelMostrador);

interface Empresa {
  configuracion?: Record<string, unknown>;
  inscrita?: boolean;
}

async function permisos(admiteCredito: boolean, permisos: string[], empresa: Empresa = {}) {
  const { configuracion = FUNCIONES, inscrita = false } = empresa;
  await sesionDePrueba({ permisos, configuracion });
  return usarPermisosDeVenta({ forma: forma(admiteCredito), esDirecta: ref(true), inscrita: ref(inscrita) }).value;
}

describe('la forma de venta que no admite crédito', () => {
  const FIAR = ['cuentas-por-cobrar.ventas.credito'];

  it('se nombra cuando lo demás permite fiar', async () => {
    const resultado = await permisos(false, FIAR);
    expect(resultado.puedeFiar).toBe(false);
    expect(resultado.formaSinCredito).toBe('Al contado');
    vi.restoreAllMocks();
  });

  it('no se dice sin permiso de fiar, con una función apagada o si la forma sí lo admite', async () => {
    expect((await permisos(false, [])).formaSinCredito).toBeNull();
    expect((await permisos(false, FIAR, { configuracion: {} })).formaSinCredito).toBeNull();
    expect((await permisos(true, FIAR)).formaSinCredito).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('el interruptor «Es un pedido»', () => {
  const PEDIR = 'cuentas-por-cobrar.ventas.crear-pedido';

  it('en una empresa inscrita solo sale a quien tiene el permiso de pedidos', async () => {
    expect((await permisos(true, [], { inscrita: true })).pedidos).toBe(false);
    expect((await permisos(true, [PEDIR], { inscrita: true })).pedidos).toBe(true);
    vi.restoreAllMocks();
  });

  it('en una no inscrita no pide permiso, y apagado en la empresa no sale a nadie', async () => {
    expect((await permisos(true, [])).pedidos).toBe(true);
    const apagados = { ...FUNCIONES, 'cuentas-por-cobrar.pedidos.habilitados': false };
    expect((await permisos(true, [PEDIR], { configuracion: apagados })).pedidos).toBe(false);
    vi.restoreAllMocks();
  });
});
