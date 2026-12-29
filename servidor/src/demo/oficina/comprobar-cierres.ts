/** La nómina de cada mes, los meses cerrados y el último, listo para cerrar en vivo. */
import { sumar } from '../comparar.js';
import { SALDOS_DE_A } from './cifras.js';
import type { Control } from './comprobar-contabilidad.js';
import type { PlanDeLaOficina } from './plan.js';

const PLANILLAS = '/api/planilla/planillas';

interface Planilla {
  id: string;
  complementaA: string | null;
  desde: string;
}

export async function comprobarNomina({ cliente, diferencias }: Control, plan: PlanDeLaOficina): Promise<void> {
  const planillas = await cliente.get<Planilla[]>(PLANILLAS);
  for (const { mes, desde } of plan.meses) {
    const ordinaria = planillas.find((una) => una.complementaA === null && una.desde === desde);
    if (!ordinaria) {
      diferencias.exigir(`falta la planilla de ${mes}`, false);
      continue;
    }
    const recibos = await cliente.get<{ neto: string }[]>(`${PLANILLAS}/${ordinaria.id}/recibos`);
    const liquido = sumar(recibos.map(({ neto }) => neto));
    diferencias.monto(`líquido de la planilla de ${mes}`, liquido, SALDOS_DE_A.liquido);
  }
}

interface Periodos {
  ultimoCerrado: { ejercicio: number; mes: number } | null;
}

/** Todos cerrados menos el último, y la revisión de ese no pide motivo para cerrarlo. */
export async function comprobarCierres({ cliente, diferencias }: Control, plan: PlanDeLaOficina): Promise<void> {
  const [penultimo, ultimo] = plan.meses.slice(-2).map(({ mes }) => mes);
  const { ultimoCerrado } = await cliente.get<Periodos>('/api/contabilidad/periodos');
  const cerrado = ultimoCerrado
    ? `${ultimoCerrado.ejercicio}-${String(ultimoCerrado.mes).padStart(2, '0')}`
    : 'ninguno';
  diferencias.exigir(`el último mes cerrado es ${cerrado} y se esperaba ${penultimo}`, cerrado === penultimo);
  const ruta = `/api/contabilidad/periodos/${Number(ultimo!.slice(0, 4))}/${Number(ultimo!.slice(5))}/revision`;
  const { hallazgos } = await cliente.post<{ hallazgos: { nivel: string; mensaje: string }[] }>(ruta);
  const piden = hallazgos.filter(({ nivel }) => nivel === 'pide_motivo').map(({ mensaje }) => mensaje);
  diferencias.exigir(`la revisión de ${ultimo} pide motivo: ${piden.join(' ')}`, piden.length === 0);
}
