import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import {
  crearPlanillaDeLaSemana,
  insertarReciboVacio,
  prepararPlanilla,
  semana,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';

/** El disparador de condiciones con recibos mira la condición de antes y la de después (migración 0011). */
const entorno = usarEntornoApi();
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Protección de condiciones',
    usuario: 'propietariocondiciones',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const planilla = (await crearPlanillaDeLaSemana(cuenta, escenario, 41)).id;
  await insertarReciboVacio(cuenta, { escenario, planillaId: planilla, periodo: semana(41) });
});

describe('condiciones con recibos', () => {
  it('un concepto no se mueve de una condición con recibos a otra sin ellos', async () => {
    const [otra] = await comoPropietario<{ id: string }>(
      `insert into planilla.condiciones
         select (jsonb_populate_record(null::planilla.condiciones, to_jsonb(c)
                 || jsonb_build_object('id', gen_random_uuid(), 'vigente_desde', c.vigente_desde - 1000,
                                       'vigente_hasta', c.vigente_desde - 500))).*
           from planilla.condiciones c where c.id = $1
         returning id`,
      [escenario.condicionId],
    );

    await expect(
      comoPropietario('update planilla.conceptos_de_condicion set condicion_id = $2 where condicion_id = $1', [
        escenario.condicionId,
        otra!.id,
      ]),
    ).rejects.toMatchObject({ code: 'AR010', message: 'condicion_con_recibos' });
  });
});
