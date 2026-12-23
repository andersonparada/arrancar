/**
 * CU-CT-c, casos 4, 14 y 15 de §17: lo que llega con el ciclo cerrado después de dividirlo, quien registra sin ver la
 * finca, el mismo evento dos veces y Cultivos apagado.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarRecalculosContables } from './soporte/escenario-de-recalculos-contables.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
let e: Awaited<ReturnType<typeof armarRecalculosContables>>;

beforeAll(async () => {
  e = await armarRecalculosContables(entorno, 'recalculosentradas');
});

async function aplicado(): Promise<{ cicloId: string; parcelaId: string; entradaId: string }> {
  const ciclo = await e.nuevoCiclo();
  const insumo = await e.insumo();
  await e.aplicar(ciclo.cicloId, insumo.articuloId);
  return { ...ciclo, entradaId: insumo.entradaId };
}

const recalculos = async (cicloId: string) =>
  comoPropietario<{ n: string }>(
    `select count(*)::text as n from cultivos.recalculos_de_insumos r
       join cultivos.aplicaciones a on a.id = r.aplicacion_id where a.ciclo_id = $1`,
    [cicloId],
  );

describe('flete y anulación llegados con el ciclo dividido y cerrado (caso 4)', () => {
  it('el ciclo nuevo recibió solo el flete; al reabrir los dos, todo vuelve y nadie lo recibe dos veces', async () => {
    const { cicloId, parcelaId, entradaId } = await aplicado();
    const nuevoId = await e.dividir(cicloId, parcelaId);
    await e.cerrar(cicloId);
    const variacion = (await e.saldos())[2];
    const fleteId = await e.flete([entradaId]);
    expect(await e.auxiliar(nuevoId)).toBe(2_300);
    await e.cerrar(nuevoId);

    await e.anularFlete(fleteId);
    await e.reabrir(nuevoId);
    await e.reabrir(cicloId);

    // Las cosechas se llevaron 6,000 y 2,000; reabiertos, el flete y su anulación se cancelan en los dos.
    expect([await e.auxiliar(cicloId), await e.auxiliar(nuevoId)]).toEqual([0, 0]);
    expect((await e.saldos())[2]).toBe(variacion);
    expect(await e.h.hechosConError()).toEqual([]);
  });
});

describe('quien registra el flete sin ver la finca ni la bodega (caso 14)', () => {
  it('el costo llega al ciclo sin mostrarle nada de Cultivos', async () => {
    const { cicloId, entradaId } = await aplicado();
    // Ve la bodega donde entró la compra (sin ella Inventarios no le deja repartir el flete), no la localidad del ciclo.
    const operador = await crearUsuarioConPermisos(entorno, e.h.e.cuenta, {
      nombres: 'Compradora',
      apellidos: 'Sin Finca',
      permisos: ['inventarios.costos-adicionales.crear'],
    });
    const usuarioId = (await operador.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = await e.propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, {
      bodegaIds: [e.bodegaId],
    });
    expect(acceso.estado, JSON.stringify(acceso.cuerpo)).toBe(200);
    let fleteId = '';

    const cambios = await e.cambios(async () => (fleteId = await e.flete([entradaId], { quien: operador })));

    expect(cambios).toEqual([1_800, 1_200, 0]);
    expect(await e.auxiliar(cicloId)).toBe(9_200);
    expect(fleteId).not.toBe('');
    const suyo = await operador.get(`/api/cultivos/ciclos/${cicloId}`);
    expect(suyo.estado).toBeGreaterThanOrEqual(403);
  });
});

describe('el mismo evento dos veces (caso 15)', () => {
  it('no duplica ningún monto ni partida', async () => {
    const { cicloId, entradaId } = await aplicado();
    await e.flete([entradaId]);
    const eventos = await comoPropietario<{ id: string; nombre: string; version: number; datos: object }>(
      `select id, nombre, version, datos, ocurrido_en as "ocurridoEn" from core.registro_de_eventos
        where empresa_id = $1 order by numero`,
      [e.h.e.cuenta.empresaId],
    );
    const antes = [await e.saldos(), await e.auxiliar(cicloId), await recalculos(cicloId)];
    const operador = await operadorDeLaCuenta(e.h.e.cuenta);

    await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      mediador.avisar(operador, 'core.eventos_registrados', { eventos: eventos as never }),
    );

    expect([await e.saldos(), await e.auxiliar(cicloId), await recalculos(cicloId)]).toEqual(antes);
  });
});

describe('Cultivos apagado y vuelto a encender (casos 14 y 15)', () => {
  it('lo llegado mientras tanto queda en variación, pendiente, y solo su empresa lo puede pedir', async () => {
    const { cicloId, entradaId } = await aplicado();
    const ruta = `/api/plataforma/cuentas/${e.h.e.cuenta.cuentaId}/modulos/cultivos`;
    expect((await entorno.soporte.delete(ruta)).estado).toBeLessThan(300);

    expect(await e.cambios(() => e.flete([entradaId]))).toEqual([1_800, 0, 1_200]);
    expect(await e.auxiliar(cicloId)).toBe(8_000);
    expect((await entorno.soporte.put(ruta, {})).estado).toBeLessThan(300);

    const movimientos = await comoPropietario<{ id: string }>(
      `select r.movimiento_id as id from cultivos.renglones_de_aplicacion r
         join cultivos.aplicaciones a on a.id = r.aplicacion_id where a.ciclo_id = $1`,
      [cicloId],
    );
    const pedido = {
      sql: 'select * from cultivos.recalculos_por_registrar($1::uuid[], $2::uuid[])',
      parametros: [movimientos.map((m) => m.id), []],
    };
    const otra = await darDeAltaCuenta(entorno, { nombre: 'Vecina', usuario: 'vecinarecalculos', modulos: [] });
    expect(await comoAplicacion(otra, pedido)).toEqual([]);
    const propios = await comoAplicacion(e.h.e.cuenta, pedido);
    expect(propios).toHaveLength(1);
    expect(Object.keys(propios[0]!).filter((columna) => /monto|costo_total|diferencia/.test(columna))).toEqual([]);

    // El siguiente costo entra solo; lo anterior sigue pendiente en variación (P14, paso aparte): ni se pierde ni se dobla.
    expect(await e.cambios(() => e.flete([entradaId], { monto: '10.00' }))).toEqual([600, 400, 0]);
    expect(await e.auxiliar(cicloId)).toBe(8_400);
    expect(await comoAplicacion(e.h.e.cuenta, pedido)).toHaveLength(1);
  });
});
