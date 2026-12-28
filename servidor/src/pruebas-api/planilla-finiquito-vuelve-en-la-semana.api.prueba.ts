import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  MOTIVO,
  finiquitoCalculado,
  prepararCifra,
  reingresar,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/**
 * ENERO-2: quien se va el martes y vuelve el jueves de la misma semana tiene un solo recibo, a nombre de la segunda
 * relación. El cálculo anota los días de cada una y cada finiquito toma los suyos: 2/5 y 3/5.
 */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;
/** Otra empresa, donde la segunda relación sigue vigente al aprobar la semana. */
let sigueVigente: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba vuelve en la semana';

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  const datos = { nombre: 'Vuelve en la semana', usuario: 'vuelveenlasemana' };
  contabilidad = await prepararContabilidadDePlanilla(entorno, datos);
  await terminar(contabilidad, '2026-03-03');
  await reingresar(contabilidad, { desde: '2026-03-05' });
  await terminar(contabilidad, '2026-03-07');
  sigueVigente = await prepararContabilidadDePlanilla(entorno, { nombre: 'Sale despues', usuario: 'saledespues' });
  await terminar(sigueVigente, '2026-03-03');
  await reingresar(sigueVigente, { desde: '2026-03-05' });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

/** La ordinaria de la semana, con los dos jornales de la primera relación y los tres de la segunda. */
async function aprobarLaSemana(deQuien: ContabilidadDePlanilla): Promise<string> {
  const { cuenta, escenario, aprobador } = deQuien;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-05', '2026-03-06', '2026-03-07'];
  const novedades = fechas.map((fecha) => novedadDeDias(escenario, fecha));
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  return planilla.id;
}

/** Lo que cada finiquito sumó para el aguinaldo, en centavos, de la relación más antigua a la más reciente. */
const sumadoEnElAguinaldo = (planillaId: string) =>
  comoPropietario<{ base: string }>(
    `select round(c.base_de_la_ventana * 100)::text as base
       from planilla.computos_de_finiquito c
       join planilla.recibos r on r.id = c.recibo_id
       join planilla.relaciones_laborales rl on rl.id = r.relacion_id
      where r.planilla_id = $1 and c.prestacion = 'aguinaldo'
      order by rl.fecha_de_inicio`,
    [planillaId],
  );

describe('finiquito de quien se fue y volvió en la misma semana', () => {
  it('reparte el único recibo entre los días de las dos relaciones, sin contarlo dos veces', async () => {
    const semana = await aprobarLaSemana(contabilidad);
    const recibos = await comoPropietario<{ base: string; tramos: number }>(
      `select round(base_ordinaria * 100)::text as base, jsonb_array_length(tramos_cubiertos) as tramos
         from planilla.recibos where planilla_id = $1`,
      [semana],
    );
    expect(recibos).toHaveLength(1);
    expect(recibos[0]!.tramos).toBe(2);
    const total = Number(recibos[0]!.base);

    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-03-03', hasta: '2026-03-07' });

    const sumado = (await sumadoEnElAguinaldo(finiquito)).map(({ base }) => Number(base));
    expect(sumado).toEqual([Math.round((total * 2) / 5), Math.round((total * 3) / 5)]);
  });

  it('si la segunda termina después de aprobada la semana, su parte no se recorta', async () => {
    const semana = await aprobarLaSemana(sigueVigente);
    const [recibo] = await comoPropietario<{ base: string }>(
      `select round(base_ordinaria * 100)::text as base from planilla.recibos where planilla_id = $1`,
      [semana],
    );
    const total = Number(recibo!.base);
    await terminar(sigueVigente, '2026-03-07');

    const finiquito = await finiquitoCalculado(sigueVigente, { desde: '2026-03-03', hasta: '2026-03-07' });

    const sumado = (await sumadoEnElAguinaldo(finiquito)).map(({ base }) => Number(base));
    expect(sumado).toEqual([Math.round((total * 2) / 6), Math.round((total * 4) / 6)]);
  });
});
