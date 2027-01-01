/** Las recetas de varios productos y sus lotes: la canal de res del caso A de `PRODUCCION-VARIOS.md` §12. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import { FECHA } from './escenario-de-lotes.js';
import {
  articulo,
  comprar,
  publicarReceta,
  renglon,
  RECETAS,
  type EscenarioDeProduccion,
} from './escenario-de-produccion.js';

export interface Sale {
  nombre: string;
  precio: string;
  clase?: 'subproducto';
  unidadId?: string;
  /** La receta lo da en esta unidad de empaque; el artículo va en libras. */
  empaque?: { unidadId: string; factor: string };
  /** Lo que cambia del artículo (lotes, vencimiento). */
  articulo?: Record<string, unknown>;
  sinIva?: boolean;
  diasDeVida?: number;
}

export interface Despiece {
  recetaId: string;
  base: string;
  renglonId: string;
  /** El artículo de cada producto, por su nombre. */
  ids: Record<string, string>;
}

interface Pedido {
  salen: Sale[];
  tanda?: string;
  unidadId?: string;
  normal?: string | null;
  /** La materia prima, si ya existe. */
  base?: string;
}

export const CANAL: Sale[] = [
  { nombre: 'lomos', precio: '45' },
  { nombre: 'primera', precio: '34' },
  { nombre: 'segunda', precio: '27' },
  { nombre: 'costilla', precio: '22' },
  { nombre: 'hueso', precio: '4', clase: 'subproducto' },
  { nombre: 'sebo', precio: '2', clase: 'subproducto' },
];

/** Lo que pesó cada cosa de la canal de 480 libras. */
export const PESOS: Record<string, string> = {
  ...{ lomos: '45', primera: '115', segunda: '120', costilla: '60', hueso: '85', sebo: '30' },
};

/** Reemplaza las conversiones del artículo, como en su ficha. */
export async function ponerConversiones(
  e: EscenarioDeProduccion,
  articuloId: string,
  conversiones: { unidadId: string; factor: string }[],
) {
  const ruta = `/api/inventarios/articulos/${articuloId}/conversiones`;
  const respuesta = await e.cuenta.propietario.put(ruta, { conversiones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

export async function prepararDespiece(e: EscenarioDeProduccion, pedido: Pedido): Promise<Despiece> {
  const { salen, tanda = '480', unidadId = e.unidades.libra, normal = '95' } = pedido;
  const base = pedido.base ?? (await articulo(e, unidadId));
  const ids: Record<string, string> = {};
  for (const sale of salen) {
    ids[sale.nombre] = await articulo(e, sale.unidadId ?? e.unidades.libra, {
      ...{ tipoDeInventario: 'producto_terminado' },
      ...sale.articulo,
    });
    if (sale.empaque) await ponerConversiones(e, ids[sale.nombre]!, [sale.empaque]);
  }
  const productos = salen.map((sale) => ({
    ...{ articuloId: ids[sale.nombre]!, clase: sale.clase ?? 'principal' },
    unidadId: sale.empaque?.unidadId ?? sale.unidadId ?? e.unidades.libra,
    ...{ precioDeReferencia: sale.precio, sinIva: sale.sinIva ?? true, diasDeVida: sale.diasDeVida ?? null },
  }));
  const materia = { ...renglon({ articuloId: base, cantidad: tanda, unidadId }, 'Materia prima'), esBase: true };
  const creada = await e.cuenta.propietario.post(RECETAS, {
    ...{ rinde: 'varios', nombre: `Despiece ${randomUUID()}`, seHace: 'por_lote' },
    version: { rendimiento: tanda, unidadId, rendimientoNormal: normal, renglones: [materia], productos },
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const recetaId = creada.cuerpo.id as string;
  expect((await publicarReceta(e.cuenta.propietario, recetaId)).estado).toBe(200);
  const ficha = await e.cuenta.propietario.get(`${RECETAS}/${recetaId}`);
  return { recetaId, base, ids, renglonId: ficha.cuerpo.versiones[0].renglones[0].id as string };
}

/** Compra la materia prima. */
export const comprarBase = (e: EscenarioDeProduccion, d: Despiece, { cantidad = '480', costoTotal = '8640.00' } = {}) =>
  comprar(e, { articuloId: d.base, cantidad, costoTotal });

export interface LoteEscrito {
  usada?: string;
  /** Lo bueno de cada producto, por su nombre. */
  salieron?: Record<string, string>;
  /** Lo dañado, por el nombre. */
  danado?: Record<string, string>;
  /** Lo demás de la solicitud que la prueba cambia. */
  cambios?: Record<string, unknown>;
}

export function loteDeVarios(
  e: EscenarioDeProduccion,
  d: Despiece,
  { usada = '480', salieron = PESOS, danado = {}, cambios = {} }: LoteEscrito = {},
) {
  const nombres = [...new Set([...Object.keys(salieron), ...Object.keys(danado)])];
  return {
    ...{ claveDeCaptura: randomUUID(), recetaId: d.recetaId, fecha: FECHA },
    ...{ bodegaDeInsumosId: e.bodegaId, bodegaDeProductoId: e.bodegaId },
    consumos: [{ renglonId: d.renglonId, articuloId: d.base, usada }],
    productos: nombres.map((nombre) => ({
      ...{ articuloId: d.ids[nombre]!, cantidadBuena: salieron[nombre] ?? '0' },
      ...(danado[nombre] ? { cantidadDanada: danado[nombre], causaDelDanado: 'caso_fortuito' } : {}),
    })),
    ...cambios,
  };
}

/** El costo actual de cada producto de la ficha, por el nombre que tiene en el despiece. */
export function costosDe(d: Despiece, orden: { productos: { articuloId: string; costo: string }[] }) {
  const nombres = new Map(Object.entries(d.ids).map(([nombre, id]) => [id, nombre]));
  return Object.fromEntries(orden.productos.map((p) => [nombres.get(p.articuloId)!, p.costo]));
}

/** Lo que vale en bodega un artículo, según el kardex. */
export async function valorDe(articuloId: string): Promise<string> {
  const [fila] = await comoPropietario<{ valor: string }>(
    'select valor::text from inventarios.saldos_de_articulos where articulo_id = $1',
    [articuloId],
  );
  return fila?.valor ?? '0.00';
}
