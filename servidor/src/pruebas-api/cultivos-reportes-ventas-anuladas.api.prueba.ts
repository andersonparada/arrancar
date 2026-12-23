/**
 * VCJ-7 (CXC-4, punto 10): una venta anulada no desaparece de la rentabilidad del mes en que se entregó; resta en la
 * fecha de su anulación. La excepción es la mercadería que volvió con el mes abierto en Inventarios.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Lotes anulados');
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set fecha = '2026-10-05', fecha_de_entrega = '2026-10-05' where id = $1`,
    [x.ventaId],
  );
});

const OCTUBRE = 'desde=2026-10-01&hasta=2026-10-31';
const NOVIEMBRE = 'desde=2026-11-01&hasta=2026-11-30';

async function cifrasDe(periodo: string) {
  const respuesta = await x.propietario.get(`${RUTA_DE_REPORTES}/rentabilidad?${periodo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const fila = (respuesta.cuerpo as ReporteLeido).filas.find((f) => f.ciclo === 'LOT-CIC');
  return { ingresos: fila?.ingresos ?? '0.00', costo: fila?.costoVendido ?? '0.00' };
}

const anularEnNoviembre = (destino: 'volvio' | 'merma' | null) =>
  comoPropietario(
    `update cuentas_por_cobrar.ventas set estado = 'anulada', anulado_en = now(), fecha_de_anulacion = '2026-11-15',
       anulado_por = creado_por, motivo_de_anulacion = 'Prueba', destino_de_la_mercaderia = $2, causa_del_destino = $3
     where id = $1`,
    [x.ventaId, destino, destino === 'merma' ? 'sin_causa_exceptuada' : null],
  );

/** Lo que hace Inventarios al quitar una salida con el mes abierto: anula el documento y saca sus movimientos. */
async function quitarSalida(quitada: boolean): Promise<void> {
  await comoPropietario(
    `update inventarios.documentos set estado = $2, anulado_en = case when $2 = 'anulado' then now() end,
       anulado_por = case when $2 = 'anulado' then creado_por end,
       motivo_de_anulacion = case when $2 = 'anulado' then 'Prueba' end where id = $1`,
    [x.salida.documentoId, quitada ? 'anulado' : 'vigente'],
  );
  await comoPropietario('update inventarios.movimientos set vigente = $2 where documento_id = $1', [
    x.salida.documentoId,
    !quitada,
  ]);
}

const restaurar = async () => {
  await quitarSalida(false);
  await comoPropietario(
    `update cuentas_por_cobrar.ventas set estado = 'vigente', anulado_en = null, fecha_de_anulacion = null,
       anulado_por = null, motivo_de_anulacion = null, destino_de_la_mercaderia = null, causa_del_destino = null
     where id = $1`,
    [x.ventaId],
  );
};

const CONTADA_Y_RESTADA = {
  octubre: { ingresos: '50.00', costo: '8.00' },
  noviembre: { ingresos: '-50.00', costo: '-8.00' },
};

const porMes = async () => ({ octubre: await cifrasDe(OCTUBRE), noviembre: await cifrasDe(NOVIEMBRE) });

describe('ventas anuladas después del mes de la entrega', () => {
  it('con la salida en pie, octubre no cambia y noviembre resta', async () => {
    await anularEnNoviembre(null);
    expect(await porMes()).toEqual(CONTADA_Y_RESTADA);
    await restaurar();
  });

  it('si la mercadería no volvió, octubre no cambia aunque la anulación quite la salida', async () => {
    await anularEnNoviembre('merma');
    await quitarSalida(true);
    expect(await porMes()).toEqual(CONTADA_Y_RESTADA);
    await restaurar();
  });

  it('si volvió con el mes abierto, ingreso y costo salen juntos de la entrega', async () => {
    await anularEnNoviembre('volvio');
    await quitarSalida(true);
    const nada = { ingresos: '0.00', costo: '0.00' };
    expect(await porMes()).toEqual({ octubre: nada, noviembre: nada });
    await restaurar();
  });

  it('si volvió con el mes cerrado, la devolución de hoy resta una sola vez', async () => {
    await anularEnNoviembre('volvio');
    await mediador.enviar(x.operador, 'inventarios.registrar_devolucion_de_venta', {
      origen: { modulo: 'cuentas-por-cobrar', documentoId: x.ventaId },
      fecha: '2026-11-15',
      renglones: [{ movimientoDeSalidaId: x.salida.movimientoId, cantidad: '20' }],
    });
    expect(await porMes()).toEqual(CONTADA_Y_RESTADA);
  });
});
