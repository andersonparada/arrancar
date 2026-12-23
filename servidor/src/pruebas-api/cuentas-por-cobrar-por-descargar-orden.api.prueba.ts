/** VCJ-6, punto 9: la venta o la entrega que va primero retiene el mes hasta terminar, y el cierre la espera. */
import pg from 'pg';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import {
  anular,
  articuloALaVenta,
  ingresar,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const MES_PASADO = primerDiaDelMes(-1);
const FIN_DEL_MES_PASADO = sumarDias(primerDiaDelMes(0), -1);
const ENERO = HOY.slice(5, 7) === '01';
let e: EscenarioConDescarga;

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'PorDescargarOrden');
  await comoPropietario(
    'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
    [e.cuenta.empresaId],
  );
  const base = await articuloALaVenta(e, 0);
  await ingresar(e, { articuloId: base.articuloId, cantidad: 1, fecha: MES_PASADO });
  // Una primera venta crea la fila del correlativo de la numeración, que la prueba retiene.
  const primera = await vender(e, [base.productoId]);
  expect(primera.estado, JSON.stringify(primera.cuerpo)).toBe(201);
  await anular(e, primera.cuerpo, { mercaderia: { volvio: true } });
});

/** Espera, sin adivinar tiempos, a que la consulta dé una fila: así se sabe quién está detenido y por qué. */
async function hastaQue(conexion: pg.Client, consulta: string, valores: unknown[] = []): Promise<number> {
  for (let intento = 0; intento < 200; intento += 1) {
    const { rows } = await conexion.query<{ pid: number }>(consulta, valores);
    if (rows[0]) return rows[0].pid;
    await new Promise((resolver) => setTimeout(resolver, 50));
  }
  throw new Error(`Nadie quedó detenido: ${consulta}`);
}

/**
 * La operación va primero: se detiene en el correlativo, que toma después de la descarga, y ahí se lanza el cierre.
 * Si el candado del mes no durara hasta el final de la operación, el cierre no la esperaría.
 */
async function cerrarMientras<R>(operacion: () => Promise<R>) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    const retenidos = await conexion.query(
      // Solo los de cobrar: el de la salida de Inventarios se toma dentro de la descarga.
      `select 1 from core.correlativos where empresa_id = $1 and clave like 'cuentas-por-cobrar.%' for update`,
      [e.cuenta.empresaId],
    );
    expect(retenidos.rowCount).toBeGreaterThan(0);
    const enCurso = operacion();
    const detenida = await hastaQue(
      conexion,
      'select pid from pg_stat_activity where datname = current_database() and pg_backend_pid() = any(pg_blocking_pids(pid))',
    );
    vi.useRealTimers();
    const cierre = cerrarMes(e.cuenta.propietario, MES_PASADO);
    await hastaQue(
      conexion,
      `select pid from pg_locks where not granted and locktype = 'advisory' and $1::int = any(pg_blocking_pids(pid))`,
      [detenida],
    );
    await conexion.query('commit');
    return { respuesta: await enCurso, cierre: await cierre };
  } finally {
    vi.useRealTimers();
    await conexion.end();
  }
}

const esperarBloqueoPorDescargas = (cierre: Awaited<ReturnType<typeof cerrarMes>>) => {
  expect(cierre.cuerpo.error.codigo, JSON.stringify(cierre.cuerpo)).toBe('cierre_con_bloqueos');
  expect(JSON.stringify(cierre.cuerpo.error.detalles)).toContain('descargas_pendientes');
};

describe('la venta o la entrega van primero y el cierre las espera', () => {
  it.skipIf(ENERO)('la venta sin existencia deja el candado hasta el final', async () => {
    const { productoId } = await articuloALaVenta(e, 0);

    const { respuesta, cierre } = await cerrarMientras(() =>
      e.cuenta.propietario.post(
        VENTAS,
        ventaDe(e, {
          ...{ fecha: FIN_DEL_MES_PASADO, motivoDeRetrofecha: 'Se olvidó' },
          lineas: [{ productoId, cantidad: '1' }],
          pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
        }),
      ),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    esperarBloqueoPorDescargas(cierre);
    await anular(e, respuesta.cuerpo, { mercaderia: { volvio: true }, quien: e.cuenta.propietario });
  });

  it.skipIf(ENERO)('la entrega sin existencia también', async () => {
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido que se entrega primero');
    const { productoId } = await articuloALaVenta(e, 0);
    // El día de la entrega es el de hoy: se le dice al servidor que hoy es el último del mes pasado.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${FIN_DEL_MES_PASADO}T18:00:00Z`) });
    const pedido = await vender(e, [productoId], {
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
      pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);

    const { respuesta, cierre } = await cerrarMientras(() =>
      e.vendedor.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, {
        pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
      }),
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    esperarBloqueoPorDescargas(cierre);
    await anular(e, respuesta.cuerpo, { mercaderia: { volvio: true }, quien: e.cuenta.propietario });
  });
});
