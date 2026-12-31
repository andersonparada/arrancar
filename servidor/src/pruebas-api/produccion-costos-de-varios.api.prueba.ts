/** PRO-8d: poner al día y deshacer cambios de costo en lotes de varios productos (casos D, F, H y la cadena). */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import {
  actualizacionesDe,
  comprarAtrasado,
  costosActuales,
  deshacer,
  ficha,
  ponerAlDia,
  vender,
} from './soporte/escenario-de-costos-de-varios.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { anotar, anular, lote } from './soporte/escenario-de-lotes.js';
import { prepararMermelada } from './soporte/escenario-de-mermelada.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  valorDe,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'costosdevarios');
});

async function canalAnotada() {
  const d = await prepararDespiece(h.e, { salen: CANAL });
  await comprarBase(h.e, d);
  const { orden } = await anotar(h.e.cuenta.propietario, loteDeVarios(h.e, d));
  return { d, ordenId: orden.id as string };
}

/** 480 libras más a 18.50: el promedio pasa a 18.25 y la canal del lote sube 120.00. */
const encarecer = (d: Despiece) => comprarAtrasado(h.e, d.base, ['480', '8880.00']);

const AL_GUARDAR = {
  ...{ lomos: '1589.90', primera: '3069.88', segunda: '2543.84' },
  ...{ costilla: '1036.38', hueso: '340.00', sebo: '60.00' },
};
const CON_EL_FLETE = {
  ...{ lomos: '1613.05', primera: '3114.59', segunda: '2580.89' },
  ...{ costilla: '1051.47', hueso: '340.00', sebo: '60.00' },
};

