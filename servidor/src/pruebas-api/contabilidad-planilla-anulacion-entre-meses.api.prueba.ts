/**
 * PL-CHQ-b: la planilla y su pago son partidas encadenadas. Con un pago anulado en otro mes, la planilla no se anula antes
 * que ese pago: si no, «Sueldos por pagar» quedaría con saldo deudor al cierre de en medio.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { inversoDe } from './soporte/cuentas-por-pagar-pagos-cambios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { saldoEnElMayorAl } from './soporte/saldos-por-corte.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PAGOS, darCuentaBancaria, planillaAprobada } from './planilla-pagos.soporte.js';

const entorno = usarEntornoApi();
const FUENTE = 'Acuerdo de planillas anuladas entre meses';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const MOTIVO = 'Se capturó mal';
const EN_ABRIL = '2026-04-15';
const FIN_DE_ABRIL = '2026-04-30';
const EN_MAYO = '2026-05-10';
const CORTES = ['2026-03-31', FIN_DE_ABRIL, '2026-05-31'];

let c: ContabilidadDePlanilla;
let semana = 0;

afterAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
});

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  c = await prepararContabilidadDePlanilla(entorno, {
    nombre: 'Planillas entre meses',
    usuario: 'planillasentremeses',
  });
});

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await c.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, `${ruta}: ${JSON.stringify(respuesta.cuerpo)}`).toBeLessThan(300);
  return respuesta.cuerpo;
};

const sueldos = () => Promise.all(CORTES.map((corte) => saldoEnElMayorAl(c.cuentas.sueldos, corte)));

/** Cuánto cambió «Sueldos por pagar» en cada cierre desde la foto. */
const cambiosDesde = async (antes: number[]) => (await sueldos()).map((saldo, indice) => saldo - antes[indice]!);

const nuevaPlanilla = () =>
  planillaAprobada(c.cuenta, { escenario: c.escenario, semana: semana++, aprobador: c.aprobador });

const transferir = async (reciboId: string) => {
  await darCuentaBancaria(c.cuenta, c.escenario.trabajadorId);
  return pedir(`${RUTA_DE_PAGOS}/transferencia`, {
    reciboIds: [reciboId],
    cuentaBancariaId: c.cuentaBancariaId,
    fecha: EN_ABRIL,
  });
};

const anularPlanilla = (planillaId: string, fecha: string) =>
  c.cuenta.propietario.post(`/api/planilla/planillas/${planillaId}/anular`, { motivo: MOTIVO, fecha });

describe('el pago de abril se anuló en mayo', () => {
  it('la planilla no se anula con fecha anterior y, con la de mayo, ningún cierre queda deudor', async () => {
    const antes = await sueldos();
    const { planillaId, reciboId, netoCentavos } = await nuevaPlanilla();
    const pago = await transferir(reciboId);
    await pedir(`${RUTA_DE_PAGOS}/${pago.id}/anular`, { motivo: MOTIVO, fecha: EN_MAYO });

    const temprana = await anularPlanilla(planillaId, FIN_DE_ABRIL);
    expect(temprana.cuerpo.error?.codigo).toBe('planilla_anulada_antes_que_sus_pagos');

    const anulada = await anularPlanilla(planillaId, EN_MAYO);
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    expect(await cambiosDesde(antes)).toEqual([-netoCentavos, 0, 0]);
  });
});

describe('un cheque anulado sin movimiento inverso', () => {
  it('no ata la fecha de la planilla: su partida se canceló en su mes', async () => {
    const antes = await sueldos();
    const { planillaId, reciboId } = await nuevaPlanilla();
    const [pago] = await pedir(`${RUTA_DE_PAGOS}/cheques`, {
      cheques: [{ reciboId, chequeraId: c.chequeraId }],
      fecha: EN_ABRIL,
    });
    await pedir(`${RUTA_DE_PAGOS}/${pago.id}/anular`, { motivo: MOTIVO, fecha: EN_MAYO });
    expect(await inversoDe(pago.movimientoId)).toBeUndefined();

    const anulada = await anularPlanilla(planillaId, FIN_DE_ABRIL);

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const [marzo, abril, mayo] = await cambiosDesde(antes);
    expect([abril, mayo]).toEqual([0, 0]);
    expect(marzo).toBeLessThan(0);
  });
});
