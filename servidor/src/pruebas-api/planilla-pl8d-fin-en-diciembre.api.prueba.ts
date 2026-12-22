/**
 * PL-8d, §37.19 (8, prueba i): fin en diciembre con pago en enero. El gasto y el pasivo quedan en el período de la planilla,
 * el IGSS en el mes de la planilla y el pago, que manda para el ISR, en su fecha real.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PAGOS, darCuentaBancaria } from './planilla-pagos.soporte.js';
import {
  finiquitoCalculado,
  prepararFiniquitoContable,
  type FiniquitoContable,
} from './planilla-pl8d-finiquito-contable.soporte.js';
import { aprobar, diaDe, escenarioNuevo, fechasDe, ordinariaAprobada } from './planilla-pl8d-terminar.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-20T18:00:00Z') });

const entorno = usarEntornoApi();
let contexto: FiniquitoContable;

beforeAll(async () => {
  contexto = await prepararFiniquitoContable(entorno, 'finendiciembre');
});

/** La semana del 14 al 20 de diciembre de 2026. */
const DICIEMBRE = 41;
const FIN = diaDe(DICIEMBRE, 6);

const fechasDeLasPartidas = async (modulo: string, documentoId: string) =>
  (
    await comoPropietario<{ fecha: string }>(
      `select distinct fecha::text as fecha from contabilidad.partidas
        where origen_modulo = $1 and origen_documento_id = $2`,
      [modulo, documentoId],
    )
  ).map(({ fecha }) => fecha);

describe('fin en diciembre con pago en enero', () => {
  it('deja el gasto y el IGSS en diciembre y el pago en enero', async () => {
    const escenario = await escenarioNuevo(contexto);
    await comoPropietario(
      `update planilla.trabajadores set afiliado_igss = true, numero_de_afiliacion = '556', motivo_sin_igss = null
        where id = $1`,
      [escenario.trabajadorId],
    );
    await darCuentaBancaria(contexto.cuenta, escenario.trabajadorId);
    await ordinariaAprobada(contexto, escenario, DICIEMBRE);
    const { id } = await crearDescuento(
      contexto.cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00' }),
    );
    const terminado = await contexto.cuenta.propietario.post(`${RUTA_DE_DESCUENTOS}/${id}/terminar`, {
      motivo: 'Se le perdona la deuda',
    });
    expect(terminado.estado, JSON.stringify(terminado.cuerpo)).toBe(200);
    const planillaId = await finiquitoCalculado(contexto, escenario, { fin: FIN });
    await aprobar(contexto, planillaId);

    const pago = await pagar(planillaId);

    expect(await fechasDe(escenario.trabajadorId)).toEqual([FIN]);
    expect((await fechasDeLasPartidas('planilla.planillas', planillaId)).every((f) => f.startsWith('2026-12'))).toBe(
      true,
    );
    expect(await fechasDeLasPartidas('planilla.pagos', pago)).toEqual(['2027-01-15']);
    const [declaracion] = await comoAplicacion<{ laboral: string }>(contexto.cuenta, {
      sql: `select laboral::text from planilla.resumen_para_declarar('2026-12-01')`,
      parametros: [],
    });
    expect(Number(declaracion!.laboral)).toBeGreaterThan(0);
  });
});

async function pagar(planillaId: string): Promise<string> {
  const { propietario } = contexto.cuenta;
  const recibos = (await propietario.get(`/api/planilla/planillas/${planillaId}/recibos`)).cuerpo;
  const respuesta = await propietario.post(`${RUTA_DE_PAGOS}/transferencia`, {
    reciboIds: [recibos[0].id],
    cuentaBancariaId: contexto.contabilidad.cuentaBancariaId,
    fecha: '2027-01-15',
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}