describe('poner al día un lote de varios productos', () => {
  it('D: el flete tardío va a lo principal; lo vendido a costo de ventas y lo demás al inventario', async () => {
    const { d, ordenId } = await canalAnotada();
    expect((await vender(h.e, d.ids.lomos!, '20')).estado).toBe(201);
    await encarecer(d);

    const cambios = await h.cambios(['producto', 'variacion'], async () => {
      expect(await ponerAlDia(h.e)).toEqual({ actualizaciones: 1, lotesPendientes: 0 });
    });

    expect(await costosActuales(h.e, d, ordenId)).toEqual(CON_EL_FLETE);
    expect(await valorDe(d.ids.lomos!)).toBe('896.14');
    expect(cambios).toEqual([12_000 - 1_029, -12_000]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  });

  it('se deshace una que no es la última y cada producto queda con la parte que sigue vigente', async () => {
    const { d, ordenId } = await canalAnotada();
    await encarecer(d);
    await ponerAlDia(h.e);
    await comprarAtrasado(h.e, d.base, ['480', '9360.00']);
    await ponerAlDia(h.e);
    const [ultima, primera] = await actualizacionesDe(h.e, ordenId);

    expect((await deshacer(h.e, primera!.id)).estado).toBe(204);

    const { costos, productos } = await ficha(h.e, ordenId);
    const suma = productos.reduce((total: number, p: { costo: string }) => total + Math.round(+p.costo * 100), 0);
    expect(suma).toBe(Math.round(+costos.costoActual * 100));
    expect(suma).toBe(864_000 + Math.round(+ultima!.monto * 100));
    await ponerAlDia(h.e);
    expect((await ficha(h.e, ordenId)).costos.porPonerAlDia).toBe('0.00');
    expect((await anular(h.e.cuenta.propietario, ordenId)).estado).toBe(200);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('H: lo que sube completa lo de poco valor hasta su valor, y al bajar sale primero de lo principal', async () => {
    const d = await prepararDespiece(h.e, { salen: CANAL, normal: null });
    await comprarBase(h.e, d, { cantidad: '480', costoTotal: '10.00' });
    const datos = loteDeVarios(h.e, d, { salieron: { lomos: '45', hueso: '85', sebo: '30' } });
    const ordenId = (await anotar(h.e.cuenta.propietario, datos)).orden.id as string;

    await comprarAtrasado(h.e, d.base, ['480', '1010.00']);
    await ponerAlDia(h.e);
    expect(await costosActuales(h.e, d, ordenId)).toEqual({ lomos: '110.00', hueso: '340.00', sebo: '60.00' });

    // 960 libras más a nada casi: el promedio baja a 255.10 por las 480 del lote.
    await comprarAtrasado(h.e, d.base, ['960', '0.40']);
    await ponerAlDia(h.e);
    const bajo = await costosActuales(h.e, d, ordenId);
    expect(bajo).toMatchObject({ lomos: '0.00' });
    expect(Number(bajo.hueso) + Number(bajo.sebo)).toBeLessThan(400);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
  });

  it('la cadena: el cambio del cerdo llega al chicharrón en la misma puesta al día', async () => {
    const cerdo = await prepararDespiece(h.e, {
      ...{ tanda: '165', normal: null },
      salen: [
        { nombre: 'carne', precio: '26' },
        { nombre: 'tocino', precio: '13' },
      ],
    });
    await comprarBase(h.e, cerdo, { cantidad: '165', costoTotal: '2310.00' });
    const salieron = { carne: '99', tocino: '35' };
    const datos = loteDeVarios(h.e, cerdo, { usada: '165', salieron });
    const primero = (await anotar(h.e.cuenta.propietario, datos)).orden;
    const frito = await prepararDespiece(h.e, {
      ...{ tanda: '35', normal: null, base: cerdo.ids.tocino! },
      salen: [
        { nombre: 'chicharron', precio: '40' },
        { nombre: 'manteca', precio: '10' },
      ],
    });
    const fritura = loteDeVarios(h.e, frito, { usada: '35', salieron: { chicharron: '12', manteca: '18' } });
    const segundo = (await anotar(h.e.cuenta.propietario, fritura)).orden;
    await comprarAtrasado(h.e, cerdo.base, ['165', '2640.00']);

    expect(await ponerAlDia(h.e)).toEqual({ actualizaciones: 2, lotesPendientes: 0 });

    const [uno, dos] = [await ficha(h.e, primero.id), await ficha(h.e, segundo.id)];
    expect(uno.costos).toMatchObject({ costoActual: '2475.00', porPonerAlDia: '0.00' });
    expect(dos.costos.porPonerAlDia).toBe('0.00');
    const tocino = uno.productos[1].costo;
    expect(dos.costos.costoActual).toBe(tocino);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('una venta al mismo tiempo que la puesta al día no descuadra nada', async () => {
    const { d, ordenId } = await canalAnotada();
    await encarecer(d);

    const [puesta, venta] = await Promise.all([ponerAlDia(h.e), vender(h.e, d.ids.lomos!, '20')]);

    expect(puesta.lotesPendientes).toBe(0);
    expect(venta.estado).toBe(201);
    expect(await costosActuales(h.e, d, ordenId)).toEqual(CON_EL_FLETE);
    expect(await cuadreDelKardex(h.e.cuenta.empresaId)).toEqual([]);
    expect(await h.hechosSinContabilizar()).toEqual([]);
  });

  it('con un solo producto, un costo que baja también se ve en la ficha', async () => {
    const m = await prepararMermelada(h.e);
    const ordenId = (await anotar(h.e.cuenta.propietario, lote(h.e, m))).orden.id as string;
    await comprarAtrasado(h.e, m.fresa, ['200', '1400.00']);

    await ponerAlDia(h.e);

    const { costos, productos } = await ficha(h.e, ordenId);
    expect(costos).toMatchObject({ costoTotal: '1300.00', porPonerAlDia: '0.00' });
    expect(Number(costos.cambiosPuestosAlDia)).toBeLessThan(0);
    expect(productos[0].costo).toBe(costos.costoActual);
  });

  it('sin cambios de costo la ficha dice lo mismo que al guardar', async () => {
    const { d, ordenId } = await canalAnotada();

    expect(await costosActuales(h.e, d, ordenId)).toEqual(AL_GUARDAR);
  });
});
