import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { RUTA_DE_PLANILLAS, crearPlanillaDeLaSemana, semana } from './planilla-planillas.soporte.js';
import { FIN_UNO, finiquitoCalculado, ordinaria } from './planilla-finiquito-dos-relaciones.soporte.js';
import {
  aprobar,
  bonoDelFiniquito,
  calcular,
  pagoDeBono,
  preparar,
} from './planilla-doble-pago-de-prestaciones.soporte.js';

/** PL-20b: quien volvió en otra temporada cobra a mano en julio lo de su segunda relación; y el pago en dos mitades. */
const entorno = usarEntornoApi();
let contabilidad: ContabilidadDePlanilla;

/** La semana del 29 de junio al 5 de julio de 2026. */
const JULIO = 17;

async function ordinariaConBono(n: number, monto: string): Promise<string> {
  const { cuenta, escenario } = contabilidad;
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
  const fecha = n === JULIO ? '2026-06-30' : semana(n).desde;
  const novedad = await pagoDeBono(contabilidad, { monto, fecha });
  const registrada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, {
    novedades: [novedad],
  });
  expect(registrada.estado, JSON.stringify(registrada.cuerpo)).toBe(201);
  await calcular(contabilidad, planilla.id);
  return planilla.id;
}

beforeAll(async () => {
  contabilidad = await preparar(entorno, {
    nombre: 'Temporadas',
    usuario: 'bonotemporadas',
    fuente: 'Acuerdo de prueba bono por temporadas',
  });
  const finiquito = await finiquitoCalculado(contabilidad, { desde: FIN_UNO, hasta: FIN_UNO });
  expect((await aprobar(contabilidad, finiquito)).estado).toBe(200);
  // Lo que ya pagó la primera temporada: sumado a la segunda, pasaría de lo que a esta le corresponde.
  expect(Number(await bonoDelFiniquito({ contabilidad, finiquito, ultimaOrdinaria: '' }))).toBeGreaterThan(60);
  await ordinaria(contabilidad, 1);
});

describe('la segunda temporada, pagada a mano', () => {
  it('la primera mitad en julio no la estorba el finiquito de la relación anterior', async () => {
    const aprobada = await aprobar(contabilidad, await ordinariaConBono(JULIO, '30.00'));
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('la segunda mitad tampoco', async () => {
    const aprobada = await aprobar(contabilidad, await ordinariaConBono(JULIO + 1, '30.00'));
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
  });

  it('un tercer pago a mano que pasa de lo que corresponde pide motivo', async () => {
    const respuesta = await aprobar(contabilidad, await ordinariaConBono(JULIO + 2, '5000.00'));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('motivo_de_prestacion_de_mas_requerido');
  });
});
