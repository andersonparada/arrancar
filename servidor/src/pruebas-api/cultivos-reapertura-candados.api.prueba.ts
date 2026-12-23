/**
 * CU-CT-c (revisión, H-9 y caso 16 de §17): reabrir y recalcular a la vez, y cerrar el ciclo nuevo de una división
 * mientras se le reparte un costo tardío. Ningún costo entra a un ciclo cerrado y «en proceso» y variación cuadran.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearCuentaDeDetalle, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import { armarDevoluciones, hoy, type CicloAplicado } from './soporte/escenario-de-devolucion.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarDevoluciones>>;
let otra: pg.Client;

beforeAll(async () => {
  e = await armarDevoluciones(entorno, 'devolucioncandados');
  otra = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await otra.connect();
  await contabilizarElCierre();
});

/** Con el producto y el deterioro enlazados, la cosecha y el cierre se contabilizan y «en proceso» sigue al auxiliar. */
async function contabilizarElCierre(): Promise<void> {
  const producto = await e.propietario.post('/api/contabilidad/cuentas', {
    ...{ codigo: '1.4', nombre: 'Producto terminado', esDeDetalle: true, naturaleza: 'deudora', tipo: 'balance' },
    ...{ rubro: 'inventarios', claseDeFlujo: 'operacion' },
  });
  const deterioro = await crearCuentaDeDetalle(e.propietario, {
    ...{ codigo: '5.2', nombre: 'Deterioro agrícola', resultados: true },
  });
  for (const [rol, cuentaId, llave] of [
    ['inventario', producto.cuerpo.id as string, 'producto_terminado'],
    ['deterioro_de_produccion_agricola', deterioro, null],
  ]) {
    const enlace = await e.propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
}

afterAll(() => otra.end());

/** Espera a que alguna otra conexión de esta base esté detenida por un candado. */
async function hastaQueAlguienEspere(): Promise<void> {
  for (let intento = 0; intento < 200; intento += 1) {
    const [fila] = await comoPropietario<{ total: string }>(
      `select count(*)::text as total from pg_stat_activity
        where datname = current_database() and wait_event_type = 'Lock'`,
      [],
    );
    if (Number(fila!.total) > 0) return;
    await new Promise((listo) => setTimeout(listo, 25));
  }
  throw new Error('Nadie quedó esperando el candado');
}

const recalcular = (articuloId: string, costoTotal = '400.00', fecha = '2026-04-01') =>
  e.comprar(articuloId, { fecha, costoTotal });

const centavosDe = (...cicloIds: string[]) => Promise.all(cicloIds.map((id) => e.centavos(id)));
const saldos = () => Promise.all([e.cuentas.enProceso, e.cuentas.variacion].map(saldoDeLaCuenta));

/** El saldo del auxiliar de esos ciclos, en centavos: lo que «en proceso» debe decir de ellos. */
async function auxiliar(...cicloIds: string[]): Promise<number> {
  const [fila] = await comoPropietario<{ total: string }>(
    `select coalesce((sum(monto) * 100)::bigint, 0)::text as total from cultivos.costos_del_ciclo
      where ciclo_id = any($1::uuid[])`,
    [cicloIds],
  );
  return Number(fila!.total);
}

async function dividido(): Promise<CicloAplicado & { y: string }> {
  const x = await e.cicloAplicado();
  const y = await e.dividir(x.cicloId, { fecha: '2026-07-01', parcelaId: x.parcelaId, cantidad: '1000' });
  return { ...x, y };
}

describe('candados de un recálculo', () => {
  it('quien tiene el ciclo puede apuntar a la aplicación mientras el recálculo lo espera: no hay cruce', async () => {
    const { cicloId, articuloId, aplicacionId } = await e.cicloAplicado();
    await otra.query('begin');
    await otra.query('select 1 from cultivos.ciclos where id = $1 for update', [cicloId]);
    const compra = recalcular(articuloId);
    await hastaQueAlguienEspere();

    // Lo que hace la llave foránea al insertar la devolución de una reapertura.
    await otra.query('select 1 from cultivos.aplicaciones where id = $1 for key share', [aplicacionId]);
    await otra.query('commit');
    await compra;

    expect(await e.centavos(cicloId)).toBe(3_000);
  });

  it('el ciclo nuevo que se está cerrando no recibe su parte: queda en variación', async () => {
    const { cicloId: x, y, articuloId } = await dividido();
    await otra.query('begin');
    await otra.query(`update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = current_date where id = $1`, [
      y,
    ]);
    const compra = recalcular(articuloId);
    await hastaQueAlguienEspere();
    await otra.query('commit');
    await compra;

    expect(await centavosDe(x, y)).toEqual([2250, 500]);
    expect(await e.ajustesDe(y)).toEqual([{ tratamiento: 'a_variacion', monto: '2.50', compensa: false }]);
  });
});

/**
 * Las dos a la vez. Si se cruzan (el candado de la empresa en Contabilidad contra la fila del ciclo), la base corta una
 * con «intente de nuevo» y se repite cuando la otra ya terminó: ninguna queda a medias.
 */
async function aLaVez(...operaciones: Array<() => Promise<unknown>>): Promise<void> {
  const resultados = await Promise.allSettled(operaciones.map((operacion) => operacion()));
  for (const [indice, resultado] of resultados.entries())
    if (resultado.status === 'rejected') await operaciones[indice]!();
}

describe('a la vez, por la API', () => {
  it('reabrir y recalcular la misma aplicación con un recálculo pendiente: entra todo una sola vez', async () => {
    const antes = await saldos();
    const { cicloId, articuloId } = await e.cicloAplicado();
    await e.cerrar(cicloId);
    await recalcular(articuloId);

    const otraCompra = () => recalcular(articuloId, '600.00', '2026-03-15');
    await aLaVez(() => e.reabrir(cicloId), otraCompra);

    expect(await e.centavos(cicloId)).toBe(4_000);
    const [enProceso, variacion] = await saldos();
    expect(variacion).toBe(antes[1]);
    expect(enProceso! - antes[0]!).toBe(await auxiliar(cicloId));
  });

  it('cerrar el ciclo nuevo mientras se reparte: cerrado queda en cero y nada se pierde', async () => {
    const antes = await saldos();
    const { cicloId: x, y, articuloId } = await dividido();
    await e.cerrar(y);
    await e.reabrir(y);
    const cerrarY = () => e.propietario.post(`${RUTA_DE_CICLOS}/${y}/cerrar`, { fecha: hoy() });

    await aLaVez(
      async () => expect((await cerrarY()).estado).toBe(200),
      () => recalcular(articuloId),
    );

    const [enProceso, variacion] = await saldos();
    expect([await auxiliar(y), await e.centavos(x)]).toEqual([0, 2250]);
    expect(enProceso! - antes[0]!).toBe(await auxiliar(x, y));
    // La parte de Y: a su cierre si llegó antes; a variación si llegó con Y ya cerrado.
    expect([0, 250]).toContain(variacion! - antes[1]!);
  });
});
