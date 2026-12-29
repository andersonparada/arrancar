/** PRO-4a: Recetas y producción apagado no cambia Ventas (`PRODUCCION.md` §4). */
import { describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  bananaSplit,
  lineasDe,
  prepararVentaConReceta,
  venderEnEfectivo,
} from './soporte/escenario-de-venta-con-receta.js';
import { articuloALaVenta, crearProducto } from './ventas-con-descarga.soporte.js';

const entorno = usarEntornoApi();

describe('con Recetas y producción apagado', () => {
  it('no se apaga con productos por receta, y apagado Ventas vende igual y lo de receta no se vende', async () => {
    const e = await prepararVentaConReceta(entorno, 'Apagado');
    const split = await bananaSplit(e);
    const gaseosa = await articuloALaVenta(e, 5);
    const modulo = `/api/plataforma/cuentas/${e.cuenta.cuentaId}/modulos/produccion`;
    const activar = (activo: boolean) =>
      comoPropietario('update cuentas_por_cobrar.productos set activo = $2 where id = $1', [split.productoId, activo]);

    const tiposEnExcel = async () => {
      const excel = await e.cuenta.propietario.get('/api/cuentas-por-cobrar/productos/exportar');
      return (await filasDeExcel(excel.cuerpo as Buffer)).map((fila) => fila[2]);
    };

    expect(await tiposEnExcel()).toContain('Se hace aquí (con receta)');
    const impedido = await entorno.soporte.delete(modulo);
    await activar(false);
    const apagado = await entorno.soporte.delete(modulo);
    await activar(true);
    const catalogo = await e.vendedor.get('/api/cuentas-por-cobrar/mostrador');
    const rechazada = await venderEnEfectivo(e, [{ productoId: split.productoId, precio: 35 }]);
    const normal = await venderEnEfectivo(e, [{ productoId: gaseosa.productoId, precio: 10 }]);

    expect(impedido.cuerpo.error.mensaje).toContain('se hacen al venderlos');
    expect(apagado.estado, JSON.stringify(apagado.cuerpo)).toBe(200);
    expect(catalogo.cuerpo).not.toHaveProperty('opciones');
    expect(await tiposEnExcel()).toContain('Platillo');
    expect(await tiposEnExcel()).not.toContain('Se hace aquí (con receta)');
    expect(rechazada.cuerpo.error.codigo).toBe('requiere_produccion');
    expect(normal.estado, JSON.stringify(normal.cuerpo)).toBe(201);
    expect(normal.cuerpo.avisos).toEqual([]);
    expect((await lineasDe(normal.cuerpo.id))[0]).toMatchObject({ estado: 'hecha', costo: '2.00' });

    // Apagado, la receta publicada no le manda a Productos cómo descargar.
    const alMomento = await e.cuenta.propietario.get('/api/cuentas-por-cobrar/productos/articulos-al-momento');
    expect(alMomento.cuerpo).toEqual([]);
    const deExistencia = { tipo: 'platillo', articuloId: split.articuloId, descarga: 'existencia' };
    expect(await crearProducto(e, deExistencia)).toEqual(expect.any(String));
  });
});
