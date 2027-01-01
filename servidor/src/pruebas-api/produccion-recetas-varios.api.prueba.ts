/** PRO-8b: recetas que dan varios productos: guardar, publicar, círculos, «al vender», sin costos y exportar. */
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  articulo,
  prepararProduccion,
  publicarReceta,
  RECETAS,
  renglon,
  type EscenarioDeProduccion,
} from './soporte/escenario-de-produccion.js';
import type { ClienteApi } from './soporte/cliente-api.js';

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let sinCostos: ClienteApi;

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'recetasvarios', ['cuentas-por-cobrar']);
  const permisos = ['ver', 'crear', 'editar', 'publicar'].map((accion) => `produccion.recetas.${accion}`);
  const datos = { nombres: 'Quesero', apellidos: 'Planta', permisos };
  sinCostos = await crearUsuarioConPermisos(entorno, e.cuenta, datos);
});

const propietario = () => e.cuenta.propietario;
const nuevo = () => articulo(e, e.unidades.libra);

interface Varios {
  base: string;
  productos: { articuloId: string; clase?: 'principal' | 'subproducto'; precio?: string | null }[];
  nombre?: string;
}

/** Una tanda de 100 libras de `base` de la que salen los productos. */
function deVarios({ base, productos, nombre }: Varios) {
  const unidadId = e.unidades.libra;
  return {
    ...{ rinde: 'varios', nombre: nombre ?? `Tanda ${randomUUID()}`, seHace: 'por_lote' },
    version: {
      ...{ rendimiento: '100', unidadId, rendimientoNormal: '3.5' },
      renglones: [{ ...renglon({ articuloId: base, cantidad: '100', unidadId }, 'Materia prima'), esBase: true }],
      productos: productos.map(({ articuloId, clase = 'principal', precio = '10' }) => ({
        ...{ articuloId, unidadId, clase, precioDeReferencia: precio },
      })),
    },
  };
}

/** Una receta de un solo producto y un solo ingrediente. */
function deUno(articuloId: string, ingredienteId: string, seHace = 'por_lote') {
  const unidadId = e.unidades.libra;
  return {
    ...{ articuloId, nombre: `Receta ${randomUUID()}`, seHace },
    version: {
      rendimiento: '1',
      unidadId,
      renglones: [renglon({ articuloId: ingredienteId, cantidad: '1', unidadId })],
    },
  };
}

