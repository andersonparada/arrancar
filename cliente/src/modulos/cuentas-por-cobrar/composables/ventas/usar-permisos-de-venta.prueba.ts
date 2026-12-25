import { describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { sesionDePrueba } from '@/modulos/core/composables/sesion-de-prueba.soporte';
import type { FormaDelMostrador } from '../../servicios/mostrador.api';
import { usarPermisosDeVenta } from './usar-permisos-de-venta';

const FUNCIONES = { 'cuentas-por-cobrar.funciones.cartera': true, 'cuentas-por-cobrar.funciones.credito': true };
const forma = (admiteCredito: boolean) => ref({ nombre: 'Al contado', admiteCredito } as FormaDelMostrador);

async function permisos(
  admiteCredito: boolean,
  permisos: string[],
  configuracion: Record<string, unknown> = FUNCIONES,
) {
  await sesionDePrueba({ permisos, configuracion });
  return usarPermisosDeVenta({ forma: forma(admiteCredito), esDirecta: ref(true) }).value;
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
    expect((await permisos(false, FIAR, {})).formaSinCredito).toBeNull();
    expect((await permisos(true, FIAR)).formaSinCredito).toBeNull();
    vi.restoreAllMocks();
  });
});
