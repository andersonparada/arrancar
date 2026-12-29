/** PRO-4a: lo que se hace al momento de venderlo descarga sus ingredientes (`PRODUCCION.md` §8.1 y §14). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisarMes } from './soporte/escenario-de-cierres.js';
import { primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import {
  BANDEJA,
  bananaSplit,
  comprar,
  existencias,
  insumo,
  lineasDe,
  platillo,
  preparacionesDe,
  prepararVentaConReceta,
  venderEnEfectivo,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import { articuloALaVenta, existenciaDe, salidasDe } from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConReceta;

beforeAll(async () => {
  e = await prepararVentaConReceta(entorno, 'Recetas');
});

describe('vender lo que se hace al momento', () => {
  it('descarga los ingredientes, guarda lo preparado y cuesta 21.83', async () => {
    const split = await bananaSplit(e);

    const venta = await venderEnEfectivo(e, [{ productoId: split.productoId, precio: 35 }]);

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(await lineasDe(venta.cuerpo.id)).toMatchObject([{ descarga: 'receta', estado: 'hecha', costo: '21.83' }]);
    expect(await existencias([split.banano, split.fresa, split.vainilla, split.crema])).toEqual([
      9, 9.5833, 9.7917, 9.9375,
    ]);
    expect(await existenciaDe(split.articuloId)).toBe(0);
    expect(await preparacionesDe(venta.cuerpo.id)).toEqual([{ vigente: true, renglones: 4 }]);
    expect(await salidasDe(venta.cuerpo.id)).toHaveLength(1);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });

  it('el mismo artículo suelto y dentro de la receta sale dos veces y cada línea lleva su costo', async () => {
    const split = await bananaSplit(e);
    const suelto = await e.cuenta.propietario.post('/api/cuentas-por-cobrar/productos', {
      ...{ nombre: 'Banano suelto', codigo: null, tipo: 'articulo', articuloId: split.banano, descarga: null },
      ...{ precio: '2.00', categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada' },
      ...{ activo: true, componentes: [] },
    });

    const venta = await venderEnEfectivo(e, [
      { productoId: suelto.cuerpo.id, precio: 2 },
      { productoId: split.productoId, precio: 35 },
    ]);

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(await lineasDe(venta.cuerpo.id)).toMatchObject([
      { descarga: 'existencia', costo: '1.00' },
      { descarga: 'receta', costo: '21.83' },
    ]);
    expect(await existenciaDe(split.banano)).toBe(8);
  });

  it('si falta un ingrediente, esa línea queda completa por descargar, sale lo demás y el mes no se cierra', async () => {
    const split = await bananaSplit(e, { sinVainilla: true });
    const gaseosa = await articuloALaVenta(e, 5);

    const venta = await venderEnEfectivo(e, [
      { productoId: gaseosa.productoId, precio: 10 },
      { productoId: split.productoId, precio: 35 },
    ]);

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect(venta.cuerpo.avisos).toEqual([expect.stringContaining('falta Helado de vainilla')]);
    expect((await lineasDe(venta.cuerpo.id)).map((l) => l.estado)).toEqual(['hecha', 'pendiente']);
    expect(await existencias([gaseosa.articuloId, split.banano, split.fresa])).toEqual([4, 10, 10]);
    const revision = await revisarMes(e.cuenta.propietario, primerDiaDelMes(0));
    expect(revision.cuerpo.hallazgos).toEqual(
      expect.arrayContaining([expect.objectContaining({ codigo: 'descargas_pendientes' })]),
    );

    const bandeja = (await e.cuenta.propietario.get(`${BANDEJA}?estado=pendiente`)).cuerpo.lineas;
    const pendiente = bandeja.find((l: { ventaId: string }) => l.ventaId === venta.cuerpo.id);
    expect(pendiente.ingredientes).toMatchObject([
      { nombre: 'Banano', cantidad: '1.0000', disponible: '10.0000' },
      { nombre: 'Helado de fresa' },
      { nombre: 'Helado de vainilla', disponible: '0.0000' },
      { nombre: 'Crema' },
    ]);
    const todavia = await e.cuenta.propietario.post(BANDEJA, { lineas: [{ lineaId: pendiente.lineaId }] });
    expect(todavia.cuerpo[0]).toMatchObject({ descargada: false, codigo: 'sin_existencia' });
    expect(todavia.cuerpo[0].mensaje).toContain('falta Helado de vainilla');

    await comprar(e, split.vainilla, { cantidad: '10', costoTotal: '300.00' });
    const hecha = await e.cuenta.propietario.post(BANDEJA, { lineas: [{ lineaId: pendiente.lineaId }] });

    expect(hecha.cuerpo, JSON.stringify(hecha.cuerpo)).toMatchObject([{ descargada: true }]);
    expect((await lineasDe(venta.cuerpo.id))[1]).toMatchObject({ estado: 'hecha', costo: '21.83' });
    expect(await preparacionesDe(venta.cuerpo.id)).toHaveLength(1);
  });

  it('dos cajas a la vez con el último banano: una sale y la otra queda por descargar', async () => {
    const otro = await insumo(e, { cantidad: '1', costoTotal: '1.00', unidadBaseId: e.unidades.unidad });
    const licuado = await platillo(e, '15.00', [
      { nombre: 'Banano', articuloId: otro, cantidad: '1', unidadId: e.unidades.unidad },
    ]);

    const ventas = await Promise.all(
      [1, 2].map(() => venderEnEfectivo(e, [{ productoId: licuado.productoId, precio: 15 }])),
    );

    expect(ventas.map((v) => v.estado)).toEqual([201, 201]);
    const estados = await Promise.all(ventas.map(async (v) => (await lineasDe(v.cuerpo.id))[0]!.estado));
    expect(estados.sort()).toEqual(['hecha', 'pendiente']);
    expect(await existenciaDe(otro)).toBe(0);
  });

  it('el concreto de 6.5 m3 cuesta 6,387.85', async () => {
    const { unidad } = e.unidades;
    const cemento = await insumo(e, { cantidad: '100', costoTotal: '8500.00', unidadBaseId: unidad });
    const arena = await insumo(e, { cantidad: '10', costoTotal: '1600.00', unidadBaseId: unidad });
    const piedrin = await insumo(e, { cantidad: '10', costoTotal: '2100.00', unidadBaseId: unidad });
    const concreto = await platillo(e, '1000.00', [
      { nombre: 'Cemento', articuloId: cemento, cantidad: '8.5', unidadId: unidad, merma: '2' },
      { nombre: 'Arena', articuloId: arena, cantidad: '0.55', unidadId: unidad },
      { nombre: 'Piedrín', articuloId: piedrin, cantidad: '0.75', unidadId: unidad },
    ]);

    const venta = await venderEnEfectivo(e, [{ productoId: concreto.productoId, cantidad: '6.5', precio: 1000 }]);

    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    expect((await lineasDe(venta.cuerpo.id))[0]).toMatchObject({ costo: '6387.85' });
  });

  it('al cambiar la forma de la receta, el producto cambia en el mismo paso', async () => {
    const split = await bananaSplit(e);

    const respuesta = await e.cuenta.propietario.post(`/api/produccion/recetas/${split.recetaId}/cambiar-forma`);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const [producto] = await comoPropietario<{ descarga: string }>(
      'select descarga from cuentas_por_cobrar.productos where id = $1',
      [split.productoId],
    );
    expect(producto!.descarga).toBe('existencia');
  });

  it('cuenta lo preparado y vendido con su costo, y lo anuncia a quien anula', async () => {
    const split = await bananaSplit(e);
    const venta = await venderEnEfectivo(e, [{ productoId: split.productoId, cantidad: '2', precio: 35 }]);
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);

    const preparados = await e.cuenta.propietario.get(`/api/produccion/recetas/${split.recetaId}/preparados`);
    const paraAnular = await e.cuenta.propietario.get(`/api/cuentas-por-cobrar/ventas/${venta.cuerpo.id}/anulacion`);

    expect(preparados.cuerpo, JSON.stringify(preparados.cuerpo)).toEqual({
      unidad: 'Unidad',
      esteMes: { cantidad: '2.0000', costo: '43.67', costoPorUnidad: '21.84' },
      total: { cantidad: '2.0000', costo: '43.67', costoPorUnidad: '21.84' },
    });
    const nombres = (paraAnular.cuerpo.ingredientesAlMomento as { nombre: string }[]).map((i) => i.nombre);
    expect(nombres).toEqual(['Banano', 'Crema', 'Helado de fresa', 'Helado de vainilla']);
  });
});
