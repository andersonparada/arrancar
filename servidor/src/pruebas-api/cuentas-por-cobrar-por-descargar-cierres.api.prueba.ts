/** VCJ-6, puntos 7 y 9: la fecha que manda, el mes que no se cierra y lo que no entra en un mes cerrado. */
import pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { sumarDias } from '../modulos/core/calendario/dominio/fecha-iso.js';
import { configuracion } from '../configuracion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes, revisarMes } from './soporte/escenario-de-cierres.js';
import { HOY, primerDiaDelMes } from './soporte/escenario-de-documentos.js';
import { descargar, lineaPendiente } from './soporte/escenario-de-lotes-a-la-venta.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  anular,
  articuloALaVenta,
  estados,
  existenciaDe,
  ingresar,
  prepararDescarga,
  salidasDe,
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
  e = await prepararDescarga(entorno, 'PorDescargarCierres');
  const base = await articuloALaVenta(e, 0);
  await ingresar(e, { articuloId: base.articuloId, cantidad: 1, fecha: MES_PASADO });
});

const hallazgos = async (periodo: string, cliente = e.cuenta.propietario): Promise<string[]> => {
  const revision = await revisarMes(cliente, periodo);
  expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
  return (revision.cuerpo.hallazgos as { codigo: string }[]).map((hallazgo) => hallazgo.codigo);
};

/** Lleva la venta (y su entrega) a otra fecha, como si se hubiera registrado entonces. */
const fechar = (ventaId: string, fecha: string, entrega: string | null = fecha) =>
  comoPropietario('update cuentas_por_cobrar.ventas set fecha = $2, fecha_de_entrega = $3 where id = $1', [
    ventaId,
    fecha,
    entrega,
  ]);

async function ventaPendiente() {
  const articulo = await articuloALaVenta(e, 0);
  const venta = await vender(e, [articulo.productoId]);
  expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
  return { ...articulo, venta: venta.cuerpo as { id: string; total: string } };
}

