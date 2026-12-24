/** La hoja de la finca: qué abrir en cada minuto de su guion, con las cifras leídas. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo, SesionesDeDemo } from '../cliente.js';
import { CUENTAS_DE_DEMO } from '../cuentas-datos.js';
import { personaDeDemo } from '../identidades.js';
import { CAPORAL_DE_LA_FINCA, DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { planDeLaFinca, type PlanDeLaFinca } from '../finca/plan.js';
import * as leer from './finca-cifras.js';
import { propuestaDeLaCuadrilla } from './cuadrilla.js';
import { minutosDeLaFinca, type CifrasDeLaFinca } from './finca-minutos.js';
import { fechaCorta, quetzales } from './formato.js';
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

/** La planilla recién aprobada se paga en efectivo: los jornaleros no tienen cuenta para la transferencia. */
function comoSePaga({ semana }: leer.Nomina): string[] {
  if (!semana) return [];
  const { nombres, apellidos } = personaDeDemo(0);
  return [
    `Si preguntan cómo se paga, ya aprobada: Planilla, «Pagos y retiros», «Retirar efectivo» de ${quetzales(semana.neto)} por nota de débito, custodio ${nombres} ${apellidos}; después se reparte y salen los «Recibos para firmar». Por transferencia no: los jornaleros no tienen cuenta registrada.`,
  ];
}

/** Lo que conviene tener a mano si preguntan. */
function aMano(nomina: leer.Nomina): string[] {
  const { jornal, semanaConAsueto } = nomina;
  return [
    ...comoSePaga(nomina),
    `Jornal de la finca: ${quetzales(jornal)} al día.`,
    ...(semanaConAsueto
      ? [`El asueto pagado se ve en la planilla de la semana del ${fechaCorta(semanaConAsueto)}.`]
      : []),
    'Al guardar la cosecha avisa que P-1 no tiene producción esperada y que el costo sale del acumulado: es lo esperado.',
    'No se abre la rentabilidad sin filtro. Si preguntan por la papaya: «La papaya ya carga el costo de formarla y sigue cosechando; su resultado se ve al cerrar».',
    'Si preguntan por el SAT-2237: «Es para el régimen general; el menú trae todos los formularios». El SAT-2046 sí es el de la finca.',
  ];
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
    aMano: aMano(cifras.nomina),
  };
}
