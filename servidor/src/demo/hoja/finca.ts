/** La hoja de la finca: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { planDeLaFinca, type PlanDeLaFinca } from '../finca/plan.js';
import * as leer from './finca-cifras.js';
import { propuestaDeLaCuadrilla } from './cuadrilla.js';
import { minutosDeLaFinca, type CifrasDeLaFinca } from './finca-minutos.js';
import { aManoDeLaFinca } from './finca-a-mano.js';
import { usuariosDe, type SeccionDeLaHoja } from './seccion.js';

async function cifrasDe(duena: ClienteDeDemo, caporal: ClienteDeDemo, plan: PlanDeLaFinca): Promise<CifrasDeLaFinca> {
  return {
    m1: await leer.gananciaDeM1(duena, plan),
    t1: await leer.costoDeT1(duena),
    nomina: await leer.nominaDeLaFinca(duena, plan.dia),
    dinero: await leer.dineroDeLaFinca(duena, plan),
    cuadrilla: await propuestaDeLaCuadrilla({ caporal, duena }, plan.dia),
  };
}

export async function seccionDeLaFinca(
  duena: ClienteDeDemo,
  calendario: CalendarioDeLaDemo,
  sesiones: SesionesDeDemo,
): Promise<SeccionDeLaHoja> {
  const plan = planDeLaFinca(calendario);
  const cifras = await cifrasDe(duena, await sesiones.de(CAPORAL_DE_LA_FINCA), plan);
  const cuenta = CUENTAS_DE_DEMO.find(({ propietario }) => propietario.usuario === DUENA_DE_LA_FINCA)!;
  return {
    titulo: 'Finca (18 minutos)',
    usuarios: usuariosDe(cuenta),
    minutos: minutosDeLaFinca(cifras, plan),
    aMano: aManoDeLaFinca(cifras.nomina),
  };
}
