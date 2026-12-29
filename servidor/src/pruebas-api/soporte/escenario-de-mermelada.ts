import { expect } from 'vitest';
import {
  articulo,
  comprar,
  crearReceta,
  publicarReceta,
  renglon,
  type EscenarioDeProduccion,
} from './escenario-de-produccion.js';

/** El caso A de `PRODUCCION.md` §14.1: la mermelada de 100 frascos, con sus insumos en la bodega y la receta publicada. */
export async function prepararMermelada(e: EscenarioDeProduccion) {
  const { libra, unidad, gramo } = e.unidades;
  const fresa = await articulo(e, libra);
  const azucar = await articulo(e, libra);
  const pectina = await articulo(e, gramo);
  const frascos = await articulo(e, unidad);
  const producto = await articulo(e, unidad, {
    ...{ manejaLotes: true, manejaVencimiento: true, tipoDeInventario: 'producto_terminado' },
  });
  await comprar(e, { articuloId: fresa, cantidad: '200', costoTotal: '1600.00' });
  await comprar(e, { articuloId: azucar, cantidad: '100', costoTotal: '450.00' });
  await comprar(e, { articuloId: pectina, cantidad: '1000', costoTotal: '120.00' });
  await comprar(e, { articuloId: frascos, cantidad: '200', costoTotal: '500.00' });
  const receta = await crearReceta(e.cuenta.propietario, {
    ...{ articuloId: producto, nombre: `Mermelada ${producto}`, unidadId: unidad, rendimiento: '100' },
    ...{ manoDeObra: '150.00', gastosIndirectos: '60.00', diasDeVida: 180 },
    renglones: [
      renglon({ articuloId: fresa, cantidad: '60', unidadId: libra, merma: '20' }, 'Fresa'),
      renglon({ articuloId: azucar, cantidad: '40', unidadId: libra }, 'Azúcar'),
      renglon({ articuloId: pectina, cantidad: '500', unidadId: gramo }, 'Pectina'),
      renglon({ articuloId: frascos, cantidad: '100', unidadId: unidad }, 'Frascos'),
    ],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  const recetaId = receta.cuerpo.id as string;
  expect((await publicarReceta(e.cuenta.propietario, recetaId)).estado).toBe(200);
  const renglones = (await e.cuenta.propietario.get(`/api/produccion/recetas/${recetaId}`)).cuerpo.versiones[0]
    .renglones as { id: string; nombre: string }[];
  const [deFresa, deAzucar, dePectina, deFrascos] = renglones.map((r) => r.id);
  return {
    ...{ recetaId, producto, fresa, azucar, pectina, frascos },
    renglones: { fresa: deFresa!, azucar: deAzucar!, pectina: dePectina!, frascos: deFrascos! },
  };
}

export type Mermelada = Awaited<ReturnType<typeof prepararMermelada>>;