describe('la fecha de la venta o de la entrega, la posterior', () => {
  it('lo pedido el mes pasado y entregado en este detiene este mes y no el pasado', async () => {
    const { venta } = await ventaPendiente();
    await fechar(venta.id, FIN_DEL_MES_PASADO, HOY);

    expect(await hallazgos(MES_PASADO)).not.toContain('descargas_pendientes');
    expect(await lineaPendiente(e, venta.id)).toMatchObject({ fechaDeDescarga: HOY, dias: 0 });
    await anular(e, venta, { mercaderia: { volvio: true } });
  });

  it('un pedido sin entregar, vigente o anulado, no sale en ninguna pestaña', async () => {
    await comoPropietario(
      'update cuentas_por_cobrar.funciones_de_empresa set cartera = true, credito = true where empresa_id = $1',
      [e.cuenta.empresaId],
    );
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido sin entregar');
    const { productoId } = await articuloALaVenta(e, 0);
    const pedido = await vender(e, [productoId], {
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const enBandejas = async () => [
      await lineaPendiente(e, pedido.cuerpo.id),
      await lineaPendiente(e, pedido.cuerpo.id, 'sin_descargar'),
    ];

    expect(await enBandejas()).toEqual([undefined, undefined]);
    await anular(e, pedido.cuerpo, { mercaderia: { volvio: true } });
    expect(await enBandejas()).toEqual([undefined, undefined]);
  });
});

describe('quien cierra el mes y no tiene las cajas', () => {
  it('ve igual que hay ventas por descargar', async () => {
    const { venta } = await ventaPendiente();
    await fechar(venta.id, FIN_DEL_MES_PASADO);
    const cerrador = await crearUsuarioConPermisos(entorno, e.cuenta, {
      nombres: 'Cierra',
      apellidos: 'Meses',
      permisos: ['inventarios.cierres.ver', 'inventarios.cierres.cerrar', 'inventarios.bodegas.ver-todas'],
    });

    expect(await hallazgos(MES_PASADO, cerrador)).toContain('descargas_pendientes');
    await anular(e, venta, { mercaderia: { volvio: true } });
  });
});

/** Retiene el candado del cierre mientras corre la operación y dice si esta se quedó esperando. */
async function mientrasSeCierra<R>(operacion: () => Promise<R>) {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query('begin');
    await conexion.query(`select pg_advisory_xact_lock(hashtextextended('inventarios.cierre:' || $1, 0))`, [
      e.cuenta.empresaId,
    ]);
    const enCurso = operacion();
    const antes = await Promise.race([enCurso, new Promise((r) => setTimeout(() => r('espera'), 700))]);
    await conexion.query('commit');
    return { antes, respuesta: await enCurso };
  } finally {
    await conexion.end();
  }
}

describe('ninguna venta entra en un mes ya cerrado', () => {
  it('la venta toma el candado del cierre: espera a quien está cerrando', async () => {
    const { productoId } = await articuloALaVenta(e, 0);

    const { antes, respuesta } = await mientrasSeCierra(() => vender(e, [productoId]));

    expect(antes).toBe('espera');
    expect(respuesta.estado).toBe(201);
    await anular(e, respuesta.cuerpo, { mercaderia: { volvio: true } });
  });

  it('entregar un pedido también toma el candado del cierre', async () => {
    const { clienteId } = await registrarCliente(e.cuenta, 'Pedido con candado');
    const { productoId } = await articuloALaVenta(e, 0);
    const pedido = await vender(e, [productoId], {
      ...{ clienteId, entrega: 'pendiente', motivoDeControl: 'pedido_sin_entrega' },
      anticipo: { naturaleza: 'bien' },
    });
    expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(201);
    const { antes, respuesta } = await mientrasSeCierra(() =>
      e.vendedor.post(`${VENTAS}/${pedido.cuerpo.id}/entregar`, { pagos: [] }),
    );

    expect(antes).toBe('espera');
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    await anular(e, respuesta.cuerpo, { mercaderia: { volvio: true } });
  });

  it.skipIf(ENERO)('con ventas por descargar el mes no se cierra; cerrado, ya no entran', async () => {
    const { productoId } = await articuloALaVenta(e, 0);
    const retrofechada = () =>
      e.cuenta.propietario.post(
        VENTAS,
        ventaDe(e, {
          ...{ fecha: FIN_DEL_MES_PASADO, motivoDeRetrofecha: 'Se olvidó' },
          lineas: [{ productoId, cantidad: '1' }],
          pagos: [{ medioId: e.medios.efectivo, monto: '10.00' }],
        }),
      );
    const venta = await retrofechada();
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);

    const rechazado = await cerrarMes(e.cuenta.propietario, MES_PASADO);
    await anular(e, venta.cuerpo, { mercaderia: { volvio: true }, quien: e.cuenta.propietario });
    const [cierre, aLaVez] = await Promise.all([cerrarMes(e.cuenta.propietario, MES_PASADO), retrofechada()]);
    const despues = await retrofechada();

    expect(rechazado.cuerpo.error.codigo).toBe('cierre_con_bloqueos');
    // A la vez gana quien termina primero: nunca las dos cosas.
    expect([cierre.estado === 200 || cierre.estado === 201, aLaVez.estado === 201]).toContain(false);
    if (aLaVez.estado === 201) {
      await anular(e, aLaVez.cuerpo, { mercaderia: { volvio: true }, quien: e.cuenta.propietario });
      expect((await cerrarMes(e.cuenta.propietario, MES_PASADO)).estado).toBeLessThan(300);
    } else {
      expect(despues.cuerpo.error.codigo).toBe('mes_cerrado');
    }
    expect((await retrofechada()).cuerpo.error.codigo).toBe('mes_cerrado');
  });
});

describe('anular con el mes cerrado', () => {
  it.skipIf(ENERO)('una salida en el mes cerrado y otra en el abierto: las dos vuelven', async () => {
    const reabrir = () => reabrirMes(e.cuenta.propietario, MES_PASADO);
    await reabrir();
    const [ahora, despues] = [await articuloALaVenta(e, 10), await articuloALaVenta(e, 0)];
    const venta = (await vender(e, [ahora.productoId, despues.productoId])).cuerpo;
    const { lineaId } = await lineaPendiente(e, venta.id);
    await ingresar(e, { articuloId: despues.articuloId, cantidad: 2, fecha: MES_PASADO });
    await fechar(venta.id, FIN_DEL_MES_PASADO);
    expect(await descargar(e, [{ lineaId }])).toMatchObject([{ descargada: true }]);
    expect((await cerrarMes(e.cuenta.propietario, MES_PASADO)).estado).toBeLessThan(300);

    const anulada = await anular(e, venta, { mercaderia: { volvio: true } });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(estados(anulada.cuerpo)).toEqual(['revertida', 'revertida']);
    expect([await existenciaDe(ahora.articuloId), await existenciaDe(despues.articuloId)]).toEqual([10, 2]);
    expect((await salidasDe(lineaId)).map((salida) => salida.estado)).toHaveLength(1);
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