async function crear(cuerpo: unknown, cliente = propietario()) {
  const respuesta = await cliente.post(RECETAS, cuerpo as object);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

async function publicar(recetaId: string, cliente = propietario()) {
  const { estado, cuerpo } = await publicarReceta(cliente, recetaId);
  return { estado, codigo: cuerpo.error?.codigo as string | undefined, mensaje: cuerpo.error?.mensaje as string };
}

const crearYPublicar = async (cuerpo: unknown) => publicar((await crear(cuerpo)).id);

async function queseria() {
  const [leche, queso, suero] = [await nuevo(), await nuevo(), await nuevo()];
  const productos = [
    { articuloId: queso, precio: '22' },
    { articuloId: suero, clase: 'subproducto' as const, precio: '0.2' },
  ];
  const receta = await crear(deVarios({ base: leche, productos }));
  return { leche, queso, suero, productos, receta };
}

describe('guardar y publicar', () => {
  it('queda con sus productos, sin artículo propio, y lo publicado no se cambia', async () => {
    const { receta, queso } = await queseria();
    expect((await publicar(receta.id)).estado).toBe(200);

    const ficha = (await propietario().get(`${RECETAS}/${receta.id}`)).cuerpo;

    expect(ficha).toMatchObject({ rinde: 'varios', articuloId: null });
    expect(ficha.articuloNombre).not.toBe('');
    expect(ficha.versiones[0]).toMatchObject({ rendimientoNormal: '3.5000', sePesaTodo: true });
    expect(ficha.versiones[0].renglones[0]).toMatchObject({ esBase: true });
    expect(ficha.versiones[0].productos[0]).toMatchObject({
      ...{ articuloId: queso, clase: 'principal', precioDeReferencia: '22.0000' },
      ...{ sinIva: false, usarSiemprePrecio: false },
    });
    const sentencia = 'update produccion.productos_de_version set sin_iva = true where version_id = $1';
    const rechazo = await rechazoDe({}, sentencia, { parametros: [ficha.versiones[0].id], comoDueno: true });
    expect(rechazo?.codigo).toBe('23514');
    const cambiada = { ...deUno(await nuevo(), await nuevo()), nombre: ficha.nombre };
    expect((await propietario().put(`${RECETAS}/${receta.id}`, cambiada)).cuerpo.error.codigo).toBe(
      'version_publicada',
    );
  });

  it('una que nunca se usó se elimina, publicada o no', async () => {
    const { receta } = await queseria();
    expect((await publicar(receta.id)).estado).toBe(200);

    expect((await propietario().delete(`${RECETAS}/${receta.id}`)).estado).toBe(204);
  });

  it('no se hace al vender ni se cambia de forma, y se ofrece anotar su lote', async () => {
    const { receta, leche, productos } = await queseria();
    const alVender = { ...deVarios({ base: leche, productos }), seHace: 'al_vender' };
    expect((await propietario().post(RECETAS, alVender)).cuerpo.error.codigo).toBe('receta_invalida');
    expect((await publicar(receta.id)).estado).toBe(200);

    const forma = await propietario().post(`${RECETAS}/${receta.id}/cambiar-forma`);
    expect(forma.cuerpo.error.codigo).toBe('receta_de_varios_productos');
    const propuesta = `/api/produccion/ordenes/propuesta?recetaId=${receta.id}&fecha=2026-03-02`;
    const { cuerpo } = await propietario().get(propuesta);
    expect(cuerpo).toMatchObject({ rinde: 'varios', preparada: '100.0000', venceEl: null });
    expect(cuerpo.productos.map((p: { articuloId: string }) => p.articuloId)).toEqual(
      productos.map((p) => p.articuloId),
    );
    const paraAnotar = (await propietario().get('/api/produccion/ordenes/para-anotar')).cuerpo;
    expect(paraAnotar.recetas.map((r: { id: string }) => r.id)).toContain(receta.id);
  });
});

describe('quien no ve costos', () => {
  it('no escribe ni recibe precios, se conservan los que había y sin ellos no publica', async () => {
    const [leche, queso] = [await nuevo(), await nuevo()];
    const sinPrecio = deVarios({ base: leche, productos: [{ articuloId: queso, precio: null }] });
    const conPrecio = deVarios({ base: leche, productos: [{ articuloId: queso }], nombre: sinPrecio.nombre });
    expect((await sinCostos.post(RECETAS, conPrecio)).estado).toBe(403);
    const { id } = await crear(sinPrecio, sinCostos);
    expect(await publicar(id, sinCostos)).toMatchObject({ codigo: 'falta_precio_de_producto' });
    expect((await publicar(id, sinCostos)).mensaje).toContain('Lo pone quien puede ver costos');

    expect((await propietario().put(`${RECETAS}/${id}`, conPrecio)).estado).toBe(200);
    const guardada = await sinCostos.put(`${RECETAS}/${id}`, sinPrecio);

    expect(guardada.estado).toBe(200);
    expect(guardada.cuerpo.versiones[0].productos[0]).not.toHaveProperty('precioDeReferencia');
    const ficha = (await propietario().get(`${RECETAS}/${id}`)).cuerpo;
    expect(ficha.versiones[0].productos[0].precioDeReferencia).toBe('10.0000');
    expect((await publicar(id, sinCostos)).estado).toBe(200);
  });
});

describe('círculos y «al vender»', () => {
  it('la molida sale de la canal y además tiene su propia receta', async () => {
    const [canal, posta, molida] = [await nuevo(), await nuevo(), await nuevo()];
    const despiece = deVarios({ base: canal, productos: [{ articuloId: posta }, { articuloId: molida }] });

    expect((await crearYPublicar(despiece)).estado).toBe(200);
    expect((await crearYPublicar(deUno(molida, posta))).estado).toBe(200);
  });

  it('rechaza el suero que vuelve a dar suero, directo o por otra receta', async () => {
    const [suero, requeson, leche] = [await nuevo(), await nuevo(), await nuevo()];
    const directo = deVarios({ base: suero, productos: [{ articuloId: requeson }, { articuloId: suero }] });
    expect(await crearYPublicar(directo)).toMatchObject({ codigo: 'receta_circular' });

    const primera = deVarios({ base: leche, productos: [{ articuloId: requeson }, { articuloId: suero }] });
    expect((await crearYPublicar(primera)).estado).toBe(200);
    expect(await crearYPublicar(deUno(leche, suero))).toMatchObject({ codigo: 'receta_circular' });
  });

  it('lo que se hace al vender no sale de una de varios, ni al revés, ni entra en ella', async () => {
    const [leche, licuado, queso] = [await nuevo(), await nuevo(), await nuevo()];
    expect((await crearYPublicar(deUno(licuado, leche, 'al_vender'))).estado).toBe(200);
    const conLicuado = deVarios({ base: leche, productos: [{ articuloId: queso }, { articuloId: licuado }] });
    expect(await crearYPublicar(conLicuado)).toMatchObject({ codigo: 'producto_hecho_al_vender' });
    const deLicuado = deVarios({ base: licuado, productos: [{ articuloId: queso }] });
    expect(await crearYPublicar(deLicuado)).toMatchObject({ codigo: 'receta_al_vender_dentro_de_otra' });

    expect((await crearYPublicar(deVarios({ base: leche, productos: [{ articuloId: queso }] }))).estado).toBe(200);
    const quesoAlVender = deUno(queso, leche, 'al_vender');
    expect(await crearYPublicar(quesoAlVender)).toMatchObject({ codigo: 'producto_de_varios_no_se_hace_al_vender' });
  });
});

describe('exportar', () => {
  it('no falla y dice cuál receta de varios no incluyó', async () => {
    const { receta } = await queseria();

    const respuesta = await propietario().get(`${RECETAS}/exportar`);

    expect(respuesta.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(respuesta.cuerpo as unknown as ExcelJS.Buffer);
    const filas = libro.worksheets[0]!.getSheetValues().filter(Array.isArray) as unknown[][];
    const suya = filas.filter((fila) => fila.includes(receta.nombre));
    expect(suya).toHaveLength(1);
    expect(suya[0]!.join(' ')).toContain('No se incluyó');
  });
});
