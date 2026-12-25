/**
 * CXC-DG-G: quien saca el dinero guardado toma primero su candado y después el de contabilizar. Planilla pide el primero
 * antes de publicar a Contabilidad; al revés, una salida y un pago a la vez se trababan (`40P01`).
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { configuracion } from '../configuracion.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { guardadoAl } from './soporte/escenario-de-dinero-guardado.js';
import {
  dejarGuardado,
  MODULOS_PARA_PAGAR_CON_LO_GUARDADO,
  PAGAR_CON_LO_GUARDADO,
  pedidoDePago,
  prepararPagoConLoGuardado,
  type EscenarioDePagoConLoGuardado,
} from './soporte/escenario-de-pago-con-lo-guardado.js';
import {
  PERMISOS_DE_PAGOS,
  RUTA_DE_PAGOS,
  fijarVariableDePlanilla,
  planillaAprobada,
} from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { P } from './ventas-y-cobros.soporte.js';

const HOY = '2026-12-14';
const SALIDAS = `/api/${P}/salidas-de-valores`;
const entorno = usarEntornoApi();
let e: EscenarioDePagoConLoGuardado;
let planilla: EscenarioDePlanilla;
let aprobador: ClienteApi;
let semana = 0;

type Respuesta = { estado: number; cuerpo: any };

const nueva = () => planillaAprobada(e.cuenta, { escenario: planilla, semana: semana++, aprobador });
const pagar = (reciboId: string) =>
  e.dueno.post(`${RUTA_DE_PAGOS}/sin-banco`, {
    ...{ recibos: [{ reciboId, constancia: 'firma' }], pagador: 'Caja de la finca', delDineroGuardado: true },
  });
const anticipo = () =>
  e.dueno.post('/api/planilla/anticipos', {
    ...{ trabajadorId: planilla.trabajadorId, monto: '100.00', forma: 'efectivo_sin_banco', pagador: 'Caja' },
    ...{ constancia: 'firma', delDineroGuardado: true },
  });
const ok = (respuesta: Respuesta) => expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);

/** Cuántas transacciones esperan el candado del dinero guardado de la empresa. */
async function esperandoElDinero(): Promise<number> {
  const [fila] = await comoPropietario<{ n: number }>(
    `select count(*)::int as n from pg_locks l
       join pg_database d on d.oid = l.database and d.datname = current_database()
      where l.locktype = 'advisory' and not l.granted
        and ((l.classid::bigint << 32) | l.objid::bigint)
          = hashtextextended('cuentas-por-cobrar.dinero-guardado:' || $1::text, 0)`,
    [e.cuenta.empresaId],
  );
  return fila!.n;
}

/**
 * Hace de salida a medias: tiene el candado del dinero y después quiere el de contabilizar. La operación de Planilla
 * debe estar esperando el primero sin tener el segundo.
 */
async function cruzarCon(operacion: () => Promise<Respuesta>): Promise<void> {
  const salida = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await salida.connect();
  try {
    await salida.query('begin');
    await salida.query(`select pg_advisory_xact_lock(hashtextextended($1::text, 0))`, [
      `cuentas-por-cobrar.dinero-guardado:${e.cuenta.empresaId}`,
    ]);
    const enCurso = operacion().then((respuesta) => respuesta);
    await expect.poll(esperandoElDinero, { timeout: 10_000 }).toBe(1);
    const contabilizar = await salida.query<{ libre: boolean }>(
      `select pg_try_advisory_xact_lock(hashtextextended($1::text, 0)) as libre`,
      [`contabilidad.contabilizar:${e.cuenta.empresaId}`],
    );
    await salida.query('commit');

    expect(contabilizar.rows[0]!.libre).toBe(true);
    ok(await enCurso);
  } finally {
    await salida.end();
  }
}

beforeAll(async () => {
  e = await prepararPagoConLoGuardado(entorno, {
    nombre: 'CandadoGuardado',
    modulos: [...MODULOS_PARA_PAGAR_CON_LO_GUARDADO, 'planilla', 'contabilidad'],
    desde: HOY,
  });
  planilla = await prepararPlanilla(e.cuenta);
  await comoPropietario(
    `insert into core.usuario_permisos (cuenta_id, usuario_id, permiso)
     select (select cuenta_id from core.empresas where id = $1), $2, unnest($3::text[]) on conflict do nothing`,
    [e.cuenta.empresaId, e.autoriza.id, [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar']],
  );
  aprobador = e.autoriza.cliente;
  await fijarVariableDePlanilla(entorno, e.cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  await iniciarContabilidadDeVentas(e.cuenta, [['valores_por_depositar', null]]);
  await dejarGuardado(e, 5000, HOY);
});

afterAll(() => {
  vi.useRealTimers();
});

describe('Planilla y una salida del dinero guardado a la vez', () => {
  it('pagar la planilla no tiene el candado de contabilizar mientras espera el del dinero', async () => {
    const { reciboId } = await nueva();

    await cruzarCon(() => pagar(reciboId));
  });

  it('anular el pago, tampoco', async () => {
    const { reciboId } = await nueva();
    const pago = await pagar(reciboId);
    ok(pago);

    await cruzarCon(() => e.dueno.post(`${RUTA_DE_PAGOS}/${pago.cuerpo.id}/anular`, { motivo: 'No se entregó' }));
  });

  it('entregar un anticipo y anularlo por error, tampoco', async () => {
    let descuentoId = '';
    await cruzarCon(async () => {
      const respuesta = await anticipo();
      descuentoId = respuesta.cuerpo.descuento?.id;
      return respuesta;
    });

    await cruzarCon(() =>
      e.dueno.post(`/api/planilla/descuentos/${descuentoId}/anular`, {
        ...{ motivo: 'Se registró por equivocación', causa: 'registro_por_error', dineroDeLaCaja: 'no_salio' },
      }),
    );
  });

  it('un pago de planilla y una salida al mismo tiempo entran los dos', async () => {
    const { reciboId } = await nueva();
    const otra = { destino: 'otro', entregadoA: 'Ana', motivo: 'Se necesitaba', efectivo: '100.00' };

    const [pago, salida] = await Promise.all([pagar(reciboId), e.dueno.post(SALIDAS, otra)]);

    ok(pago);
    ok(salida);
  });

  it('de un anticipo y un pago a proveedor de Q600.00 con Q1,000.00 guardados entra uno solo', async () => {
    const factura = await e.factura('600.00', { emitida: HOY });
    await dejarGuardado(e, 1000, HOY);
    const entrega = () =>
      e.dueno.post('/api/planilla/anticipos', {
        ...{ trabajadorId: planilla.trabajadorId, monto: '600.00', forma: 'efectivo_sin_banco', pagador: 'Caja' },
        ...{ constancia: 'firma', delDineroGuardado: true },
      });

    const respuestas = await Promise.all([
      entrega(),
      e.dueno.post(PAGAR_CON_LO_GUARDADO, pedidoDePago(factura, '600.00')),
    ]);

    expect(respuestas.map(({ estado }) => estado).sort(), JSON.stringify(respuestas)).toEqual([201, 422]);
    expect((await guardadoAl(e, HOY)).efectivo).toBe('400.00');
  });
});
