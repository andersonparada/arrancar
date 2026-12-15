import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ProveedorPorPagar } from '../../servicios/tipos-de-pagos';
import { cargoDeEjemplo, datosDeEjemplo } from './ejemplos-de-pago';
import {
  agregarContrasena,
  avisoDeMonedaExtranjera,
  conLosCargos,
  datosPagablesEnEfectivo,
  proveedorDelReparto,
  proveedoresConPago,
  totalDelProveedor,
} from './reparto-de-efectivo';

beforeEach(() => setActivePinia(createPinia()));

const HOY = '2026-11-15';

const porPagar = (id: string, nombre: string): ProveedorPorPagar => ({
  proveedorId: id,
  nombre,
  nit: '1234567',
  porPagar: '1000.00',
  disponible: '1000.00',
  contrasenas: 1,
  monedas: ['GTQ'],
});

function proveedor(id: string, nombre: string, cargos = [cargoDeEjemplo(`${id}-a`)]) {
  const nuevo = proveedorDelReparto(porPagar(id, nombre), HOY);
  conLosCargos(nuevo, datosDeEjemplo(cargos), null);
  return nuevo;
}

describe('cargos en moneda extranjera en el reparto', () => {
  const enDolares = { moneda: 'USD', tipoDeCambio: '7.80' };

  it('un proveedor que solo tiene contraseñas en dólares no entra al pago ni suma centavos', () => {
    const p = proveedor('p1', 'Agro', [cargoDeEjemplo('a', enDolares)]);
    expect(p.edicion.contrasenasIncluidas).toEqual([]);
    expect(totalDelProveedor(p)).toBe(0);
    expect(proveedoresConPago([p])).toEqual([]);
    expect(avisoDeMonedaExtranjera(p)).toContain('moneda extranjera');
  });

  it('con la primera contraseña en dólares incluye solo las de quetzales', () => {
    const p = proveedor('p1', 'Agro', [
      cargoDeEjemplo('a', enDolares),
      cargoDeEjemplo('b', { contrasenaId: 'c2', saldo: '300.00', propuesto: '300.00' }),
    ]);
    expect(p.edicion.contrasenasIncluidas).toEqual(['c2']);
    expect(totalDelProveedor(p)).toBe(30000);
    expect(datosPagablesEnEfectivo(p.datos!).cargos.map(({ id }) => id)).toEqual(['b']);
  });

  it('no deja agregar una contraseña en dólares', () => {
    const p = proveedor('p1', 'Agro', [cargoDeEjemplo('a'), cargoDeEjemplo('b', { contrasenaId: 'c2', ...enDolares })]);
    agregarContrasena(p, 'c2');
    expect(p.edicion.contrasenasIncluidas).toEqual(['c1']);
  });

  it('sin cargos en dólares no hay aviso', () => {
    expect(avisoDeMonedaExtranjera(proveedor('p1', 'Agro'))).toBeNull();
  });
});
