import { expect } from 'vitest';
import {
  crearProducto,
  existenciaDe,
  prepararDescarga,
  type EscenarioConDescarga,
} from '../ventas-con-descarga.soporte.js';
import { P, VENTAS, ventaDe } from '../ventas-y-cobros.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { HOY } from './escenario-de-documentos.js';
import { crearArticulo, entrada } from './escenario-de-kardex.js';
import { crearReceta, publicarReceta, renglon } from './escenario-de-produccion.js';

/** Ventas con Recetas y producción: la caja descarga de su bodega lo que lleva cada cosa. */
export interface EscenarioConReceta extends EscenarioConDescarga {
  unidades: { libra: string; unidad: string; onza: string };
}

export async function prepararVentaConReceta(
  entorno: EntornoApi,
  nombre: string,
  modulos: string[] = [],
): Promise<EscenarioConReceta> {
  const e = await prepararDescarga(entorno, nombre, ['produccion', ...modulos]);
  const lista = (await e.cuenta.propietario.get('/api/inventarios/unidades')).cuerpo as {
    id: string;
    nombre: string;
  }[];
  const de = (unidad: string) => lista.find((u) => u.nombre === unidad)!.id;
  return { ...e, unidades: { libra: e.referencias.unidadBaseId, unidad: de('Unidad'), onza: de('Onza') } };
}

/** Un artículo con lo que se compró de él, hoy (así solo hay un mes por cerrar). */
export async function insumo(
  e: EscenarioConReceta,
  compra: { cantidad: string; costoTotal: string; unidadBaseId?: string } | null,
): Promise<string> {
  const unidadBaseId = compra?.unidadBaseId ?? e.unidades.libra;
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, { unidadBaseId });
  if (compra) await comprar(e, articuloId, compra);
  return articuloId;
}

export async function comprar(
  e: EscenarioConReceta,
  articuloId: string,
  { cantidad, costoTotal }: { cantidad: string; costoTotal: string },
): Promise<void> {
  const renglones = [{ articuloId, cantidad, costoTotal }];
  const respuesta = await entrada(e.cuenta.propietario, { bodegaId: e.bodegaId, fecha: HOY, renglones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

export interface Ingrediente {
  nombre: string;
  articuloId: string;
  cantidad: string;
  unidadId: string;
  merma?: string;
}

/** Un platillo que se hace al venderlo, con su receta publicada y su precio. */
export async function platillo(e: EscenarioConReceta, precio: string, ingredientes: Ingrediente[]) {
  const unidadBaseId = e.unidades.unidad;
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
    unidadBaseId,
    tipoDeInventario: 'producto_terminado',
  });
  const receta = await crearReceta(e.cuenta.propietario, {
    ...{ articuloId, nombre: `Receta ${articuloId}`, unidadId: unidadBaseId, seHace: 'al_vender' },
    renglones: ingredientes.map((ingrediente) => renglon(ingrediente, ingrediente.nombre)),
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  expect((await publicarReceta(e.cuenta.propietario, receta.cuerpo.id)).estado).toBe(200);
  const productoId = await crearProducto(e, { tipo: 'platillo', articuloId, descarga: 'receta', precio });
  return { articuloId, productoId, recetaId: receta.cuerpo.id as string };
}

export interface Pedida {
  productoId: string;
  cantidad?: string;
  precio: number;
}

/** Vende en efectivo, de contado. */
export const venderEnEfectivo = (e: EscenarioConReceta, pedidas: Pedida[]) => {
  const total = pedidas.reduce((suma, p) => suma + p.precio * Number(p.cantidad ?? '1'), 0);
  return e.vendedor.post(
    VENTAS,
    ventaDe(e, {
      lineas: pedidas.map(({ productoId, cantidad = '1' }) => ({ productoId, cantidad })),
      pagos: [{ medioId: e.medios.efectivo, monto: total.toFixed(2) }],
    }),
  );
};

/** Cómo quedó cada línea de la venta, en su orden. */
export const lineasDe = (ventaId: string) =>
  comoPropietario<{ id: string; descarga: string; estado: string; costo: string | null }>(
    `select id, descarga, estado_de_descarga as estado, costo_al_registrar::text as costo
       from cuentas_por_cobrar.lineas_de_venta where venta_id = $1 order by orden`,
    [ventaId],
  );

export const preparacionesDe = (ventaId: string) =>
  comoPropietario<{ vigente: boolean; renglones: number }>(
    `select p.vigente, count(r.id)::int as renglones from produccion.preparaciones p
       join produccion.renglones_de_preparacion r on r.preparacion_id = p.id
      where p.venta_id = $1 group by p.id, p.vigente`,
    [ventaId],
  );

export const existencias = (articulos: readonly string[]) => Promise.all(articulos.map(existenciaDe));

export const BANDEJA = `/api/${P}/por-descargar`;

/** El caso C de §14.1: el banana split de Q35.00, sin la cereza. */
export async function bananaSplit(e: EscenarioConReceta, { sinVainilla = false } = {}) {
  const { unidad, onza } = e.unidades;
  const banano = await insumo(e, { cantidad: '10', costoTotal: '10.00', unidadBaseId: unidad });
  const fresa = await insumo(e, { cantidad: '10', costoTotal: '320.00' });
  const vainilla = await insumo(e, sinVainilla ? null : { cantidad: '10', costoTotal: '300.00' });
  const crema = await insumo(e, { cantidad: '10', costoTotal: '200.00' });
  const producto = await platillo(e, '35.00', [
    { nombre: 'Banano', articuloId: banano, cantidad: '1', unidadId: unidad },
    { nombre: 'Helado de fresa', articuloId: fresa, cantidad: '6', unidadId: onza, merma: '10' },
    { nombre: 'Helado de vainilla', articuloId: vainilla, cantidad: '3.3333', unidadId: onza },
    { nombre: 'Crema', articuloId: crema, cantidad: '1', unidadId: onza },
  ]);
  return { ...producto, banano, fresa, vainilla, crema };
}
