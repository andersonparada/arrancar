import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import type { EntornoApi } from './entorno-api.js';
import { crearArticulo, crearBodega, entrada } from './escenario-de-kardex.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './escenarios.js';
import { crearReferencias, type ReferenciasDeArticulo } from '../inventarios.soporte.js';

export const RECETAS = '/api/produccion/recetas';

export interface EscenarioDeProduccion {
  cuenta: CuentaDePrueba;
  referencias: ReferenciasDeArticulo;
  unidades: { libra: string; unidad: string; gramo: string };
  bodegaId: string;
}

/** Una cuenta con Producción, una bodega y las unidades del caso de la mermelada. */
export async function prepararProduccion(
  entorno: EntornoApi,
  nombre: string,
  modulos: string[] = [],
): Promise<EscenarioDeProduccion> {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: `propietario${nombre}`,
    modulos: ['terceros', 'libro-de-compras', 'inventarios', 'produccion', ...modulos],
  });
  const referencias = await crearReferencias(cuenta.propietario);
  const bodegaId = await crearBodega(cuenta.propietario);
  return conUnidades({ cuenta, referencias, bodegaId });
}

/** Suma a una cuenta con Producción y bodega las unidades del caso de la mermelada (la libra es la de sus artículos). */
export async function conUnidades(
  base: Pick<EscenarioDeProduccion, 'cuenta' | 'referencias' | 'bodegaId'>,
): Promise<EscenarioDeProduccion> {
  const { cuenta, referencias } = base;
  const lista = (await cuenta.propietario.get('/api/inventarios/unidades')).cuerpo as { id: string; nombre: string }[];
  const gramo = await cuenta.propietario.post('/api/inventarios/unidades', {
    ...{ nombre: 'Gramo', simbolo: 'g', magnitud: 'masa', factorALaReferencia: '0.00220462', activo: true },
  });
  expect(gramo.estado, JSON.stringify(gramo.cuerpo)).toBe(201);
  const unidad = lista.find((u) => u.nombre === 'Unidad')!.id;
  return { ...base, unidades: { libra: referencias.unidadBaseId, unidad, gramo: gramo.cuerpo.id } };
}

export const articulo = (e: EscenarioDeProduccion, unidadBaseId: string, cambios: Record<string, unknown> = {}) =>
  crearArticulo(e.cuenta.propietario, e.referencias, { unidadBaseId, ...cambios });

export async function comprar(
  e: EscenarioDeProduccion,
  renglonComprado: { articuloId: string; cantidad: string; costoTotal: string },
) {
  const renglones = [renglonComprado];
  const respuesta = await entrada(e.cuenta.propietario, { bodegaId: e.bodegaId, fecha: '2026-03-01', renglones });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}

export interface IngredienteDePrueba {
  articuloId: string;
  cantidad: string;
  unidadId: string;
  merma?: string;
}

export const renglon = ({ articuloId, cantidad, unidadId, merma }: IngredienteDePrueba, nombre = 'Ingrediente') => ({
  nombre,
  articulos: [{ articuloId, cantidad, unidadId, mermaPorcentaje: merma ?? '0', principal: true }],
});

export interface RecetaDePrueba {
  articuloId: string;
  nombre: string;
  unidadId: string;
  renglones: (ReturnType<typeof renglon> & { veces?: number; seEligeAlVender?: boolean; sePuedeQuitar?: boolean })[];
  seHace?: 'por_lote' | 'al_vender';
  rendimiento?: string;
  manoDeObra?: string;
  gastosIndirectos?: string;
  diasDeVida?: number;
}

export const datosDeReceta = (r: RecetaDePrueba) => ({
  articuloId: r.articuloId,
  nombre: r.nombre,
  seHace: r.seHace ?? 'por_lote',
  version: {
    rendimiento: r.rendimiento ?? '1',
    unidadId: r.unidadId,
    manoDeObra: r.manoDeObra ?? '0',
    gastosIndirectos: r.gastosIndirectos ?? '0',
    diasDeVida: r.diasDeVida ?? null,
    preparacion: null,
    renglones: r.renglones,
  },
});

export const crearReceta = (cliente: ClienteApi, receta: RecetaDePrueba) =>
  cliente.post(RECETAS, datosDeReceta(receta));

export const publicarReceta = (cliente: ClienteApi, recetaId: string, vigenteDesde = '2026-03-01') =>
  cliente.post(`${RECETAS}/${recetaId}/publicar`, { vigenteDesde });
