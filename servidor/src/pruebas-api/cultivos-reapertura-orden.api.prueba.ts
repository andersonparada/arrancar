/**
 * CU-CT-b (respuestas del 2026-12-22): el costo que llega tarde después de reabrir un ciclo con ajustes `desde_variacion`
 * sin compensar (lo que un ciclo recibió desde variación no salió del origen y no se le descuenta), y que el orden en que
 * se reabren los ciclos de una cadena X → Y → Z no cambia el costo de ninguno.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_APLICACIONES, armarDevoluciones, type CicloAplicado } from './soporte/escenario-de-devolucion.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarDevoluciones>>;
let semillaId = '';
const anunciados: string[] = [];

beforeAll(async () => {
  for (const nombre of [
    'cultivos.ajuste_de_division_a_variacion',
    'cultivos.ajuste_de_division_desde_variacion',
  ] as const)
    busEventos.suscribir(nombre, (datos) => {
      anunciados.push(datos.ajusteId);
    });
  e = await armarDevoluciones(entorno, 'devolucionorden');
  semillaId = await e.crearRubro('Semilla');
});

/** X (4,000 m²) con Q20.00 y su división Y de 1,000 m², que arranca con Q5.00. */
async function dividido(x?: CicloAplicado): Promise<CicloAplicado & { y: string }> {
  const origen = x ?? (await e.cicloAplicado());
  const y = await e.dividir(origen.cicloId, { fecha: '2026-07-01', parcelaId: origen.parcelaId, cantidad: '1000' });
  return { ...origen, y };
}

/** Y dividido a su vez: Z se lleva la mitad de Y. */
const dividirY = (c: { y: string; parcelaId: string }) =>
  e.dividir(c.y, { fecha: '2026-08-01', parcelaId: c.parcelaId, cantidad: '500' });

const comprar = (articuloId: string, costoTotal: string, fecha = '2026-04-01') =>
  e.comprar(articuloId, { fecha, costoTotal });

const centavosDe = (...cicloIds: string[]) => Promise.all(cicloIds.map((id) => e.centavos(id)));

