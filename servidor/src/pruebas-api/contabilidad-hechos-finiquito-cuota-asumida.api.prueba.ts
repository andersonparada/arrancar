/** PL-8d (§37.19, 1 y 8): la cuota asumida de una persona afiliada en el finiquito, con su embargo, partida y declaración. */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoAplicacion } from './soporte/consultas-de-aplicacion.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, embargoDe, prestamoDe } from './planilla-descuentos.soporte.js';
import {
  ajustarLinea,
  finiquitoCalculado,
  montoDelDescuento,
  montosDe,
  partidaDe,
  prepararFiniquitoContable,
  reciboDe,
  type FiniquitoContable,
} from './planilla-pl8d-finiquito-contable.soporte.js';
import { aprobar, diaDe, escenarioNuevo, ordinariaAprobada } from './planilla-pl8d-terminar.soporte.js';

const entorno = usarEntornoApi();
let contexto: FiniquitoContable;

beforeAll(async () => {
  contexto = await prepararFiniquitoContable(entorno, 'cuotaasumida');
});

const FIN = diaDe(1, 6);
const MOTIVO = 'Motivo de la prueba del finiquito';

const pedir = async (ruta: string, cuerpo: unknown) => {
  const respuesta = await contexto.cuenta.propietario.post(ruta, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

describe('la cuota asumida de una persona afiliada en el finiquito', () => {
  it('no rebaja el embargo, va a su gasto contra el IGSS por pagar y entra en la declaración', async () => {
    const { cuentas } = contexto.contabilidad;
    const escenario = await escenarioNuevo(contexto);
    await comoPropietario(
      `update planilla.trabajadores set afiliado_igss = true, numero_de_afiliacion = '555', motivo_sin_igss = null
        where id = $1`,
      [escenario.trabajadorId],
    );
    await ordinariaAprobada(contexto, escenario, 0);
    await ordinariaAprobada(contexto, escenario, 1);
    const { id: deudaId } = await crearDescuento(
      contexto.cuenta.propietario,
      prestamoDe(escenario, { clase: 'deuda_con_el_patrono', cuota: '40.00', montoTotal: '1000.00' }),
    );
    await pedir(`${RUTA_DE_DESCUENTOS}/${deudaId}/terminar`, { motivo: MOTIVO });
    const embargo = await crearDescuento(
      contexto.cuenta.propietario,
      embargoDe(escenario, {
        clase: 'embargo_alimentos',
        cuota: '9000.00',
        alcanzaAguinaldoYBono14: true,
        enLaLiquidacion: 'hasta_el_limite',
      }),
    );
    const planillaId = await finiquitoCalculado(contexto, escenario, { fin: FIN });

    await fijarPrestaciones(planillaId, { aguinaldo: '5000.00', bono_14: '0.00', vacaciones_compensadas: '0.00' });

    const recibo = await reciboDe(contexto, planillaId);
    expect(montosDe(recibo, 'igss_laboral')).toEqual(['0.00']);
    expect(montosDe(recibo, 'igss_laboral_asumida')).toEqual(['48.30']);
    expect(montoDelDescuento(recibo, embargo.id)).toBe('2500.00');
    expect(recibo.neto).toBe('2500.00');
    // El aguinaldo fijado pasa de lo que corresponde: aprobar pide decir por qué.
    await aprobar(contexto, planillaId, { motivoPrestacionDeMas: 'Monto fijado para probar el embargo' });
    expect(await partidaDe(planillaId)).toEqual(
      expect.arrayContaining([
        { cuenta: contexto.asumida, debe: '48.30', haber: '0.00' },
        { cuenta: contexto.cuotasLaborales, debe: '0.00', haber: '48.30' },
        { cuenta: cuentas.retenciones, debe: '0.00', haber: '2500.00' },
        { cuenta: cuentas.sueldos, debe: '0.00', haber: '2500.00' },
      ]),
    );
    const [declaracion] = await comoAplicacion<{ laboral: string }>(contexto.cuenta, {
      sql: `select laboral::text from planilla.resumen_para_declarar('2026-03-01')`,
      parametros: [],
    });
    const [deLosRecibos] = await comoPropietario<{ laboral: string }>(
      `select sum(l.monto)::text as laboral from planilla.lineas_de_recibo l
         join planilla.recibos r on r.id = l.recibo_id and r.vigente
         join planilla.planillas p on p.id = r.planilla_id and p.estado in ('aprobada', 'pagada')
        where l.empresa_id = $1 and l.naturaleza in ('igss_laboral', 'igss_laboral_asumida')`,
      [contexto.cuenta.empresaId],
    );
    expect(declaracion!.laboral).toBe(deLosRecibos!.laboral);
  });
});

async function fijarPrestaciones(planillaId: string, montos: Record<string, string>): Promise<void> {
  for (const [naturaleza, monto] of Object.entries(montos)) {
    const linea = (await reciboDe(contexto, planillaId)).lineas.find((una) => una.naturaleza === naturaleza);
    if (linea) await ajustarLinea(contexto, { planillaId, lineaId: linea.id, monto });
  }
}
