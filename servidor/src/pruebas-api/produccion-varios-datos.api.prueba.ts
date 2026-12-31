/**
 * PRO-8a: lo que dio cada lote queda en `productos_de_orden`, con un solo camino para costos y reportes, y las consultas
 * aguantan una receta sin artículo (la de varios productos).
 */
import { readFile } from 'node:fs/promises';
import { beforeAll, describe, expect, it } from 'vitest';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { comoPropietario, sinDisparador } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { ORDENES, anotar, anular, lote, prepararLotes, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { articulo, comprar, RECETAS, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

const PERIODO = 'desde=2026-01-01&hasta=2026-12-31';
const MIGRACION = new URL('../modulos/produccion/migraciones/0009_pro8_datos_y_disparador.sql', import.meta.url);

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let m: Mermelada;
let pedido: ReturnType<typeof lote>;
let ordenId: string;

beforeAll(async () => {
  ({ e } = await prepararLotes(entorno, 'variosdatos'));
  m = await prepararMermelada(e);
  pedido = lote(e, m);
  ordenId = (await anotar(propietario(), pedido)).orden.id;
});

const propietario = () => e.cuenta.propietario;

const filasDeLaEmpresa = () =>
  comoPropietario(
    `select p.orden_id, p.orden, p.articulo_id, p.unidad_id, p.clase, p.cantidad_buena, p.cantidad_danada, p.costo,
            p.lote_id, p.vence_el, p.movimiento_id, p.precio_usado, p.valor_de_reparto
       from produccion.productos_de_orden p join produccion.ordenes o on o.id = p.orden_id
      where o.empresa_id = (select empresa_id from produccion.ordenes where id = $1) order by o.numero, p.orden`,
    [ordenId],
  );

async function reportes() {
  const leer = async (clave: string) => {
    const respuesta = await propietario().get(`/api/produccion/reportes/${clave}?${PERIODO}`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const { filas, secciones, totales } = respuesta.cuerpo;
    return { filas, secciones, totales };
  };
  return { margen: await leer('costo-y-margen'), estado: await leer('estado-de-costo') };
}

describe('los lotes de un producto', () => {
  it('escriben su fila con todo el costo y su entrada', async () => {
    const [fila] = await comoPropietario<Record<string, unknown>>(
      `select p.articulo_id, p.clase, p.cantidad_buena, p.cantidad_danada, p.costo = o.costo_total as mismo_costo,
              p.lote_id = o.lote_id as mismo_lote, m.documento_id = o.documento_de_entrada_id as su_entrada
         from produccion.productos_de_orden p join produccion.ordenes o on o.id = p.orden_id
         join inventarios.movimientos m on m.id = p.movimiento_id where p.orden_id = $1`,
      [ordenId],
    );

    expect(fila).toEqual({
      ...{ articulo_id: m.producto, clase: 'principal', cantidad_buena: '98.0000', cantidad_danada: '0.0000' },
      ...{ mismo_costo: true, mismo_lote: true, su_entrada: true },
    });
  });

  it('la migración deja en los lotes viejos las mismas filas, también en los anulados', async () => {
    const otro = (await anotar(propietario(), lote(e, m, { cantidadProducida: '100' }))).orden;
    expect((await anular(propietario(), otro.id)).estado).toBe(200);
    const antes = await filasDeLaEmpresa();
    const [datos] = (await readFile(MIGRACION, 'utf8')).split('--> statement-breakpoint');

    await comoPropietario(
      `delete from produccion.productos_de_orden
        where empresa_id = (select empresa_id from produccion.ordenes where id = $1)`,
      [ordenId],
    );
    await comoPropietario(datos!, []);

    expect(antes).toHaveLength(2);
    expect(await filasDeLaEmpresa()).toEqual(antes);
  });

  it('no las ve otra empresa ni quien no tiene las dos bodegas, y no se cambian ni se borran', async () => {
    const permisos = ['produccion.ordenes.ver'];
    const bodegaIds = [await crearBodega(propietario())];
    const deOtra = await usuarioConBodegas(entorno, e, { nombres: 'Olga', permisos, bodegaIds });
    const usuarioId = (await deOtra.get('/api/sesion')).cuerpo.usuario.id as string;
    const [{ empresa_id: empresaId } = { empresa_id: '' }] = await comoPropietario<{ empresa_id: string }>(
      'select empresa_id from produccion.ordenes where id = $1',
      [ordenId],
    );
    const contar = (empresa: string, usuario: string) =>
      rechazoDe(
        { usuarioId: usuario },
        `do $$ begin
           perform set_config('app.empresa_id', '${empresa}', true);
           if exists (select 1 from produccion.productos_de_orden) then raise exception using errcode = 'P0001'; end if;
         end $$`,
      );

    const duenoId = (await propietario().get('/api/sesion')).cuerpo.usuario.id as string;
    expect((await contar(empresaId, duenoId))?.codigo).toBe('P0001');
    expect(await contar(empresaId, usuarioId)).toBeNull();
    expect(await contar(crypto.randomUUID(), usuarioId)).toBeNull();
    for (const sentencia of [
      'update produccion.productos_de_orden set costo = 0',
      'delete from produccion.productos_de_orden',
    ]) {
      expect((await rechazoDe({ usuarioId }, sentencia))?.codigo).toBe('42501');
    }
  });
});

/** Vuelve la receta y su lote una de varios productos, como lo escribirán los pasos que siguen. */
async function volverDeVarios() {
  await sinDisparador('produccion.productos_de_version', 'productos_de_version_publicados', () =>
    comoPropietario(
      `insert into produccion.productos_de_version
         (empresa_id, version_id, orden, articulo_id, unidad_id, clase, precio_de_referencia)
       select empresa_id, version_id, 1, articulo_id, unidad_id, 'principal', 10
         from (select o.empresa_id, o.version_id, p.articulo_id, p.unidad_id from produccion.productos_de_orden p
                 join produccion.ordenes o on o.id = p.orden_id where o.id = $1) x`,
      [ordenId],
    ),
  );
  await comoPropietario(
    `update produccion.recetas set rinde = 'varios', articulo_id = null
      where id = (select v.receta_id from produccion.versiones v join produccion.ordenes o on o.version_id = v.id
                   where o.id = $1)`,
    [ordenId],
  );
  await comoPropietario(
    `update produccion.ordenes set rinde = 'varios', cantidad_producida = null, lote_id = null, vence_el = null
      where version_id = (select version_id from produccion.ordenes where id = $1)`,
    [ordenId],
  );
}

describe('una receta sin artículo (varios productos)', () => {
  it('no vacía las listas ni los reportes, y las cifras son las mismas', async () => {
    const antes = await reportes();

    await volverDeVarios();

    expect((await anotar(propietario(), pedido)).orden).toMatchObject({ id: ordenId, articuloId: null });
    const lotes = (await propietario().get(ORDENES)).cuerpo as { id: string; articuloNombre: string }[];
    const enLista = lotes.find((fila) => fila.id === ordenId)!;
    expect(enLista.articuloNombre).not.toBe('');
    const recetas = (await propietario().get(RECETAS)).cuerpo as { id: string; rinde: string }[];
    expect(recetas.find((r) => r.id === m.recetaId)).toMatchObject({ rinde: 'varios', articuloId: null });
    expect((await propietario().get(`${RECETAS}/${m.recetaId}`)).cuerpo.articuloNombre).toBe(enLista.articuloNombre);
    expect((await propietario().get(`${ORDENES}/${ordenId}`)).estado).toBe(200);
    expect(await reportes()).toEqual(antes);
  });

  it('lo pendiente de un lote de varios se reparte al producto principal', async () => {
    const hueso = await articulo(e, e.unidades.libra);
    await comoPropietario(
      `with principal as (
         update produccion.productos_de_orden set costo = costo - 10, valor_de_reparto = 100 where orden_id = $1
         returning empresa_id, orden_id, unidad_id, movimiento_id)
       insert into produccion.productos_de_orden (empresa_id, orden_id, orden, articulo_id, unidad_id, clase,
         cantidad_buena, costo, valor_de_reparto, movimiento_id)
       select empresa_id, orden_id, 2, $2, unidad_id, 'subproducto', 1, 10, 10, movimiento_id from principal`,
      [ordenId, hueso],
    );
    const costos = async () => {
      const { margen } = await reportes();
      return (margen.filas as { costo: string }[]).map((fila) => Number(fila.costo));
    };
    const antes = await costos();
    // Una compra anterior al lote encarece la fresa que ya gastó: queda por poner al día.
    await comprar(e, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });

    const despues = await costos();

    const suma = (lista: number[]) => lista.reduce((a, b) => a + b, 0);
    expect(suma(despues) - suma(antes)).toBeCloseTo(37.5, 2);
    expect(despues).toContain(10);
  });
});
