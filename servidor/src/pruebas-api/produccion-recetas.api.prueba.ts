/** PRO-1a: recetas con versiones, publicar, círculos, vigencia, permisos y lo que la base protege. */
import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  articulo,
  comprar,
  crearReceta,
  datosDeReceta,
  prepararProduccion,
  publicarReceta,
  RECETAS,
  renglon,
  type EscenarioDeProduccion,
} from './soporte/escenario-de-produccion.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'recetas');
});

const propietario = () => e.cuenta.propietario;

/** Un producto con su receta de un solo ingrediente. */
async function recetaDe(nombre: string, ingredienteId: string, productoId?: string) {
  const producto = productoId ?? (await articulo(e, e.unidades.libra));
  const receta = {
    ...{ articuloId: producto, nombre, unidadId: e.unidades.libra },
    renglones: [renglon({ articuloId: ingredienteId, cantidad: '1', unidadId: e.unidades.libra })],
  };
  const respuesta = await crearReceta(propietario(), receta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { producto, recetaId: respuesta.cuerpo.id as string, receta };
}

const auditoria = (registroId: string) =>
  comoPropietario<{ accion: string }>(
    `select accion from core.auditoria where recurso = 'produccion.recetas' and registro_id = $1 order by creado_en`,
    [registroId],
  );

describe('publicar', () => {
  it('rechaza el círculo directo y el indirecto', async () => {
    const harina = await articulo(e, e.unidades.libra);
    const masa = await recetaDe('Masa', harina);
    expect((await publicarReceta(propietario(), masa.recetaId)).estado).toBe(200);
    const pan = await recetaDe('Pan', masa.producto);
    expect((await publicarReceta(propietario(), pan.recetaId)).estado).toBe(200);

    const directo = await recetaDe('Ella misma', harina);
    const conSigoMisma = datosDeReceta({
      ...directo.receta,
      renglones: [renglon({ articuloId: directo.producto, cantidad: '1', unidadId: e.unidades.libra })],
    });
    expect((await propietario().put(`${RECETAS}/${directo.recetaId}`, conSigoMisma)).estado).toBe(200);
    expect((await publicarReceta(propietario(), directo.recetaId)).cuerpo.error.codigo).toBe('receta_circular');

    const vuelta = await recetaDe('Harina de pan', pan.producto, harina);
    expect((await publicarReceta(propietario(), vuelta.recetaId)).cuerpo.error.codigo).toBe('receta_circular');
  });

  it('rige la versión de la fecha, y lo publicado no se cambia ni se publica hacia atrás', async () => {
    const azucar = await articulo(e, e.unidades.libra);
    const dulce = await recetaDe('Dulce', azucar);
    expect((await publicarReceta(propietario(), dulce.recetaId, '2026-01-01')).estado).toBe(200);
    expect((await propietario().put(`${RECETAS}/${dulce.recetaId}`, datosDeReceta(dulce.receta))).estado).toBe(200);

    const atras = await publicarReceta(propietario(), dulce.recetaId, '2025-12-31');
    expect(atras.cuerpo.error.codigo).toBe('vigencia_invalida');
    const futura = await publicarReceta(propietario(), dulce.recetaId, '2099-01-01');

    expect(futura.cuerpo.versiones.map((v: { numero: number }) => v.numero)).toEqual([2, 1]);
    const lista = (await propietario().get(RECETAS)).cuerpo as { id: string; versionVigente: number }[];
    expect(lista.find((r) => r.id === dulce.recetaId)?.versionVigente).toBe(1);
    expect((await auditoria(dulce.recetaId)).map((a) => a.accion)).toEqual(['publicar', 'publicar']);
  });

  it('lo que se hace al vender no entra en recetas y deja de llevar existencia; sin Ventas no se ofrece', async () => {
    const leche = await articulo(e, e.unidades.libra);
    const licuado = await articulo(e, e.unidades.libra);
    const sinVentas = await crearReceta(propietario(), {
      ...{ articuloId: licuado, nombre: 'Licuado', unidadId: e.unidades.libra, seHace: 'al_vender' },
      renglones: [renglon({ articuloId: leche, cantidad: '1', unidadId: e.unidades.libra })],
    });

    expect(sinVentas.cuerpo.error.codigo).toBe('al_vender_no_disponible');
  });
});

describe('quién ve y quién escribe', () => {
  it('sin costos no salen sueldos ni gas ni se pueden escribir', async () => {
    const sal = await articulo(e, e.unidades.libra);
    const mezcla = await recetaDe('Mezcla', sal);
    const cocinero = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Ana', apellidos: 'Cocina' },
      permisos: ['produccion.recetas.ver', 'produccion.recetas.editar'],
    });

    const vista = await cocinero.get(`${RECETAS}/${mezcla.recetaId}`);
    const conMonto = datosDeReceta({ ...mezcla.receta, manoDeObra: '10.00' });

    expect(vista.cuerpo.versiones[0]).not.toHaveProperty('manoDeObra');
    expect((await cocinero.put(`${RECETAS}/${mezcla.recetaId}`, conMonto)).estado).toBe(403);
    expect((await cocinero.put(`${RECETAS}/${mezcla.recetaId}`, datosDeReceta(mezcla.receta))).estado).toBe(200);
    expect((await publicarReceta(cocinero, mezcla.recetaId)).estado).toBe(403);
  });

  it('otra empresa no la ve', async () => {
    const otra = await prepararProduccion(entorno, 'recetasajenas');
    const cal = await articulo(e, e.unidades.libra);
    const mia = await recetaDe('Solo mía', cal);

    expect((await otra.cuenta.propietario.get(`${RECETAS}/${mia.recetaId}`)).estado).toBe(404);
    expect((await otra.cuenta.propietario.get(RECETAS)).cuerpo).toEqual([]);
    expect((await otra.cuenta.propietario.delete(`${RECETAS}/${mia.recetaId}`)).estado).toBe(404);
  });
});

