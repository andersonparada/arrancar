import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { MOTIVO, finiquitoCalculado, prepararCifra, terminar } from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, prepararPlanilla } from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';

/**
 * ENERO-3: a sueldo fijo el finiquito solo compensa los días que la planilla rebajó de verdad: el primer día de la
 * incapacidad del IGSS y el descanso los paga el sueldo.
 */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba sueldo suspendido';

const PUESTO_DE_SUELDO = datosDePuesto(77, {
  actividad: 'no_agricola',
  tipoDePago: 'sueldo',
  salarioBase: '6000',
  unidadDelSalario: 'mes',
  destinoDelCosto: 'administracion',
  claseDeTrabajo: 'intelectual',
  naturalezaDeLaLabor: 'permanente',
});

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  const nombre = 'Sueldo suspendido';
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: 'sueldosuspendido',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', PUESTO_DE_SUELDO);
  const escenario = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id } });
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario }, { nombre });
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

/** La semana del 2 de marzo: un día de incapacidad del IGSS el martes y otro sin cobertura el jueves. */
async function aprobarLaSemanaConSuspensiones(): Promise<void> {
  const { cuenta, escenario, aprobador } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  const novedades = [
    ['2026-03-03', 'suspension_igss'],
    ['2026-03-05', 'suspension_sin_cobertura_igss'],
  ].map(([fecha, motivoDeAusencia]) => ({
    trabajadorId: escenario.trabajadorId,
    fecha,
    clase: 'ausencia',
    motivoDeAusencia,
    cantidad: '1',
  }));
  const guardadas = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  expect(guardadas.estado, JSON.stringify(guardadas.cuerpo)).toBe(201);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

describe('vacaciones del finiquito de quien cobra sueldo y estuvo suspendido', () => {
  it('cuenta solo el día que la planilla rebajó y el diario queda en el sueldo entre treinta', async () => {
    await aprobarLaSemanaConSuspensiones();
    await terminar(contabilidad, '2026-03-08');
    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-03-08', hasta: '2026-03-08' });

    const ruta = `${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`;
    const computos = (await contabilidad.cuenta.propietario.get(ruta)).cuerpo as Array<Record<string, unknown>>;
    const vacaciones = computos.find((computo) => computo['prestacion'] === 'vacaciones')!;

    expect(vacaciones).toMatchObject({ diasSuspendidos: 1, salarioUsado: '200.00' });
  });
});
