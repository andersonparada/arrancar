import { expect } from 'vitest';
import { crearReferencias, type ReferenciasDeArticulo } from '../inventarios.soporte.js';
import type { CuentaDePrueba } from './escenarios.js';
import { crearArticulo, crearBodega, entrada } from './escenario-de-kardex.js';

/** Los módulos que necesita una cuenta de Ganadería que descarga de Inventarios. */
export const MODULOS_CON_INVENTARIO = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'ganaderia'];

export interface BodegaConExistencia {
  referencias: ReferenciasDeArticulo;
  bodegaId: string;
  /** El artículo con 100 libras en la bodega (a 2.00 la libra). */
  articuloId: string;
}

/** Una bodega y un artículo con existencia en la cuenta, para que Ganadería lo descargue. */
export async function prepararBodegaConExistencia(cuenta: CuentaDePrueba): Promise<BodegaConExistencia> {
  const referencias = await crearReferencias(cuenta.propietario);
  const bodegaId = await crearBodega(cuenta.propietario);
  const articuloId = await nuevoArticuloConExistencia({ cuenta, referencias, bodegaId });
  return { referencias, bodegaId, articuloId };
}

/** Otro artículo con 100 libras en la bodega. */
export async function nuevoArticuloConExistencia(
  dato: Pick<BodegaConExistencia, 'referencias' | 'bodegaId'> & { cuenta: CuentaDePrueba },
): Promise<string> {
  const articuloId = await crearArticulo(dato.cuenta.propietario, dato.referencias);
  const respuesta = await entrada(dato.cuenta.propietario, {
    bodegaId: dato.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  expect(respuesta.estado).toBe(201);
  return articuloId;
}

/** La existencia actual del artículo en el kardex (la saldo final), como texto. */
export async function existenciaDe(cuenta: CuentaDePrueba, articuloId: string): Promise<string> {
  const kardex = (await cuenta.propietario.get(`/api/inventarios/articulos/${articuloId}/kardex`)).cuerpo;
  return String(kardex.renglones.at(-1)?.saldoCantidad ?? '0');
}
