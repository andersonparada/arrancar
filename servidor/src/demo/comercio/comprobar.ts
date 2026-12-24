/** La comprobación del comercio (punto 10): solo lee, con su propietario. */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { ClienteDeDemo } from '../cliente.js';
import { enPaso } from '../paso.js';
import { Diferencias } from '../comparar.js';
import { comprobarCuadres } from './comprobar-cuadres.js';
import { comprobarMeses } from './comprobar-meses.js';
import { EMPRESA_DEL_COMERCIO } from './datos.js';
import { planDelComercio } from './plan.js';

/** @returns lo que no coincide, con su cifra. */
export async function comprobarComercio(dueno: ClienteDeDemo, calendario: CalendarioDeLaDemo): Promise<string[]> {
  const plan = planDelComercio(calendario);
  const diferencias = new Diferencias(EMPRESA_DEL_COMERCIO);
  await enPaso(EMPRESA_DEL_COMERCIO, 'comprobar los meses', () => comprobarMeses(dueno, plan, diferencias));
  await enPaso(EMPRESA_DEL_COMERCIO, 'comprobar los cuadres', () => comprobarCuadres(dueno, plan, diferencias));
  return diferencias.lista;
}