/** Lo que de estos ciclos sigue en variación de producción según el auxiliar, en centavos. */
async function variacionDelAuxiliar(cicloIds: string[]): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select (coalesce((select sum(case r.tratamiento when 'a_variacion' then r.diferencia else -r.diferencia end)
                         from cultivos.recalculos_de_insumos r
                         join cultivos.aplicaciones a on a.id = r.aplicacion_id
                        where r.tratamiento <> 'al_ciclo' and a.ciclo_id = any($1::uuid[])), 0)
           + coalesce((select sum(case aj.tratamiento when 'a_variacion' then aj.monto else -aj.monto end)
                         from cultivos.ajustes_de_division aj
                         join cultivos.divisiones_de_ciclo d on d.id = aj.division_id
                        where aj.tratamiento <> 'al_ciclo' and d.ciclo_de_origen_id = any($1::uuid[])), 0)) * 100 as total`,
    [cicloIds],
  );
  return Math.round(Number(fila!.total));
}

const porRubro = async (cicloIds: string[]) => {
  const filas = await comoPropietario<{ ciclo_id: string; rubro_id: string; centavos: string }>(
    `select ciclo_id, rubro_id, (sum(monto) * 100)::bigint::text as centavos from cultivos.costos_del_ciclo
      where ciclo_id = any($1::uuid[]) and rubro_id is not null group by ciclo_id, rubro_id order by rubro_id`,
    [cicloIds],
  );
  return cicloIds.map((id) => filas.filter((f) => f.ciclo_id === id).map((f) => [f.rubro_id, Number(f.centavos)]));
};

const nuevosAjustes = (cicloIds: string[]) =>
  comoPropietario<{ id: string }>(
    `select aj.id from cultivos.ajustes_de_division aj join cultivos.divisiones_de_ciclo d on d.id = aj.division_id
      where d.ciclo_de_origen_id = any($1::uuid[])`,
    [cicloIds],
  ).then((filas) => filas.map((f) => f.id));

describe('costo tardío después de reabrir un ciclo con lo recibido desde variación', () => {
  it('un segundo recálculo tras reabrir X le da a Y su parte completa', async () => {
    const { cicloId: x, y, articuloId } = await dividido();
    expect(await centavosDe(x, y)).toEqual([1500, 500]);
    await e.cerrar(x);
    await comprar(articuloId, '400.00');
    expect(await centavosDe(x, y)).toEqual([1500, 750]);
    expect(await variacionDelAuxiliar([x])).toBe(750);
    await e.reabrir(x);
    expect(await centavosDe(x, y)).toEqual([2250, 750]);
    expect(await variacionDelAuxiliar([x])).toBe(0);

    await comprar(articuloId, '600.00', '2026-04-02');

    expect(await centavosDe(x, y)).toEqual([3000, 1000]);
    expect(await variacionDelAuxiliar([x])).toBe(0);
  });

  it('anular otro costo de X tras reabrirlo no le quita a Y lo que recibió desde variación', async () => {
    const x = await e.cicloAplicado();
    const otra = await e.aplicar(x.cicloId, semillaId);
    const { y } = await dividido(x);
    expect(await centavosDe(x.cicloId, y)).toEqual([3000, 1000]);
    await e.cerrar(x.cicloId);
    await comprar(x.articuloId, '400.00');
    await e.reabrir(x.cicloId);
    expect(await centavosDe(x.cicloId, y)).toEqual([3750, 1250]);
    expect(await variacionDelAuxiliar([x.cicloId])).toBe(0);

    const anulada = await e.propietario.post(`${RUTA_DE_APLICACIONES}/${otra.aplicacionId}/anular`, {
      motivo: 'Se anotó dos veces',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await centavosDe(x.cicloId, y)).toEqual([2250, 750]);
    expect(await variacionDelAuxiliar([x.cicloId])).toBe(0);
  });

  it('con X e Y cerrados y Z abierto, un costo tardío a Y reabierto no le descuenta a Z lo que ya recibió', async () => {
    const c = await dividido();
    const z = await dividirY(c);
    await e.cerrar(c.cicloId);
    await e.cerrar(c.y);
    await comprar(c.articuloId, '400.00');
    await e.reabrir(c.y);
    // X sigue cerrado: a Y le vuelve de variación su parte y Z conserva la que ya había recibido.
    expect(await centavosDe(c.y, z)).toEqual([375, 375]);

    await e.aplicar(c.y, semillaId, '2026-07-15');

    expect(await centavosDe(c.y, z)).toEqual([1375, 1375]);
    await e.reabrir(c.cicloId);
    expect(await variacionDelAuxiliar([c.cicloId, c.y, z])).toBe(0);
    expect((await centavosDe(c.cicloId, c.y, z)).reduce((suma, valor) => suma + valor, 0)).toBe(5000);
  });
});

/** Una cadena con dos rubros, Y y Z cerrados y dos recálculos (uno sube y otro baja); reabre en el orden pedido. */
async function cadenaReabierta(primero: 'y' | 'z') {
  const x = await e.cicloAplicado();
  const otra = await e.aplicar(x.cicloId, semillaId);
  const c = await dividido(x);
  const z = await dividirY(c);
  const ciclos = [c.cicloId, c.y, z];
  const antes = await saldos();
  await e.cerrar(z);
  await e.cerrar(c.y);
  await comprar(c.articuloId, '401.00');
  await comprar(otra.articuloId, '99.00');
  const previos = await nuevosAjustes(ciclos);
  anunciados.length = 0;
  for (const id of primero === 'y' ? [c.y, z] : [z, c.y]) await e.reabrir(id);
  const creados = (await nuevosAjustes(ciclos)).filter((id) => !previos.includes(id));
  expect([...anunciados].sort()).toEqual(creados.sort());
  const reabiertos = await porRubro(ciclos);
  await comprar(c.articuloId, '600.00', '2026-03-15');
  const despues = await porRubro(ciclos);
  const mayor = (await saldos()).map((saldo, i) => saldo - antes[i]!);
  return { reabiertos, despues, mayor, variacion: await variacionDelAuxiliar(ciclos) };
}

const saldos = () => Promise.all([e.cuentas.enProceso, e.cuentas.variacion].map(saldoDeLaCuenta));

describe('el orden en que se reabren Y y Z', () => {
  it('no cambia los centavos por ciclo y rubro, ni la variación del auxiliar ni del mayor', async () => {
    const primeroY = await cadenaReabierta('y');
    const primeroZ = await cadenaReabierta('z');

    const totales = (ciclos: Array<Array<Array<string | number>>>) =>
      ciclos.map((filas) => filas.reduce((suma, fila) => suma + Number(fila[1]), 0));
    expect(primeroZ.reabiertos).toEqual(primeroY.reabiertos);
    expect(primeroZ.despues).toEqual(primeroY.despues);
    expect(primeroZ.mayor).toEqual(primeroY.mayor);
    expect([primeroY.variacion, primeroZ.variacion]).toEqual([0, 0]);
    expect(primeroY.mayor[1]).toBe(0);
    // Q45.00 tras los dos recálculos: 3/4 en X y 1/8 en cada uno de Y y Z; el recálculo tardío suma Q9.98.
    expect(totales(primeroY.reabiertos)).toEqual([3375, 562, 563]);
    expect(totales(primeroY.despues)).toEqual([4123, 687, 688]);
  });
});
