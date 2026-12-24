/**
 * PL-EMB-1 (§43.7): la devolución ya es parte del recibo desde que se aprueba su planilla. Volver de pagada a aprobada al
 * anular un pago no la mide de nuevo (disparador 10).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana } from './planilla-planillas.soporte.js';
import { RUTA_DE_PAGOS, darCuentaBancaria, estadoDe } from './planilla-pagos.soporte.js';
import {
  aprobar,
  autorizarDevolver,
  calcular,
  prepararEmbargoRetenido,
  reintegrarEmbargo,
  type EmbargoRetenido,
} from './planilla-embargos-reintegro.soporte.js';
import { devolvibleDe } from './planilla-embargos-correcciones.soporte.js';

const entorno = usarEntornoApi();

/** La semana del escenario que cubre hoy: ahí entra la novedad de una devolución recién registrada. */
const SEMANA_DE_HOY = Math.floor((Date.now() - Date.UTC(2026, 2, 2, 6)) / (7 * 86_400_000));

const ALIMENTOS_CON_ATRASOS = {
  clase: 'embargo_alimentos',
  expediente: '01234-2026-00011',
  fechaDeNotificacion: '2026-04-06',
  fechaDeInicio: '2026-04-06',
  inicioSegunElOficio: 'fecha',
  rigeDesde: '2026-03-01',
  alcanzaLoRetenido: 'si',
  traeAtrasos: 'no_esta_claro',
};

let base: EmbargoRetenido;
let planillaId: string;
let pagoId: string;

/** La planilla de hoy, con la devolución de 40.00 dentro, aprobada y pagada completa. */
beforeAll(async () => {
  base = await prepararEmbargoRetenido(entorno, 'Anular pago con devolucion');
  const { cuenta, escenario } = base;
  await darCuentaBancaria(cuenta, escenario.trabajadorId);
  await base.configurar('planilla.descuentos.forma_de_reintegro', 'en_planilla');
  await autorizarDevolver(base, '40.00');
  planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA_DE_HOY)).id;
  expect((await reintegrarEmbargo(base)).estado).toBe(201);
  await calcular(base, planillaId);
  expect((await aprobar(base, planillaId)).estado).toBe(200);
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planillaId}/recibos`)).cuerpo;
  const pagado = await cuenta.propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
    reciboIds: [recibo.id],
    cuentaBancariaId: base.cuentaBancariaId,
  });
  expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(201);
  pagoId = pagado.cuerpo.id ?? pagado.cuerpo.pagos[0].id;
});

describe('anular un pago cuando otra orden ya alcanza lo devuelto', () => {
  it('se anula y la planilla vuelve a aprobada', async () => {
    await crearDescuento(base.cuenta.propietario, embargoDe(base.escenario, ALIMENTOS_CON_ATRASOS));
    expect(Number(await devolvibleDe(base))).toBeLessThan(0);
    expect((await estadoDe(planillaId)).planilla).toBe('pagada');

    const anulado = await base.cuenta.propietario.post(`${RUTA_DE_PAGOS}/${pagoId}/anular`, {
      motivo: 'El cheque salió rebotado',
    });

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect((await estadoDe(planillaId)).planilla).toBe('aprobada');
    const ficha = await base.cuenta.propietario.get(`${RUTA_DE_DESCUENTOS}/${base.embargoId}`);
    expect(ficha.estado).toBe(200);
  });
});
