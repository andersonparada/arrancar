/** PRO-QA: lo que tiene receta «al momento de venderlo» no se guarda como producto que descuenta existencia. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearArticulo } from './soporte/escenario-de-kardex.js';
import { crearReceta, publicarReceta, renglon } from './soporte/escenario-de-produccion.js';
import {
  insumo,
  prepararVentaConReceta,
  venderEnEfectivo,
  type EscenarioConReceta,
} from './soporte/escenario-de-venta-con-receta.js';
import { crearProducto, ingresar } from './ventas-con-descarga.soporte.js';

const PRODUCTOS = '/api/cuentas-por-cobrar/productos';

const entorno = usarEntornoApi();
let e: EscenarioConReceta;

beforeAll(async () => {
  e = await prepararVentaConReceta(entorno, 'Momento');
});

async function recetaSinPublicar(tipoDeInventario = 'producto_terminado') {
  const { unidad } = e.unidades;
  const banano = await insumo(e, { cantidad: '10', costoTotal: '10.00', unidadBaseId: unidad });
  const articuloId = await crearArticulo(e.cuenta.propietario, e.referencias, {
    ...{ unidadBaseId: unidad, tipoDeInventario },
  });
  const receta = await crearReceta(e.cuenta.propietario, {
    ...{ articuloId, nombre: `Licuado ${articuloId}`, unidadId: unidad, seHace: 'al_vender' },
    renglones: [renglon({ articuloId: banano, cantidad: '1', unidadId: unidad }, 'Banano')],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  return { articuloId, recetaId: receta.cuerpo.id as string };
}

const producto = (articuloId: string, cambios: Record<string, unknown>) => ({
  ...{ nombre: `Producto ${articuloId}`, codigo: null, tipo: 'platillo', articuloId, descarga: null },
  ...{ precio: '15.00', categoriaDeVenta: null, conceptoDeIngresoId: null, claseFiscal: 'gravada' },
  ...{ activo: true, componentes: [], ...cambios },
});

const delArticulo = async (articuloId: string) => {
  const lista = (await e.cuenta.propietario.get(PRODUCTOS)).cuerpo as { articuloId: string; descarga: string }[];
  return lista.find((p) => p.articuloId === articuloId)!;
};

describe('productos de lo que se hace al momento', () => {
  it('con la receta en uso, solo se guarda «al momento de venderlo», ni como platillo ni como artículo', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar();
    expect((await publicarReceta(e.cuenta.propietario, recetaId)).estado).toBe(200);

    const lista = await e.cuenta.propietario.get(`${PRODUCTOS}/articulos-al-momento`);
    const omitida = await e.cuenta.propietario.post(PRODUCTOS, producto(articuloId, {}));
    const comoArticulo = await e.cuenta.propietario.post(PRODUCTOS, producto(articuloId, { tipo: 'articulo' }));
    const bien = await e.cuenta.propietario.post(PRODUCTOS, producto(articuloId, { descarga: 'receta' }));

    expect(lista.cuerpo).toContain(articuloId);
    for (const rechazada of [omitida, comoArticulo]) {
      expect(rechazada.estado, JSON.stringify(rechazada.cuerpo)).toBe(400);
      expect(rechazada.cuerpo.error.mensaje).toContain('«Al momento de venderlo»');
    }
    expect(bien.estado, JSON.stringify(bien.cuerpo)).toBe(201);
  });

  it('el que ya se guardó mal y tiene ventas se puede corregir', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar();
    const productoId = await crearProducto(e, { tipo: 'platillo', articuloId, descarga: 'existencia' });
    await ingresar(e, { articuloId, cantidad: 5 });
    const venta = await venderEnEfectivo(e, [{ productoId, precio: 10 }]);
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await publicarReceta(e.cuenta.propietario, recetaId);
    await comoPropietario('update cuentas_por_cobrar.productos set descarga = $2 where id = $1', [
      productoId,
      'existencia',
    ]);
    const antes = await delArticulo(articuloId);

    const corregido = await e.cuenta.propietario.put(
      `${PRODUCTOS}/${productoId}`,
      producto(articuloId, { descarga: 'receta' }),
    );

    expect(antes.descarga).toBe('existencia');
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect((await delArticulo(articuloId)).descarga).toBe('receta');
  });

  it('al publicar la receta, el producto que ya existía pasa a sacar los ingredientes', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar();
    await crearProducto(e, { tipo: 'platillo', articuloId, descarga: 'existencia' });

    const publicada = await publicarReceta(e.cuenta.propietario, recetaId);

    expect(publicada.cuerpo.avisos).toEqual([expect.stringContaining('se cambió cómo se descarga')]);
    expect((await delArticulo(articuloId)).descarga).toBe('receta');
  });

  it('también el de tipo artículo, aunque tenga ventas, al publicar y al reactivar la receta', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar();
    const productoId = await crearProducto(e, { tipo: 'articulo', articuloId, descarga: null });
    await ingresar(e, { articuloId, cantidad: 5 });
    expect((await venderEnEfectivo(e, [{ productoId, precio: 10 }])).estado).toBe(201);
    const ruta = `/api/produccion/recetas/${recetaId}`;

    const publicada = await publicarReceta(e.cuenta.propietario, recetaId);
    expect(publicada.cuerpo.avisos).toEqual([expect.stringContaining('se cambió cómo se descarga')]);
    expect(await delArticulo(articuloId)).toMatchObject({ tipo: 'platillo', descarga: 'receta' });
    await e.cuenta.propietario.post(`${ruta}/inactivar`, {});
    await comoPropietario(
      "update cuentas_por_cobrar.productos set tipo = 'articulo', descarga = 'existencia' where id = $1",
      [productoId],
    );
    const reactivada = await e.cuenta.propietario.post(`${ruta}/reactivar`, {});

    expect(reactivada.cuerpo.avisos).toEqual([expect.stringContaining('se cambió cómo se descarga')]);
    expect(await delArticulo(articuloId)).toMatchObject({ tipo: 'platillo', descarga: 'receta' });
  });

  it('el artículo que no es producto terminado, ya convertido en platillo, se sigue pudiendo editar', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar('mercaderia');
    const productoId = await crearProducto(e, { tipo: 'articulo', articuloId, descarga: null });
    expect((await publicarReceta(e.cuenta.propietario, recetaId)).estado).toBe(200);
    const convertido = producto(articuloId, { descarga: 'receta', precio: '18.00' });

    const conPrecioNuevo = await e.cuenta.propietario.put(`${PRODUCTOS}/${productoId}`, convertido);
    const inactivado = await e.cuenta.propietario.put(`${PRODUCTOS}/${productoId}`, { ...convertido, activo: false });

    expect(conPrecioNuevo.estado, JSON.stringify(conPrecioNuevo.cuerpo)).toBe(200);
    expect(conPrecioNuevo.cuerpo).toMatchObject({ tipo: 'platillo', precio: '18.00' });
    expect(inactivado.estado, JSON.stringify(inactivado.cuerpo)).toBe(200);
  });

  it('si la receta rige más adelante, se avisa que mientras tanto no se vende', async () => {
    const { recetaId } = await recetaSinPublicar();

    const publicada = await publicarReceta(e.cuenta.propietario, recetaId, '2099-01-01');

    expect(publicada.cuerpo.avisos).toEqual([expect.stringContaining('rige desde el 01/01/2099')]);
  });

  it('un producto sin existencia no se vincula a un artículo que se hace al momento', async () => {
    const { articuloId, recetaId } = await recetaSinPublicar();
    await publicarReceta(e.cuenta.propietario, recetaId);
    const productoId = await crearProducto(e, { tipo: 'bien_sin_existencia', articuloId: null, descarga: null });

    const vinculado = await e.cuenta.propietario.post(`${PRODUCTOS}/${productoId}/vincular-articulo`, { articuloId });

    expect(vinculado.estado, JSON.stringify(vinculado.cuerpo)).toBe(400);
    expect(vinculado.cuerpo.error.mensaje).toContain('«Se hace aquí (con receta)»');
  });
});
