import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  MOTIVO,
  finiquitoCalculado,
  ordinaria,
  prepararCifra,
  terminar,
} from './planilla-finiquito-dos-relaciones.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, novedadDeDias } from './planilla-planillas.soporte.js';

/**
 * ENERO-3: en las vacaciones del finiquito los días suspendidos no bajan el salario diario; las faltas y los permisos sin
 * goce sí. La foto del cómputo guarda cuántos días se sacaron del promedio y de cuántos.
 */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

const FUENTE = 'Acuerdo de prueba vacaciones suspendidas';

beforeAll(async () => {
  await prepararCifra(entorno, FUENTE);
  const datos = { nombre: 'Vacaciones suspendidas', usuario: 'vacacionessuspendidas' };
  contabilidad = await prepararContabilidadDePlanilla(entorno, datos);
  await ordinaria(contabilidad, 0);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

/** La semana del 9 de marzo: un jornal, dos días suspendidos, una falta y un permiso sin goce. */
async function aprobarLaSemanaConAusencias(): Promise<void> {
  const { cuenta, escenario, aprobador } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 1);
  const ausencia = (fecha: string, motivoDeAusencia: string) => ({
    trabajadorId: escenario.trabajadorId,
    fecha,
    clase: 'ausencia',
    motivoDeAusencia,
    cantidad: '1',
  });
  const novedades = [
    novedadDeDias(escenario, '2026-03-09'),
    ausencia('2026-03-10', 'suspension_sin_cobertura_igss'),
    ausencia('2026-03-11', 'suspension_sin_cobertura_igss'),
    ausencia('2026-03-12', 'injustificada'),
    ausencia('2026-03-13', 'permiso_sin_goce'),
  ];
  const guardadas = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  expect(guardadas.estado, JSON.stringify(guardadas.cuerpo)).toBe(201);
  await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

const diasEntre = (desde: string, hasta: string): number => (Date.parse(hasta) - Date.parse(desde)) / 86_400_000 + 1;

describe('vacaciones del finiquito con días suspendidos', () => {
  it('saca del promedio solo los suspendidos y lo guarda en la foto del cómputo', async () => {
    await aprobarLaSemanaConAusencias();
    await terminar(contabilidad, '2026-03-13');
    const finiquito = await finiquitoCalculado(contabilidad, { desde: '2026-03-13', hasta: '2026-03-13' });

    const ruta = `${RUTA_DE_PLANILLAS}/${finiquito}/computos-de-finiquito`;
    const computos = (await contabilidad.cuenta.propietario.get(ruta)).cuerpo as Array<Record<string, string>>;
    const vacaciones = computos.find((computo) => computo['prestacion'] === 'vacaciones')!;

    const dias = diasEntre(vacaciones['ventanaDesde']!, vacaciones['ventanaHasta']!);
    expect(vacaciones).toMatchObject({ diasSuspendidos: 2, diasDelPromedio: dias });
  });
});
