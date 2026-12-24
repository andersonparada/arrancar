/** La comprobación de la oficina (punto 10 del diseño), empresa por empresa, como la ve la contadora. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { Diferencias } from '../comparar.js';
import { empresasDeLaOficina } from './cargar.js';
import { comprobarA } from './comprobar-a.js';
import { comprobarB, comprobarC } from './comprobar-b-y-c.js';
import type { Control } from './comprobar-contabilidad.js';
import { EMPRESA_A, EMPRESA_B, EMPRESA_C, type EmpresaDeLaOficina } from './datos.js';
import { activar } from './empresa.js';
import { planDeLaOficina, type PlanDeLaOficina } from './plan.js';

type Comprobacion = (control: Control, plan: PlanDeLaOficina) => Promise<void>;

const COMPROBACIONES: readonly [EmpresaDeLaOficina, Comprobacion][] = [
  [EMPRESA_A, comprobarA],
  [EMPRESA_C, comprobarC],
  [EMPRESA_B, comprobarB],
];

export async function comprobarOficina(contadora: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<string[]> {
  const empresas = await empresasDeLaOficina(contadora);
  const diferencias: string[] = [];
  for (const [empresa, comprobar] of COMPROBACIONES) {
    await activar(contadora, empresas.get(empresa.nombre)!.id);
    const control = { cliente: contadora, diferencias: new Diferencias(empresa.nombre) };
    await comprobar(control, planDeLaOficina(calendario, empresa));
    diferencias.push(...control.diferencias.lista);
  }
  return diferencias;
}
