/**
 * PL-EMB-1, paso 7: lo pagado sin Bancos (caja general y aviso en el cierre), lo pagado antes de empezar la contabilidad y
 * Contabilidad apagada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { revisar } from './soporte/escenario-de-cierre-mensual.js';
import {
  hechosDe,
  lineaDe,
  prepararRetencionContable,
  type RetencionContable,
} from './contabilidad-planilla-retenciones.soporte.js';
import { aprobarSemana } from './planilla-embargos-reintegro.soporte.js';
import { RUTA_DE_PAGOS_DE_RETENCIONES as PAGOS, pagarPorApi } from './planilla-retenciones-pago.soporte.js';
import { HOY } from './soporte/escenario-de-documentos.js';

const entorno = usarEntornoApi();
/** La contabilidad empieza después que la empresa: lo aprobado antes de ella queda recogido. */
const INICIO = '2026-05-01';
let base: RetencionContable;
let semana = 1;

const apagar = async (modulo: string) => {
  const respuesta = await entorno.soporte.delete(`/api/plataforma/cuentas/${base.cuenta.cuentaId}/modulos/${modulo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

beforeAll(async () => {
  base = await prepararRetencionContable(entorno, 'Retenciones sin banco', {
    inicio: INICIO,
    inicioDeLaEmpresa: '2026-01-01',
  });
  await apagar('bancos');
});

const sinBanco = (lineaId: string, cambios: Record<string, unknown> = {}) =>
  pagarPorApi(base.cajero, {
    lineaIds: [lineaId],
    forma: 'sin_banco',
    medioReal: 'transferencia',
    pagador: 'La administración',
    ...cambios,
  });

const otraLinea = async () => lineaDe(base.embargoId, await aprobarSemana(base, semana++));

const anular = async (pagoId: string) => {
  const respuesta = await base.cajero.post(`${PAGOS}/${pagoId}/anular`, { motivo: 'Se anotó por equivocación' });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
};

const avisoDelMes = async (mes: number, ejercicio?: number) => {
  const revision = await revisar(base.cuenta.propietario, mes, ejercicio);
  const hallazgos = revision.hallazgos as { codigo: string; mensaje: string; cantidad?: number }[];
  return hallazgos.find(({ codigo }) => codigo === 'retenciones_sin_efectivo');
};

describe('pagado sin Bancos', () => {
  it('acredita la caja general y el cierre lo cuenta, sin nombres; anulado en otro mes, en los dos', async () => {
    const pago = await sinBanco(base.lineaId, { fecha: '2026-06-15' });

    expect(await saldoDeLaCuenta(base.caja)).toBe(-10_000);
    const aviso = await avisoDelMes(6);
    expect(aviso, JSON.stringify(aviso)).toBeDefined();
    expect(aviso!.mensaje).not.toMatch(/embargo|judicial|EMB-/i);
    await anular(pago.id);
    expect(await saldoDeLaCuenta(base.caja)).toBe(0);
    expect(await avisoDelMes(6)).toBeDefined();
    expect(await avisoDelMes(Number(HOY.slice(5, 7)), Number(HOY.slice(0, 4)))).toBeDefined();
  });

  it('en efectivo no avisa', async () => {
    await sinBanco(await otraLinea(), { medioReal: 'efectivo', fecha: '2026-07-15' });

    expect(await avisoDelMes(7)).toBeUndefined();
  });

  it('pagado antes del inicio contable y anulado después queda pendiente, a la vista', async () => {
    const pago = await sinBanco(await otraLinea(), { fecha: '2026-04-01' });
    await anular(pago.id);

    const [anulado] = (await hechosDe(base.cuenta.empresaId, 'planilla.pago_de_retencion_anulado')).filter(
      ({ datos }) => datos.pagoId === pago.id,
    );
    expect(anulado!.estado).toBe('pendiente');
  });
});

describe('con Contabilidad y Bancos apagados', () => {
  it('se paga y se anula igual', async () => {
    const lineaId = await otraLinea();
    await apagar('contabilidad');

    const pago = await sinBanco(lineaId);

    await anular(pago.id);
  });
});