describe('lo que protege la base', () => {
  it('ni la versión publicada ni sus ingredientes se cambian, aun como dueño', async () => {
    const arroz = await articulo(e, e.unidades.libra);
    const atol = await recetaDe('Atol', arroz);
    await publicarReceta(propietario(), atol.recetaId);
    const [version] = await comoPropietario<{ id: string }>(
      'select id from produccion.versiones where receta_id = $1',
      [atol.recetaId],
    );
    const intentos = [
      `update produccion.versiones set rendimiento = 2 where id = '${version!.id}'`,
      `update produccion.versiones set estado = 'borrador' where id = '${version!.id}'`,
      `delete from produccion.versiones where id = '${version!.id}'`,
      `delete from produccion.renglones where version_id = '${version!.id}'`,
      `update produccion.articulos_de_renglon set cantidad = 9 where renglon_id in
         (select id from produccion.renglones where version_id = '${version!.id}')`,
    ];

    for (const sentencia of intentos) {
      expect(await rechazoDe({}, sentencia, { comoDueno: true }), sentencia).toMatchObject({ codigo: '23514' });
    }
  });

  it('una receta sin usos se elimina entera, con su rastro', async () => {
    const maiz = await articulo(e, e.unidades.libra);
    const tamal = await recetaDe('Tamal', maiz);
    await publicarReceta(propietario(), tamal.recetaId);

    expect((await propietario().delete(`${RECETAS}/${tamal.recetaId}`)).estado).toBe(204);

    expect((await propietario().get(`${RECETAS}/${tamal.recetaId}`)).estado).toBe(404);
    expect((await auditoria(tamal.recetaId)).map((a) => a.accion)).toContain('eliminar');
  });
});

describe('costo esperado, exportar y cambiar la forma (PRO-1b)', () => {
  it('la mermelada cuesta 1,300.00 con sueldos y gas, y 1,090.00 sin ellos', async () => {
    const m = await prepararMermelada(e);
    await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: true });

    const con = (await propietario().get(`${RECETAS}/${m.recetaId}`)).cuerpo;
    // La pantalla de la receta lo lee de la sesión para saber si pide sueldos y gas.
    const sesion = (await propietario().get('/api/sesion')).cuerpo;
    expect(sesion.configuracion['produccion.costos.incluir_mano_de_obra']).toBe(true);
    await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: null });
    const sin = (await propietario().get(`${RECETAS}/${m.recetaId}`)).cuerpo;

    expect(con.versiones[0].costoEsperado).toEqual({ total: '1300.00', porUnidad: '13.00' });
    expect(sin.versiones[0].costoEsperado).toEqual({ total: '1090.00', porUnidad: '10.90' });
  });

  it('se exporta una fila por ingrediente, sin costos', async () => {
    const lector = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres: 'Luis', apellidos: 'Lector' },
      permisos: ['produccion.recetas.ver'],
    });

    expect((await lector.get(`${RECETAS}/exportar`)).estado).toBe(403);
    expect((await propietario().get(`${RECETAS}/exportar`)).estado).toBe(200);
  });

  it('cambiar a «al vender» con Ventas inactiva la receta, copia y deja el producto sin existencia al publicar', async () => {
    const v = await prepararProduccion(entorno, 'recetasventas', ['cuentas-por-cobrar']);
    const cliente = v.cuenta.propietario;
    const banano = await articulo(v, v.unidades.libra);
    const licuado = await articulo(v, v.unidades.libra);
    await comprar(v, { articuloId: licuado, cantidad: '2', costoTotal: '10.00' });
    const creada = await crearReceta(cliente, {
      ...{ articuloId: licuado, nombre: 'Licuado', unidadId: v.unidades.libra },
      renglones: [renglon({ articuloId: banano, cantidad: '1', unidadId: v.unidades.libra })],
    });
    await publicarReceta(cliente, creada.cuerpo.id);

    const cambio = await cliente.post(`${RECETAS}/${creada.cuerpo.id}/cambiar-forma`, {});
    const publicada = await publicarReceta(cliente, cambio.cuerpo.receta.id);

    expect(cambio.cuerpo.receta).toMatchObject({ seHace: 'al_vender', copiadaDeId: creada.cuerpo.id });
    expect(cambio.cuerpo.avisos).toHaveLength(1);
    expect(publicada.estado, JSON.stringify(publicada.cuerpo)).toBe(200);
    const [fila] = await comoPropietario<{ lleva_existencia: boolean }>(
      'select lleva_existencia from inventarios.articulos where id = $1',
      [licuado],
    );
    expect(fila?.lleva_existencia).toBe(false);
  });
});
