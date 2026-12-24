/** La comprobación de la finca (punto 10): solo lee, con su dueña. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias } from '../comparar.js';
import { enPaso } from '../paso.js';
import { comprobarCampo } from './comprobar-campo.js';
import { comprobarCuadresDeLaFinca } from './comprobar-cuadres.js';
import { comprobarPlanillas } from './comprobar-planillas.js';
import { EMPRESA_DE_LA_FINCA } from './datos.js';
import { planDeLaFinca } from './plan.js';

/** @returns lo que no coincide, con su cifra. */
export async function comprobarFinca(duena: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<string[]> {
  const plan = planDeLaFinca(calendario);
  const diferencias = new Diferencias(EMPRESA_DE_LA_FINCA);
  const pasos = { cuadres: comprobarCuadresDeLaFinca, siembras: comprobarCampo, planillas: comprobarPlanillas };
  for (const [nombre, comprobar] of Object.entries(pasos)) {
    await enPaso(EMPRESA_DE_LA_FINCA, `comprobar ${nombre}`, () => comprobar(duena, plan, diferencias));
  }
  return diferencias.lista;
}
